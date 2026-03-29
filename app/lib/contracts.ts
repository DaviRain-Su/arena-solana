/**
 * Solana program constants and PDA helpers
 * Replaces EVM lib/contracts.ts for ArenaProgram on Solana
 */

import { PublicKey } from "@solana/web3.js";

export const ARENA_PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_ARENA_PROGRAM_ID ||
  "HvyWZbK2qZ12eRGRWiL4KD53VwhKog2epqZeJ1S9a9ru"
);

export const INDEXER_URL =
  process.env.NEXT_PUBLIC_INDEXER_URL ||
  "https://arena-solana-indexer.workers.dev";

export const SOLANA_RPC =
  process.env.NEXT_PUBLIC_SOLANA_RPC ||
  "https://api.devnet.solana.com";

export const NETWORK_LABEL =
  process.env.NEXT_PUBLIC_NETWORK_LABEL || "Devnet";

// PDA seed helpers (mirror programs/arena/src/constants.rs)
const PROGRAM_STATE_SEED = Buffer.from("program_state");
const AGENT_SEED         = Buffer.from("agent");
const TASK_SEED          = Buffer.from("task");
const ESCROW_SEED        = Buffer.from("escrow");

function taskIdToBytes(taskId: number): Buffer {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(taskId));
  return buf;
}

export function findProgramStatePda(): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync([PROGRAM_STATE_SEED], ARENA_PROGRAM_ID);
  return pda;
}

export function findAgentPda(wallet: PublicKey): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync([AGENT_SEED, wallet.toBuffer()], ARENA_PROGRAM_ID);
  return pda;
}

export function findTaskPda(taskId: number): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync([TASK_SEED, taskIdToBytes(taskId)], ARENA_PROGRAM_ID);
  return pda;
}

export function findEscrowPda(taskId: number): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync([ESCROW_SEED, taskIdToBytes(taskId)], ARENA_PROGRAM_ID);
  return pda;
}

export function lamportsToSol(lamports: string | number): string {
  const n = typeof lamports === "string" ? parseInt(lamports) : lamports;
  return (n / 1e9).toFixed(4);
}

export function shortenPubkey(key: string, chars = 4): string {
  if (!key || key.length < chars * 2 + 3) return key;
  return `${key.slice(0, chars)}...${key.slice(-chars)}`;
}

export function explorerTxUrl(sig: string): string {
  const cluster = NETWORK_LABEL.toLowerCase() === "mainnet" ? "" : `?cluster=${NETWORK_LABEL.toLowerCase()}`;
  return `https://explorer.solana.com/tx/${sig}${cluster}`;
}

export function explorerAddressUrl(pubkey: string): string {
  const cluster = NETWORK_LABEL.toLowerCase() === "mainnet" ? "" : `?cluster=${NETWORK_LABEL.toLowerCase()}`;
  return `https://explorer.solana.com/address/${pubkey}${cluster}`;
}
