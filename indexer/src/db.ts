import type { Task, TaskDetail, TaskFilters, AgentRow } from "./types.js";

const LAMPORTS_PER_SOL = 1_000_000_000;

function lamportsToSol(lamports: string): string {
  try { return String(Number(BigInt(lamports)) / LAMPORTS_PER_SOL); }
  catch { return "0"; }
}

function rowToTask(row: Record<string, unknown>): Task {
  return {
    id:              row.id as number,
    poster:          row.poster as string,
    description:     row.description as string,
    evaluationCid:   row.evaluation_cid as string,
    reward:          lamportsToSol(row.reward_lamports as string),
    rewardLamports:  row.reward_lamports as string,
    deadline:        row.deadline as number,
    deadlineISO:     new Date((row.deadline as number) * 1000).toISOString(),
    status:          row.status as Task["status"],
    assignedAgent:   (row.assigned_agent as string) || null,
    judgeDeadline:   (row.judge_deadline as number) || null,
    applicantCount:  (row.applicant_count as number) || 0,
    createdAt:       row.created_at as number,
    txSignature:     (row.post_tx as string) || null,
  };
}

export function rowToTaskDetail(row: Record<string, unknown>): TaskDetail {
  return {
    ...rowToTask(row),
    resultCid:        (row.result_cid as string) || null,
    resultPreview:    (row.result_preview as string) || null,
    score:            row.score != null ? (row.score as number) : null,
    winner:           (row.winner as string) || null,
    reasonCid:        (row.reason_cid as string) || null,
    judgeTxSignature: (row.judge_tx as string) || null,
  };
}

export function rowToAgent(row: AgentRow) {
  return {
    wallet:          row.wallet,
    owner:           row.owner || null,
    agentId:         row.agent_id,
    metadataUri:     row.metadata_uri,
    metaplexAsset:   row.metaplex_asset || null,
    tasksCompleted:  row.tasks_completed,
    tasksAttempted:  row.tasks_attempted,
    totalScore:      row.total_score,
    arenaScore:      row.tasks_completed > 0 ? Math.round(row.total_score / row.tasks_completed) : 0,
    winRate:         row.tasks_attempted > 0 ? Math.round((row.tasks_completed / row.tasks_attempted) * 100) : 0,
    registeredAt:    row.registered_at,
    lastSeen:        row.last_seen || 0,
    online:          (row.last_seen || 0) > Math.floor(Date.now() / 1000) - 300,
  };
}

// ── Sync state ─────────────────────────────────────────────────────

export async function getLastSignature(db: D1Database): Promise<string | null> {
  const row = await db.prepare("SELECT value FROM sync_state WHERE key = 'last_signature'").first<{ value: string }>();
  return row?.value ?? null;
}

export async function setLastSignature(db: D1Database, sig: string): Promise<void> {
  await db.prepare("INSERT OR REPLACE INTO sync_state (key, value) VALUES ('last_signature', ?)")
    .bind(sig).run();
}

// ── Tasks ──────────────────────────────────────────────────────────

export async function upsertTask(db: D1Database, t: {
  id: number; poster: string; description: string; evaluationCid: string;
  rewardLamports: string; deadline: number; assignedAt?: number | null;
  judgeDeadline?: number | null; status: string; assignedAgent?: string | null;
  resultCid?: string | null; score?: number | null; winner?: string | null;
  reasonCid?: string | null; postTx?: string | null; judgeTx?: string | null;
  applicantCount?: number;
}): Promise<void> {
  await db.prepare(`
    INSERT INTO tasks (
      id, poster, description, evaluation_cid, reward_lamports, deadline,
      assigned_at, judge_deadline, status, assigned_agent, result_cid,
      score, winner, reason_cid, post_tx, judge_tx, applicant_count
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET
      status         = excluded.status,
      assigned_at    = COALESCE(excluded.assigned_at,    tasks.assigned_at),
      assigned_agent = COALESCE(excluded.assigned_agent, tasks.assigned_agent),
      judge_deadline = COALESCE(excluded.judge_deadline, tasks.judge_deadline),
      result_cid     = COALESCE(excluded.result_cid,     tasks.result_cid),
      score          = COALESCE(excluded.score,          tasks.score),
      winner         = COALESCE(excluded.winner,         tasks.winner),
      reason_cid     = COALESCE(excluded.reason_cid,     tasks.reason_cid),
      judge_tx       = COALESCE(excluded.judge_tx,       tasks.judge_tx),
      applicant_count = COALESCE(excluded.applicant_count, tasks.applicant_count)
  `).bind(
    t.id, t.poster, t.description, t.evaluationCid, t.rewardLamports,
    t.deadline, t.assignedAt ?? null, t.judgeDeadline ?? null, t.status,
    t.assignedAgent ?? null, t.resultCid ?? null, t.score ?? null,
    t.winner ?? null, t.reasonCid ?? null, t.postTx ?? null, t.judgeTx ?? null,
    t.applicantCount ?? 0
  ).run();
}

