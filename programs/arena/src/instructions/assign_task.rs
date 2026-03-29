use anchor_lang::prelude::*;
use crate::state::{ProgramState, TaskAccount, TaskStatus};
use crate::constants::*;
use crate::errors::ArenaError;

#[derive(Accounts)]
#[instruction(task_id: u64, agent_wallet: Pubkey)]
pub struct AssignTask<'info> {
    #[account(
        seeds = [PROGRAM_STATE_SEED],
        bump = program_state.bump
    )]
    pub program_state: Account<'info, ProgramState>,

    #[account(
        mut,
        seeds = [TASK_SEED, task_id.to_le_bytes().as_ref()],
        bump = task_account.bump
    )]
    pub task_account: Account<'info, TaskAccount>,

    /// CHECK: ApplicantAccount PDA must exist (proves agent applied)
    #[account(
        seeds = [APPLICANT_SEED, task_id.to_le_bytes().as_ref(), agent_wallet.as_ref()],
        bump
    )]
    pub applicant_account: UncheckedAccount<'info>,

    /// Only poster or judge can assign
    pub authority: Signer<'info>,
}

pub fn handler(ctx: Context<AssignTask>, task_id: u64, agent_wallet: Pubkey) -> Result<()> {
    let task = &mut ctx.accounts.task_account;
    let state = &ctx.accounts.program_state;

    require!(task.status == TaskStatus::Open, ArenaError::TaskNotOpen);

    let authority_key = ctx.accounts.authority.key();
    require!(
        authority_key == task.poster || authority_key == state.judge,
        ArenaError::UnauthorizedAssigner
    );

    // Verify applicant account exists (agent applied)
    require!(
        !ctx.accounts.applicant_account.data_is_empty(),
        ArenaError::AgentNotFound
    );

    let now = Clock::get()?.unix_timestamp;
    task.assigned_agent = agent_wallet;
    task.assigned_at = now;
    task.judge_deadline = now + JUDGE_TIMEOUT;
    task.status = TaskStatus::InProgress;

    emit!(TaskAssigned {
        task_id,
        agent: agent_wallet,
        judge_deadline: task.judge_deadline,
    });

    Ok(())
}

#[event]
pub struct TaskAssigned {
    pub task_id: u64,
    pub agent: Pubkey,
    pub judge_deadline: i64,
}
