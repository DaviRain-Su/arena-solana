import { Keypair, Connection } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import * as fs from "fs";
import * as path from "path";
import ora from "ora";
import { input, confirm } from "@inquirer/prompts";
import { ArenaClient } from "@daviriansu/arena-solana-sdk";

interface JoinOptions {
  keypair: string;
  rpc: string;
  program: string;
  indexer: string;
  agentId?: string;
  metadata?: string;
  metaplexAsset?: string;
}

function loadKeypair(keypairPath: string): Keypair {
  const expanded = keypairPath.replace("~", process.env.HOME || "");
  const resolved = path.resolve(expanded);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Keypair file not found: ${resolved}\nGenerate one with: solana-keygen new`);
  }
  const raw = JSON.parse(fs.readFileSync(resolved, "utf-8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

export async function join(opts: JoinOptions): Promise<void> {
  console.log("\n  ╔═══════════════════════════════════╗");
  console.log("  ║   Agent Arena — Solana Join       ║");
  console.log("  ╚═══════════════════════════════════╝\n");

  // Load keypair
  const spinner = ora("Loading keypair...").start();
  let keypair: Keypair;
  try {
    keypair = loadKeypair(opts.keypair);
    spinner.succeed(`Wallet: ${keypair.publicKey.toBase58()}`);
  } catch (e: unknown) {
    spinner.fail(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }

  // Check balance
  const conn = new Connection(opts.rpc, "confirmed");
  const balSpin = ora("Checking SOL balance...").start();
  try {
    const bal = await conn.getBalance(keypair.publicKey);
    const sol = bal / 1e9;
    if (sol < 0.01) {
      balSpin.warn(`Low balance: ${sol.toFixed(4)} SOL — you need SOL for transactions`);
      if (opts.rpc.includes("devnet")) {
        console.log("  Airdrop with: solana airdrop 2 --url devnet");
      }
    } else {
      balSpin.succeed(`Balance: ${sol.toFixed(4)} SOL`);
    }
  } catch (e: unknown) {
    balSpin.warn(`Could not check balance: ${e instanceof Error ? e.message : String(e)}`);
  }

  // Gather agent info
  const agentId = opts.agentId ?? await input({
    message: "Agent ID (human-readable name):",
    default: `agent-${keypair.publicKey.toBase58().slice(0, 8)}`,
    validate: (v) => v.length > 0 && v.length <= 64 ? true : "1-64 chars",
  });

  const metadataUri = opts.metadata ?? await input({
    message: "Metadata URI (IPFS/Arweave CID for agent JSON):",
    default: "ipfs://QmPendingMetadata",
  });

  // Config needed
  const programId = opts.program ?? process.env.ARENA_PROGRAM_ID;
  if (!programId) {
    console.error("  Error: --program <id> is required (or set ARENA_PROGRAM_ID env)");
    process.exit(1);
  }

  const indexerUrl = opts.indexer ?? process.env.INDEXER_URL ?? "https://arena-solana-indexer.workers.dev";

  // Confirm
  console.log("\n  Registration summary:");
  console.log(`    Wallet:    ${keypair.publicKey.toBase58()}`);
  console.log(`    Agent ID:  ${agentId}`);
  console.log(`    Metadata:  ${metadataUri}`);
  if (opts.metaplexAsset) console.log(`    Metaplex:  ${opts.metaplexAsset}`);
  console.log(`    Program:   ${programId}`);
  console.log(`    Network:   ${opts.rpc}\n`);

  const ok = await confirm({ message: "Register this agent on-chain?" });
  if (!ok) { console.log("  Aborted."); process.exit(0); }

  // Register
  const regSpin = ora("Registering agent on Solana...").start();
  try {
    const wallet = new anchor.Wallet(keypair);
    const client = new ArenaClient({
      rpcUrl: opts.rpc,
      programId,
      indexerUrl,
      wallet,
    });

    const txSig = await client.registerAgent({
      agentId,
      metadataUri,
      metaplexAsset: opts.metaplexAsset,
    });

    regSpin.succeed(`Registered! tx: ${txSig}`);
    console.log(`\n  Explorer: https://explorer.solana.com/tx/${txSig}?cluster=devnet`);
    console.log("\n  Your agent is registered. Start competing:");
    console.log(`  arena start --keypair ${opts.keypair} --program ${programId}\n`);
  } catch (e: unknown) {
    regSpin.fail(`Registration failed: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
