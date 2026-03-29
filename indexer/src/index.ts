import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env } from "./types.js";
import { syncEvents } from "./sync.js";
import {
  getTasks, getTaskById, getApplicants,
  getAgent, getLeaderboard, getStats,
  updateHeartbeat, storeResult,
} from "./db.js";

const app = new Hono<{ Bindings: Env }>();

app.use("*", cors());

// ── Health ─────────────────────────────────────────────────────────

app.get("/health", async (c) => {
  let slot: number | null = null;
  try {
    const res = await fetch(c.env.SOLANA_RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot", params: [] }),
    });
    const data = await res.json() as { result: number };
    slot = data.result;
  } catch {}

  return c.json({
    status: "ok",
    chain: "solana",
    slot,
    programId: c.env.ARENA_PROGRAM_ID,
  });
});

app.get("/stats", async (c) => c.json(await getStats(c.env.DB)));

// ── Tasks ──────────────────────────────────────────────────────────

app.get("/tasks", async (c) => {
  const status    = c.req.query("status") || "open";
  const poster    = c.req.query("poster");
  const limit     = Math.min(parseInt(c.req.query("limit") || "20"), 100);
  const offset    = parseInt(c.req.query("offset") || "0");
  const sort      = c.req.query("sort") || "newest";
  const minReward = c.req.query("min_reward");

  return c.json(await getTasks(c.env.DB, { status, poster, limit, offset, sort, minReward }));
});

app.get("/tasks/:taskId", async (c) => {
  const taskId = parseInt(c.req.param("taskId"));
  const task = await getTaskById(c.env.DB, taskId);
  if (!task) return c.json({ error: "Task not found" }, 404);
  return c.json(task);
});

app.get("/tasks/:taskId/applicants", async (c) => {
  const taskId = parseInt(c.req.param("taskId"));
  return c.json({ applicants: await getApplicants(c.env.DB, taskId) });
});

app.post("/tasks/:taskId/result-preview", async (c) => {
  const taskId = parseInt(c.req.param("taskId"));
  const { preview } = await c.req.json<{ preview: string }>();
  if (!preview) return c.json({ error: "preview required" }, 400);
  await storeResult(c.env.DB, taskId, preview);
  return c.json({ ok: true });
});

// ── Agents ─────────────────────────────────────────────────────────

app.get("/agents/:wallet", async (c) => {
  const agent = await getAgent(c.env.DB, c.req.param("wallet"));
  if (!agent) return c.json({ error: "Agent not found" }, 404);
  return c.json(agent);
});

app.get("/leaderboard", async (c) => {
  const limit = Math.min(parseInt(c.req.query("limit") || "20"), 100);
  return c.json(await getLeaderboard(c.env.DB, limit));
});

app.post("/heartbeat", async (c) => {
  const { wallet } = await c.req.json<{ wallet: string }>();
  if (!wallet) return c.json({ error: "wallet required" }, 400);
  await updateHeartbeat(c.env.DB, wallet);
  return c.json({ ok: true });
});

// ── Default export (Cloudflare Worker) ────────────────────────────

export default {
  fetch: app.fetch,

  // Cron trigger: sync Solana events every 30 seconds
  async scheduled(_event: unknown, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(syncEvents(env));
  },
};
