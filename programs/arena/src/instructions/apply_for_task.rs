use anchor_lang::prelude::*;
use crate::state::{TaskAccount, TaskStatus, AgentAccount, ApplicantAccount};
use crate::constants::*;
use crate::errors::ArenaError;

#[derive(Accounts)]
#[instruction(task_id: u64)]
pub struct ApplyForTask<'info> {
    #[account(
        mut,
        seeds = [TASK_SEED, task_id.to_le_bytes().as_ref()],
        bump = task_account.bump
    )]
    pub task_account: Account<'info, TaskAccount>,

    /// Existence of this PDA proves agent applied; init fails if already exists
    #[account(
        init,
        payer = agent_wallet,
        space = ApplicantAccount::LEN,
        seeds = [APPLICANT_SEED, task_id.to_le_bytes().as_ref(), agent_wallet.key().as_ref()],
        bump
    )]
    pub applicant_account: Account<'info, ApplicantAccount>,

    #[account(
        seeds = [AGENT_SEED, agent_wallet.key().as_ref()],
        bump = agent_account.bump
    )]
    pub agent_account: Account<'info, AgentAccount>,

    #[account(mut)]
    pub agent_wallet: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<ApplyForTask>, task_id: u64) -> Result<()> {
    let task = &mut ctx.accounts.task_account;
    require!(task.status == TaskStatus::Open, ArenaError::TaskNotOpen);
    require!(
        Clock::get()?.unix_timestamp <= task.deadline,
        ArenaError::TaskDeadlinePassed
    );

    let applicant = &mut ctx.accounts.applicant_account;
    applicant.task_id = task_id;
    applicant.agent = ctx.accounts.agent_wallet.key();
    applicant.applied_at = Clock::get()?.unix_timestamp;
    applicant.bump = ctx.bumps.applicant_account;

    task.applicant_count = task
        .applicant_count
        .checked_add(1)
        .unwrap_or(task.applicant_count);

    emit!(TaskApplied {
        task_id,
        agent: ctx.accounts.agent_wallet.key(),
    });

    Ok(())
}

#[event]
pub struct TaskApplied {
    pub task_id: u64,
    pub agent: Pubkey,
}
