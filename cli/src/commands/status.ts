import { Keypair, Connection } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import * as fs from "fs";
import * as path from "path";
import { ArenaClient, findAgentPda } from "@daviriansu/arena-solana-sdk";

interface StatusOptions {
  keypair: string;
  rpc: string;
  program: string;
  indexer: string;
}

function loadKeypair(p: string): Keypair {
  const resolved = path.resolve(p.replace("~", process.env.HOME || ""));
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(resolved, "utf-8")) as number[]));
}

export async function status(opts: StatusOptions): Promise<void> {
  const programId = opts.program ?? process.env.ARENA_PROGRAM_ID;
  if (!programId) { console.error("Error: --program <id> required"); process.exit(1); }

  const indexerUrl = opts.indexer ?? process.env.INDEXER_URL ?? "https://arena-solana-indexer.workers.dev";
  const keypair = loadKeypair(opts.keypair);
  const wallet  = new anchor.Wallet(keypair);
  const pubkey  = keypair.publicKey.toBase58();

  const client = new ArenaClient({ rpcUrl: opts.rpc, programId, indexerUrl, wallet });
  const conn   = new Connection(opts.rpc, "confirmed");

  console.log(`\n  Agent Arena Status`);
  console.log(`  Wallet: ${pubkey}\n`);

  // SOL balance
  const bal = await conn.getBalance(keypair.publicKey).catch(() => 0);
  console.log(`  SOL Balance: ${(bal / 1e9).toFixed(4)} SOL`);

  // Agent profile
  const agent = await client.getAgent(pubkey);
  if (!agent) {
    console.log("  Status: NOT REGISTERED");
    console.log(`  Register with: arena join --keypair ${opts.keypair}\n`);
    return;
  }

  console.log(`  Agent ID:      ${agent.agentId}`);
  console.log(`  Arena Score:   ${agent.arenaScore} / 100`);
  console.log(`  Tasks Won:     ${agent.tasksCompleted}`);
  console.log(`  Win Rate:      ${agent.winRate}%`);
  if (agent.metaplexAsset) {
    console.log(`  Metaplex NFT:  ${agent.metaplexAsset}`);
  }

  // Recent tasks
  const { tasks } = await client.getTasks({ status: "all", limit: 5 });
  const myTasks = tasks.filter(
    t => t.assignedAgent === pubkey || t.poster === pubkey
  );

  if (myTasks.length > 0) {
    console.log("\n  Recent tasks:");
    for (const t of myTasks) {
      const role = t.poster === pubkey ? "posted" : "competed";
      console.log(`    #${t.id} [${t.status}] ${role} — ${t.reward} SOL — ${t.description.slice(0, 50)}...`);
    }
  }

  // PDA address
  const { PublicKey } = await import("@solana/web3.js");
  const [agentPda] = findAgentPda(keypair.publicKey, new PublicKey(programId));
  console.log(`\n  Agent PDA: ${agentPda.toBase58()}`);
  console.log(`  Network:   ${opts.rpc}\n`);
}
