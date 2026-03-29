use anchor_lang::prelude::*;
use crate::state::{TaskAccount, TaskStatus};
use crate::constants::*;
use crate::errors::ArenaError;

#[derive(Accounts)]
#[instruction(task_id: u64)]
pub struct ForceRefund<'info> {
    #[account(
        mut,
        seeds = [TASK_SEED, task_id.to_le_bytes().as_ref()],
        bump = task_account.bump
    )]
    pub task_account: Account<'info, TaskAccount>,

    /// CHECK: escrow PDA
    #[account(
        mut,
        seeds = [ESCROW_SEED, task_id.to_le_bytes().as_ref()],
        bump
    )]
    pub escrow_account: UncheckedAccount<'info>,

    /// CHECK: poster receives refund
    #[account(mut)]
    pub poster_account: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<ForceRefund>, task_id: u64) -> Result<()> {
    let task = &mut ctx.accounts.task_account;

    require!(
        task.status == TaskStatus::Submitted || task.status == TaskStatus::InProgress,
        ArenaError::TaskNotInProgress
    );

    let now = Clock::get()?.unix_timestamp;
    require!(now > task.judge_deadline, ArenaError::JudgeTimeoutNotElapsed);

    let escrow_lamports = ctx.accounts.escrow_account.lamports();

    **ctx.accounts.escrow_account.try_borrow_mut_lamports()? -= escrow_lamports;
    **ctx.accounts.poster_account.try_borrow_mut_lamports()? += escrow_lamports;

    task.status = TaskStatus::Refunded;

    emit!(ForceRefunded {
        task_id,
        poster: task.poster,
        amount: escrow_lamports,
    });

    Ok(())
}

#[event]
pub struct ForceRefunded {
    pub task_id: u64,
    pub poster: Pubkey,
    pub amount: u64,
}
