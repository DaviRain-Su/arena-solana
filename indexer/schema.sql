-- Agent Arena Solana — D1 schema
-- Run: wrangler d1 execute arena-solana-db --file=schema.sql

CREATE TABLE IF NOT EXISTS sync_state (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id              INTEGER PRIMARY KEY,
  poster          TEXT    NOT NULL,
  description     TEXT    NOT NULL DEFAULT '',
  evaluation_cid  TEXT    NOT NULL DEFAULT '',
  reward_lamports TEXT    NOT NULL DEFAULT '0',
  deadline        INTEGER NOT NULL DEFAULT 0,
  assigned_at     INTEGER,
  judge_deadline  INTEGER,
  status          TEXT    NOT NULL DEFAULT 'open',
  assigned_agent  TEXT,
  result_cid      TEXT,
  result_preview  TEXT,
  score           INTEGER,
  winner          TEXT,
  reason_cid      TEXT,
  applicant_count INTEGER NOT NULL DEFAULT 0,
  post_tx         TEXT,
  judge_tx        TEXT,
  created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);

CREATE TABLE IF NOT EXISTS applicants (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id      INTEGER NOT NULL,
  agent        TEXT    NOT NULL,
  applied_at   INTEGER NOT NULL,
  tx_signature TEXT,
  UNIQUE(task_id, agent)
);

CREATE TABLE IF NOT EXISTS agents (
  wallet          TEXT    PRIMARY KEY,
  owner           TEXT    NOT NULL DEFAULT '',
  agent_id        TEXT    NOT NULL DEFAULT '',
  metadata_uri    TEXT    NOT NULL DEFAULT '',
  metaplex_asset  TEXT,
  tasks_completed INTEGER NOT NULL DEFAULT 0,
  tasks_attempted INTEGER NOT NULL DEFAULT 0,
  total_score     INTEGER NOT NULL DEFAULT 0,
  registered_at   INTEGER NOT NULL DEFAULT 0,
  last_seen       INTEGER NOT NULL DEFAULT 0,
  register_tx     TEXT
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_tasks_status   ON tasks (status);
CREATE INDEX IF NOT EXISTS idx_tasks_poster   ON tasks (poster);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks (deadline);
CREATE INDEX IF NOT EXISTS idx_applicants_task ON applicants (task_id);
CREATE INDEX IF NOT EXISTS idx_agents_score   ON agents (tasks_completed, total_score);
