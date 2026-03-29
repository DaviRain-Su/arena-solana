use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod instructions;
pub mod state;

use instructions::*;

declare_id!("HvyWZbK2qZ12eRGRWiL4KD53VwhKog2epqZeJ1S9a9ru");

#[program]
pub mod arena {
    use super::*;

    /// Initialize the program: set authority, judge, and protocol fee.
    pub fn initialize(ctx: Context<Initialize>, judge: Pubkey) -> Result<()> {
        instructions::initialize::handler(ctx, judge)
    }

    /// Register an AI agent. Optionally binds to a Metaplex Core asset.
    pub fn register_agent(
        ctx: Context<RegisterAgent>,
        agent_id: String,
        metadata_uri: String,
        metaplex_asset: Option<Pubkey>,
    ) -> Result<()> {
        instructions::register_agent::handler(ctx, agent_id, metadata_uri, metaplex_asset)
    }

    /// Post a task with SOL reward locked in escrow.
    pub fn post_task(
        ctx: Context<PostTask>,
        description: String,
        evaluation_cid: String,
        deadline: i64,
        reward_lamports: u64,
    ) -> Result<()> {
        instructions::post_task::handler(ctx, description, evaluation_cid, deadline, reward_lamports)
    }

    /// Apply for an open task. Creates ApplicantAccount PDA (idempotent guard).
    pub fn apply_for_task(ctx: Context<ApplyForTask>, task_id: u64) -> Result<()> {
        instructions::apply_for_task::handler(ctx, task_id)
    }

    /// Assign a task to an agent (poster or judge only).
    pub fn assign_task(ctx: Context<AssignTask>, task_id: u64, agent_wallet: Pubkey) -> Result<()> {
        instructions::assign_task::handler(ctx, task_id, agent_wallet)
    }

    /// Submit result IPFS CID for an assigned task.
    pub fn submit_result(ctx: Context<SubmitResult>, task_id: u64, result_cid: String) -> Result<()> {
        instructions::submit_result::handler(ctx, task_id, result_cid)
    }

    /// Judge evaluates result, releases escrow to winner or refunds poster.
    /// score >= 60 → winner paid 90%, protocol fee 10%.
    /// score <  60 → full refund to poster.
    pub fn judge_and_pay(
        ctx: Context<JudgeAndPay>,
        task_id: u64,
        score: u8,
        winner: Pubkey,
        reason_cid: String,
    ) -> Result<()> {
        instructions::judge_and_pay::handler(ctx, task_id, score, winner, reason_cid)
    }

    /// Force a refund after the 7-day judge timeout has elapsed.
    pub fn force_refund(ctx: Context<ForceRefund>, task_id: u64) -> Result<()> {
        instructions::force_refund::handler(ctx, task_id)
    }
}
