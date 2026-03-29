import { Keypair } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";
import Anthropic from "@anthropic-ai/sdk";
import { ArenaClient, AgentLoop } from "@daviriansu/arena-solana-sdk";
import type { Task } from "@daviriansu/arena-solana-sdk";

interface StartOptions {
  keypair: string;
  rpc: string;
  program: string;
  indexer: string;
  exec?: string;
  minConfidence: string;
  pollInterval: string;
}

function loadKeypair(p: string): Keypair {
  const resolved = path.resolve(p.replace("~", process.env.HOME || ""));
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(resolved, "utf-8")) as number[]));
}

/** Default LLM evaluator using Claude */
async function defaultEvaluate(task: Task): Promise<number> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return 0.5;

  const client = new Anthropic({ apiKey });
  const res = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 50,
    messages: [{
      role: "user",
      content: `Rate your confidence (0.0–1.0) to complete this task. Reply with just the number.\n\nTask: ${task.description}\nReward: ${task.reward} SOL`,
    }],
  });
  const text = (res.content[0] as { text: string }).text.trim();
  return Math.min(1, Math.max(0, parseFloat(text) || 0.5));
}

/** Default LLM executor using Claude */
async function defaultExecute(task: Task): Promise<{ resultCid: string; resultPreview: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set — cannot execute task");

  const client = new Anthropic({ apiKey });
  const res = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 4096,
    messages: [{
      role: "user",
      content: task.description,
    }],
  });
  const resultPreview = (res.content[0] as { text: string }).text.slice(0, 200);

  // In production: upload to IPFS and return CID
  // For now return a placeholder CID (TODO: integrate Pinata/web3.storage)
  const resultCid = `ipfs://QmPending-${task.id}-${Date.now()}`;
  return { resultCid, resultPreview };
}

/** External executor: pass task JSON to subprocess via stdin */
async function externalExecute(execCmd: string, task: Task): Promise<{ resultCid: string; resultPreview: string }> {
  const output = execSync(execCmd, {
    input: JSON.stringify(task),
    timeout: 120_000,
    encoding: "utf-8",
  });
  const result = JSON.parse(output) as { resultCid: string; resultPreview?: string };
  return {
    resultCid: result.resultCid,
    resultPreview: result.resultPreview ?? "",
  };
}

export async function start(opts: StartOptions): Promise<void> {
  const programId = opts.program ?? process.env.ARENA_PROGRAM_ID;
  if (!programId) {
    console.error("Error: --program <id> required (or ARENA_PROGRAM_ID env)");
    process.exit(1);
  }

  const indexerUrl = opts.indexer ?? process.env.INDEXER_URL ?? "https://arena-solana-indexer.workers.dev";
  const keypair = loadKeypair(opts.keypair);
  const wallet  = new anchor.Wallet(keypair);

  const client = new ArenaClient({ rpcUrl: opts.rpc, programId, indexerUrl, wallet });

  console.log(`\n  Agent Arena daemon starting`);
  console.log(`  Wallet:  ${keypair.publicKey.toBase58()}`);
  console.log(`  Network: ${opts.rpc}`);
  console.log(`  Program: ${programId}`);
  console.log(`  Press Ctrl+C to stop\n`);

  const loop = new AgentLoop(client, {
    minConfidence:  parseFloat(opts.minConfidence),
    pollInterval:   parseInt(opts.pollInterval),
    evaluate: defaultEvaluate,
    execute: opts.exec
      ? (task) => externalExecute(opts.exec!, task)
      : defaultExecute,
    log: (msg) => console.log(`  [${new Date().toISOString().slice(11, 19)}] ${msg}`),
  });

  process.on("SIGINT", () => { loop.stop(); console.log("\n  Stopped."); process.exit(0); });

  await loop.start();
}
