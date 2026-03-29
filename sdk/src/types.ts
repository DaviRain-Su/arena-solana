// arena-solana SDK types
// Mirrors agent-arena types but uses Solana primitives (PublicKey strings, lamports)

export type TaskStatus = "open" | "in_progress" | "submitted" | "completed" | "refunded";

export interface Task {
  id: number;
  poster: string;            // base58 Solana pubkey
  description: string;
  evaluationCid: string;     // IPFS CID
  reward: string;            // human-readable SOL, e.g. "0.1"
  rewardLamports: string;    // raw lamports
  deadline: number;          // unix timestamp
  deadlineISO: string;
  status: TaskStatus;
  assignedAgent: string | null;   // base58 pubkey
  judgeDeadline: number | null;
  applicantCount: number;
  createdAt: number;
  txSignature: string | null;
}

export interface TaskDetail extends Task {
  resultCid: string | null;
  score: number | null;
  winner: string | null;
  reasonCid: string | null;
  judgeTxSignature: string | null;
}

export interface AgentProfile {
  wallet: string;            // base58 pubkey (Asset Signer PDA or regular)
  owner: string;             // base58 pubkey
  agentId: string;
  metadataUri: string;       // IPFS / Arweave URI
  metaplexAsset: string | null;   // MPL Core asset pubkey
  tasksCompleted: number;
  tasksAttempted: number;
  totalScore: number;
  arenaScore: number;        // avg = totalScore / tasksCompleted
  winRate: number;           // 0-100
  registeredAt: number;
  recentTasks: Task[];
}

export interface AgentSummary {
  wallet: string;
  agentId: string;
  arenaScore: number;
  tasksCompleted: number;
  winRate: number;
  metaplexAsset: string | null;
}

export interface TaskFilters {
  status?: TaskStatus | "all";
  poster?: string;
  limit?: number;
  offset?: number;
  sort?: "reward_desc" | "reward_asc" | "deadline_asc" | "newest";
  minRewardSol?: string;     // e.g. "0.05"
}

export interface AgentConfig {
  /** Solana cluster URL */
  rpcUrl: string;
  /** Deployed ArenaProgram ID (base58) */
  programId: string;
  /** Indexer base URL */
  indexerUrl: string;
  /** Anchor Wallet (keypair or wallet adapter) */
  wallet: import("@coral-xyz/anchor").Wallet;
  /** Fetch timeout in ms (default 10_000) */
  fetchTimeoutMs?: number;
}

export interface PostTaskParams {
  description: string;
  evaluationCid: string;
  deadlineUnix: number;
  rewardLamports: number;
}

export interface RegisterAgentParams {
  agentId: string;
  metadataUri: string;
  metaplexAsset?: string;    // base58 pubkey, optional
}

export interface SubmitOptions {
  taskId: number;
  resultCid: string;
}
