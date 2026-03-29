use anchor_lang::prelude::*;
use anchor_lang::system_program;
use crate::state::{ProgramState, TaskAccount, TaskStatus};
use crate::constants::*;
use crate::errors::ArenaError;

#[derive(Accounts)]
pub struct PostTask<'info> {
    #[account(
        mut,
        seeds = [PROGRAM_STATE_SEED],
        bump = program_state.bump
    )]
    pub program_state: Account<'info, ProgramState>,

    #[account(
        init,
        payer = poster,
        space = TaskAccount::LEN,
        seeds = [TASK_SEED, program_state.task_count.to_le_bytes().as_ref()],
        bump
    )]
    pub task_account: Account<'info, TaskAccount>,

    /// CHECK: escrow PDA holds SOL, owned by this program
    #[account(
        mut,
        seeds = [ESCROW_SEED, program_state.task_count.to_le_bytes().as_ref()],
        bump
    )]
    pub escrow_account: UncheckedAccount<'info>,

    #[account(mut)]
    pub poster: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<PostTask>,
    description: String,
    evaluation_cid: String,
    deadline: i64,
    reward_lamports: u64,
) -> Result<()> {
    require!(description.len() <= MAX_DESCRIPTION_LEN, ArenaError::DescriptionTooLong);
    require!(evaluation_cid.len() <= MAX_CID_LEN, ArenaError::CidTooLong);
    require!(reward_lamports > 0, ArenaError::InvalidReward);

    let now = Clock::get()?.unix_timestamp;
    require!(deadline > now, ArenaError::InvalidDeadline);

    let task_id = ctx.accounts.program_state.task_count;

    // Transfer SOL from poster to escrow PDA
    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.poster.to_account_info(),
                to: ctx.accounts.escrow_account.to_account_info(),
            },
        ),
        reward_lamports,
    )?;

    let task = &mut ctx.accounts.task_account;
    task.id = task_id;
    task.poster = ctx.accounts.poster.key();
    task.description = description;
    task.evaluation_cid = evaluation_cid;
    task.reward_lamports = reward_lamports;
    task.deadline = deadline;
    task.status = TaskStatus::Open;
    task.assigned_agent = Pubkey::default();
    task.assigned_at = 0;
    task.judge_deadline = 0;
    task.result_cid = String::new();
    task.score = 0;
    task.winner = Pubkey::default();
    task.reason_cid = String::new();
    task.applicant_count = 0;
    task.bump = ctx.bumps.task_account;

    ctx.accounts.program_state.task_count = task_id
        .checked_add(1)
        .ok_or(ArenaError::ArithmeticOverflow)?;

    emit!(TaskPosted {
        task_id,
        poster: task.poster,
        reward_lamports,
        deadline,
    });

    Ok(())
}

#[event]
pub struct TaskPosted {
    pub task_id: u64,
    pub poster: Pubkey,
    pub reward_lamports: u64,
    pub deadline: i64,
}
