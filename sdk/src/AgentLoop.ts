import type { ArenaClient } from "./ArenaClient.js";
import type { Task } from "./types.js";

export interface AgentLoopConfig {
  /** Called to decide if the agent can/should do this task. Return confidence 0-1. */
  evaluate: (task: Task) => Promise<number>;
  /** Called to actually execute the task. Return resultCid (IPFS) + preview. */
  execute: (task: Task) => Promise<{ resultCid: string; resultPreview: string }>;
  /** Minimum confidence to apply for a task (default: 0.7) */
  minConfidence?: number;
  /** Poll interval in ms (default: 30_000) */
  pollInterval?: number;
  /** Max concurrent tasks to hold (default: 3) */
  maxConcurrent?: number;
  /** Logger (default: console) */
  log?: (msg: string) => void;
}

export class AgentLoop {
  private client: ArenaClient;
  private cfg: Required<AgentLoopConfig>;
  private running = false;
  private failedTaskIds = new Set<number>();
  private skipApplyIds  = new Set<number>();

  constructor(client: ArenaClient, config: AgentLoopConfig) {
    this.client = client;
    this.cfg = {
      minConfidence: 0.7,
      pollInterval: 30_000,
      maxConcurrent: 3,
      log: (msg) => console.log(`[agent] ${msg}`),
      ...config,
    };
  }

  async start(): Promise<void> {
    this.running = true;
    const wallet = this.client.wallet.publicKey.toBase58();
    this.cfg.log(`Starting agent loop for ${wallet}`);

    while (this.running) {
      try { await this.tick(); }
      catch (e: unknown) { this.cfg.log(`Tick error: ${e instanceof Error ? e.message : String(e)}`); }
      await sleep(this.cfg.pollInterval);
    }
  }

  stop() { this.running = false; }

  private async tick() {
    await this.processAssigned().catch(e =>
      this.cfg.log(`processAssigned error: ${e instanceof Error ? e.message : String(e)}`)
    );
    await this.discoverAndApply().catch(e =>
      this.cfg.log(`discoverAndApply error: ${e instanceof Error ? e.message : String(e)}`)
    );
  }

  private async processAssigned() {
    const walletStr = this.client.wallet.publicKey.toBase58();
    const { tasks } = await this.client.getTasks({ status: "in_progress", limit: 20 });
    const assigned = tasks.filter(t => t.assignedAgent === walletStr);

    this.cfg.log(`Assigned tasks: ${assigned.length}`);

    for (const task of assigned) {
      if (this.failedTaskIds.has(task.id)) continue;

      this.cfg.log(`Executing task #${task.id}: ${task.description.slice(0, 60)}...`);
      try {
        const result = await this.cfg.execute(task);
        const sig = await this.client.submitResult(task.id, result.resultCid);
        this.cfg.log(`Submitted task #${task.id} → ${sig.slice(0, 20)}...`);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        this.cfg.log(`Execution failed for #${task.id}: ${msg}`);
        this.failedTaskIds.add(task.id);
      }
    }
  }

  private async discoverAndApply() {
    const walletStr = this.client.wallet.publicKey.toBase58();
    const { tasks: assigned } = await this.client.getTasks({ status: "in_progress" });
    const myAssigned = assigned.filter(t => t.assignedAgent === walletStr);

    if (myAssigned.length >= this.cfg.maxConcurrent) {
      this.cfg.log(`At max concurrent tasks (${this.cfg.maxConcurrent}), skipping discovery`);
      return;
    }

    const { tasks: open } = await this.client.getTasks({ status: "open", sort: "reward_desc", limit: 10 });
    this.cfg.log(`Open tasks found: ${open.length}`);

    for (const task of open) {
      if (this.skipApplyIds.has(task.id)) continue;
      if (task.poster === walletStr) { this.skipApplyIds.add(task.id); continue; }

      const confidence = await this.cfg.evaluate(task);
      if (confidence >= this.cfg.minConfidence) {
        try {
          const sig = await this.client.applyForTask(task.id);
          this.cfg.log(`Applied for task #${task.id} (confidence=${confidence.toFixed(2)}) → ${sig.slice(0, 20)}...`);
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : String(e);
          this.skipApplyIds.add(task.id);
          this.cfg.log(`Apply failed for #${task.id}: ${msg.slice(0, 80)}`);
        }
      }
    }
  }
}

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }
