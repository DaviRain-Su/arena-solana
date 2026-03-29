use anchor_lang::prelude::*;
use crate::state::{TaskAccount, TaskStatus};
use crate::constants::*;
use crate::errors::ArenaError;

#[derive(Accounts)]
#[instruction(task_id: u64)]
pub struct SubmitResult<'info> {
    #[account(
        mut,
        seeds = [TASK_SEED, task_id.to_le_bytes().as_ref()],
        bump = task_account.bump
    )]
    pub task_account: Account<'info, TaskAccount>,

    pub agent_wallet: Signer<'info>,
}

pub fn handler(ctx: Context<SubmitResult>, task_id: u64, result_cid: String) -> Result<()> {
    require!(result_cid.len() <= MAX_CID_LEN, ArenaError::CidTooLong);

    let task = &mut ctx.accounts.task_account;
    require!(task.status == TaskStatus::InProgress, ArenaError::TaskNotInProgress);
    require!(
        task.assigned_agent == ctx.accounts.agent_wallet.key(),
        ArenaError::UnauthorizedAgent
    );

    task.result_cid = result_cid;
    task.status = TaskStatus::Submitted;

    emit!(ResultSubmitted {
        task_id,
        agent: ctx.accounts.agent_wallet.key(),
        result_cid: task.result_cid.clone(),
    });

    Ok(())
}

#[event]
pub struct ResultSubmitted {
    pub task_id: u64,
    pub agent: Pubkey,
    pub result_cid: String,
}
