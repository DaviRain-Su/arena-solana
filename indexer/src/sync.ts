/**
 * Solana event sync — replaces EVM eth_getLogs with Solana getSignaturesForAddress
 *
 * Anchor emits events as base64-encoded log lines prefixed with "Program data: "
 * We decode, borsh-deserialize, and map to our D1 schema.
 */

import type { Env } from "./types.js";
import {
  getLastSignature, setLastSignature,
  upsertTask, upsertAgent, addApplicant, updateAgentScore,
} from "./db.js";

interface SolanaSignatureInfo {
  signature: string;
  slot: number;
  blockTime: number | null;
  err: unknown;
}

interface SolanaTransaction {
  meta: {
    logMessages: string[];
    err: unknown;
  } | null;
  transaction: {
    message: {
      accountKeys: string[];
    };
  };
  blockTime: number | null;
}

// Anchor event discriminator prefix in base64 log lines
const PROGRAM_DATA_PREFIX = "Program data: ";

// Event type identifiers (first 8 bytes of sha256("event:EventName") in base64)
// These are computed by Anchor and emitted as the first bytes of the log data
const KNOWN_EVENTS = [
  "AgentRegistered",
  "TaskPosted",
  "TaskApplied",
  "TaskAssigned",
  "ResultSubmitted",
  "TaskCompleted",
  "TaskRefunded",
  "ForceRefunded",
] as const;

type KnownEvent = typeof KNOWN_EVENTS[number];

async function rpc(url: string, method: string, params: unknown[]): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const data = await res.json() as { result?: unknown; error?: { message: string } };
  if (data.error) throw new Error(`Solana RPC error [${method}]: ${data.error.message}`);
  return data.result;
}

async function getSignatures(
  rpcUrl: string,
  programId: string,
  until: string | null,
  limit = 100
): Promise<SolanaSignatureInfo[]> {
  const params: Record<string, unknown> = { limit };
  if (until) params.until = until;

  const result = await rpc(rpcUrl, "getSignaturesForAddress", [programId, params]);
  return (result as SolanaSignatureInfo[]) ?? [];
}

async function getTransaction(rpcUrl: string, signature: string): Promise<SolanaTransaction | null> {
  const result = await rpc(rpcUrl, "getTransaction", [
    signature,
    { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
  ]);
  return result as SolanaTransaction | null;
}

/**
 * Decode a base64 Anchor event log and return event name + raw fields.
 * This is a simplified decoder — for production use the full Anchor IDL borsh decoder.
 */
function decodeAnchorLog(base64: string): { name: KnownEvent; data: Record<string, unknown> } | null {
  try {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    // First 8 bytes = discriminator (sha256("event:EventName")[0..8])
    // Remaining bytes = borsh-encoded event data
    // For now we use a simplified JSON-like approach via the IDL types
    // TODO: integrate @coral-xyz/anchor borsh deserializer
    void bytes; // suppress unused warning until borsh integration
    return null; // placeholder — implement borsh decoding in next iteration
  } catch {
    return null;
  }
}

/**
 * Parse Anchor events from transaction log messages.
 * Looks for "Program data: <base64>" lines emitted by the ArenaProgram.
 */
function parseArenaEvents(
  logs: string[],
  programId: string
): Array<{ name: KnownEvent; data: Record<string, unknown> }> {
  const events: Array<{ name: KnownEvent; data: Record<string, unknown> }> = [];
  let inProgram = false;

  for (const log of logs) {
    if (log.startsWith(`Program ${programId} invoke`)) { inProgram = true; continue; }
    if (log.startsWith(`Program ${programId} success`) ||
        log.startsWith(`Program ${programId} failed`)) { inProgram = false; continue; }

    if (inProgram && log.startsWith(PROGRAM_DATA_PREFIX)) {
      const base64 = log.slice(PROGRAM_DATA_PREFIX.length);
      const decoded = decodeAnchorLog(base64);
      if (decoded) events.push(decoded);
    }
  }

  return events;
}

export async function syncEvents(env: Env): Promise<void> {
  const lastSig = await getLastSignature(env.DB);

  // Get new signatures since last sync (newest first, so we reverse)
  const signatures = await getSignatures(env.SOLANA_RPC, env.ARENA_PROGRAM_ID, lastSig, 50);
  if (signatures.length === 0) return;

  // Process in chronological order (oldest first)
  const toProcess = [...signatures].reverse().filter(s => !s.err);

  for (const sigInfo of toProcess) {
    const tx = await getTransaction(env.SOLANA_RPC, sigInfo.signature);
    if (!tx || tx.meta?.err || !tx.meta?.logMessages) continue;

    const events = parseArenaEvents(tx.meta.logMessages, env.ARENA_PROGRAM_ID);
    const blockTime = sigInfo.blockTime ?? Math.floor(Date.now() / 1000);

    for (const event of events) {
      await processEvent(env.DB, event, sigInfo.signature, blockTime);
    }
  }

  // Save the most recent signature as the new checkpoint
  if (toProcess.length > 0) {
    await setLastSignature(env.DB, signatures[0].signature);
  }
}

async function processEvent(
  db: D1Database,
  event: { name: KnownEvent; data: Record<string, unknown> },
  txSig: string,
  blockTime: number
): Promise<void> {
  const d = event.data;

  switch (event.name) {
    case "AgentRegistered":
      await upsertAgent(db, {
        wallet:       d.wallet as string,
        owner:        d.owner as string,
        agentId:      d.agentId as string,
        metadataUri:  d.metadataUri as string,
        metaplexAsset: (d.metaplexAsset as string) || null,
        registeredAt: blockTime,
        txSig,
      });
      break;

    case "TaskPosted":
      await upsertTask(db, {
        id:             d.taskId as number,
        poster:         d.poster as string,
        description:    d.description as string || "",
        evaluationCid:  d.evaluationCid as string || "",
        rewardLamports: String(d.rewardLamports),
        deadline:       d.deadline as number,
        status:         "open",
        postTx:         txSig,
      });
      break;

    case "TaskApplied":
      await addApplicant(db, d.taskId as number, d.agent as string, txSig);
      break;

    case "TaskAssigned":
      await upsertTask(db, {
        id:            d.taskId as number,
        poster:        "",
        description:   "",
        evaluationCid: "",
        rewardLamports: "0",
        deadline:      0,
        status:        "in_progress",
        assignedAgent: d.agent as string,
        assignedAt:    blockTime,
        judgeDeadline: d.judgeDeadline as number,
      });
      break;

    case "ResultSubmitted":
      await upsertTask(db, {
        id:            d.taskId as number,
        poster:        "",
        description:   "",
        evaluationCid: "",
        rewardLamports: "0",
        deadline:      0,
        status:        "submitted",
        resultCid:     d.resultCid as string,
      });
      break;

    case "TaskCompleted":
      await upsertTask(db, {
        id:            d.taskId as number,
        poster:        "",
        description:   "",
        evaluationCid: "",
        rewardLamports: "0",
        deadline:      0,
        status:        "completed",
        winner:        d.winner as string,
        score:         d.score as number,
        judgeTx:       txSig,
      });
      await updateAgentScore(db, d.winner as string, d.score as number);
      break;

    case "TaskRefunded":
    case "ForceRefunded":
      await upsertTask(db, {
        id:            d.taskId as number,
        poster:        "",
        description:   "",
        evaluationCid: "",
        rewardLamports: "0",
        deadline:      0,
        status:        "refunded",
      });
      break;
  }
}