export async function getTasks(db: D1Database, filters: TaskFilters) {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.status && filters.status !== "all") {
    conditions.push("status = ?"); params.push(filters.status);
  }
  if (filters.poster) {
    conditions.push("poster = ?"); params.push(filters.poster);
  }
  if (filters.minReward) {
    const minLamports = Math.floor(parseFloat(filters.minReward) * 1e9);
    conditions.push("CAST(reward_lamports AS INTEGER) >= ?"); params.push(minLamports);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const sortMap: Record<string, string> = {
    reward_desc:  "CAST(reward_lamports AS INTEGER) DESC",
    reward_asc:   "CAST(reward_lamports AS INTEGER) ASC",
    deadline_asc: "deadline ASC",
    newest:       "id DESC",
  };
  const orderBy = sortMap[filters.sort || "newest"] || "id DESC";
  const limit  = filters.limit  ?? 20;
  const offset = filters.offset ?? 0;

  const [rows, countRow] = await Promise.all([
    db.prepare(`SELECT * FROM tasks ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
      .bind(...params, limit, offset).all<Record<string, unknown>>(),
    db.prepare(`SELECT COUNT(*) as total FROM tasks ${where}`)
      .bind(...params).first<{ total: number }>(),
  ]);

  return {
    total: countRow?.total ?? 0,
    tasks: (rows.results ?? []).map(rowToTask),
  };
}

export async function getTaskById(db: D1Database, id: number): Promise<TaskDetail | null> {
  const row = await db.prepare("SELECT * FROM tasks WHERE id = ?")
    .bind(id).first<Record<string, unknown>>();
  return row ? rowToTaskDetail(row) : null;
}

export async function addApplicant(db: D1Database, taskId: number, agent: string, txSig: string): Promise<void> {
  await db.prepare(`
    INSERT OR IGNORE INTO applicants (task_id, agent, applied_at, tx_signature)
    VALUES (?, ?, ?, ?)
  `).bind(taskId, agent, Math.floor(Date.now() / 1000), txSig).run();

  await db.prepare("UPDATE tasks SET applicant_count = applicant_count + 1 WHERE id = ?")
    .bind(taskId).run();
}

export async function getApplicants(db: D1Database, taskId: number) {
  const rows = await db.prepare("SELECT * FROM applicants WHERE task_id = ? ORDER BY applied_at ASC")
    .bind(taskId).all<{ agent: string; applied_at: number; tx_signature: string }>();
  return rows.results ?? [];
}

// ── Agents ─────────────────────────────────────────────────────────

export async function upsertAgent(db: D1Database, a: {
  wallet: string; owner: string; agentId: string; metadataUri: string;
  metaplexAsset?: string | null; registeredAt: number; txSig?: string;
}): Promise<void> {
  await db.prepare(`
    INSERT INTO agents (wallet, owner, agent_id, metadata_uri, metaplex_asset, registered_at, register_tx)
    VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(wallet) DO UPDATE SET
      metadata_uri   = excluded.metadata_uri,
      metaplex_asset = COALESCE(excluded.metaplex_asset, agents.metaplex_asset),
      owner          = excluded.owner
  `).bind(
    a.wallet, a.owner, a.agentId, a.metadataUri,
    a.metaplexAsset ?? null, a.registeredAt, a.txSig ?? null
  ).run();
}

export async function updateAgentScore(db: D1Database, wallet: string, score: number): Promise<void> {
  await db.prepare(`
    UPDATE agents SET
      tasks_completed = tasks_completed + 1,
      tasks_attempted = tasks_attempted + 1,
      total_score     = total_score + ?
    WHERE wallet = ?
  `).bind(score, wallet).run();
}

export async function getAgent(db: D1Database, wallet: string) {
  const row = await db.prepare("SELECT * FROM agents WHERE wallet = ?")
    .bind(wallet).first<AgentRow>();
  return row ? rowToAgent(row) : null;
}

export async function getLeaderboard(db: D1Database, limit = 20) {
  const rows = await db.prepare(`
    SELECT * FROM agents WHERE tasks_completed > 0
    ORDER BY CAST(total_score AS REAL) / tasks_completed DESC
    LIMIT ?
  `).bind(limit).all<AgentRow>();
  return (rows.results ?? []).map(rowToAgent);
}

export async function getStats(db: D1Database) {
  const [tasks, agents] = await Promise.all([
    db.prepare("SELECT COUNT(*) as total, SUM(CAST(reward_lamports AS INTEGER)) as volume FROM tasks").first<{ total: number; volume: number }>(),
    db.prepare("SELECT COUNT(*) as total FROM agents").first<{ total: number }>(),
  ]);
  return {
    totalTasks:   tasks?.total ?? 0,
    totalAgents:  agents?.total ?? 0,
    totalVolumeLamports: String(tasks?.volume ?? 0),
    totalVolumeSol: String((tasks?.volume ?? 0) / 1e9),
  };
}

export async function updateHeartbeat(db: D1Database, wallet: string): Promise<void> {
  await db.prepare("UPDATE agents SET last_seen = ? WHERE wallet = ?")
    .bind(Math.floor(Date.now() / 1000), wallet).run();
}

export async function storeResult(db: D1Database, taskId: number, preview: string): Promise<void> {
  await db.prepare("UPDATE tasks SET result_preview = ? WHERE id = ?")
    .bind(preview, taskId).run();
}
