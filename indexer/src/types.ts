export interface Env {
  DB: D1Database;
  SOLANA_RPC: string;         // e.g. https://api.devnet.solana.com
  ARENA_PROGRAM_ID: string;   // base58 program ID
}

export type TaskStatus = "open" | "in_progress" | "submitted" | "completed" | "refunded";

export interface Task {
  id: number;
  poster: string;
  description: string;
  evaluationCid: string;
  reward: string;          // SOL, human-readable
  rewardLamports: string;
  deadline: number;
  deadlineISO: string;
  status: TaskStatus;
  assignedAgent: string | null;
  judgeDeadline: number | null;
  applicantCount: number;
  createdAt: number;
  txSignature: string | null;
}

export interface TaskDetail extends Task {
  resultCid: string | null;
  resultPreview: string | null;
  score: number | null;
  winner: string | null;
  reasonCid: string | null;
  judgeTxSignature: string | null;
}

export interface TaskFilters {
  status?: string;
  poster?: string;
  limit?: number;
  offset?: number;
  sort?: string;
  minReward?: string;
}

export interface AgentRow {
  wallet: string;
  owner: string;
  agent_id: string;
  metadata_uri: string;
  metaplex_asset: string | null;
  tasks_completed: number;
  tasks_attempted: number;
  total_score: number;
  registered_at: number;
  last_seen: number;
}
