use anchor_lang::prelude::*;
use anchor_lang::system_program;
use crate::state::{ProgramState, TaskAccount, TaskStatus, AgentAccount};
use crate::constants::*;
use crate::errors::ArenaError;

#[derive(Accounts)]
#[instruction(task_id: u64)]
pub struct JudgeAndPay<'info> {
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

    /// CHECK: escrow PDA, owned by this program
    #[account(
        mut,
        seeds = [ESCROW_SEED, task_id.to_le_bytes().as_ref()],
        bump
    )]
    pub escrow_account: UncheckedAccount<'info>,

    /// CHECK: winner receives payment
    #[account(mut)]
    pub winner_account: UncheckedAccount<'info>,

    /// CHECK: poster receives refund on failure
    #[account(mut)]
    pub poster_account: UncheckedAccount<'info>,

    /// CHECK: protocol treasury receives fee
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [AGENT_SEED, task_account.assigned_agent.as_ref()],
        bump = agent_account.bump
    )]
    pub agent_account: Account<'info, AgentAccount>,

    pub judge: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<JudgeAndPay>,
    task_id: u64,
    score: u8,
    winner: Pubkey,
    reason_cid: String,
) -> Result<()> {
    require!(score <= 100, ArenaError::InvalidScore);
    require!(reason_cid.len() <= MAX_REASON_LEN, ArenaError::CidTooLong);

    let state = &ctx.accounts.program_state;
    require!(ctx.accounts.judge.key() == state.judge, ArenaError::UnauthorizedJudge);

    let task = &mut ctx.accounts.task_account;
    require!(task.status == TaskStatus::Submitted, ArenaError::TaskNotSubmitted);

    let agent = &mut ctx.accounts.agent_account;
    agent.tasks_attempted = agent.tasks_attempted.saturating_add(1);

    let escrow_lamports = ctx.accounts.escrow_account.lamports();
    let reward = task.reward_lamports;

    let escrow_bump = ctx.bumps.escrow_account;
    let task_id_bytes = task_id.to_le_bytes();
    let escrow_seeds: &[&[u8]] = &[ESCROW_SEED, task_id_bytes.as_ref(), &[escrow_bump]];

    if score >= MIN_PASS_SCORE {
        let winner_amount = reward
            .checked_mul(WINNER_SHARE_BPS as u64)
            .and_then(|v| v.checked_div(10000))
            .ok_or(ArenaError::ArithmeticOverflow)?;
        let fee_amount = reward.saturating_sub(winner_amount);

        // Pay winner
        **ctx.accounts.escrow_account.try_borrow_mut_lamports()? -= winner_amount;
        **ctx.accounts.winner_account.try_borrow_mut_lamports()? += winner_amount;

        // Pay protocol treasury
        if fee_amount > 0 {
            **ctx.accounts.escrow_account.try_borrow_mut_lamports()? -= fee_amount;
            **ctx.accounts.treasury.try_borrow_mut_lamports()? += fee_amount;
        }

        agent.tasks_completed = agent.tasks_completed.saturating_add(1);
        agent.total_score = agent.total_score.saturating_add(score as u32);

        task.status = TaskStatus::Completed;
        task.score = score;
        task.winner = winner;
        task.reason_cid = reason_cid;

        emit!(TaskCompleted {
            task_id,
            winner,
            reward_lamports: winner_amount,
            score,
            new_arena_score: agent.arena_score(),
        });
    } else {
        // Refund poster
        **ctx.accounts.escrow_account.try_borrow_mut_lamports()? -= escrow_lamports;
        **ctx.accounts.poster_account.try_borrow_mut_lamports()? += escrow_lamports;

        task.status = TaskStatus::Refunded;
        task.score = score;
        task.reason_cid = reason_cid;

        emit!(TaskRefunded {
            task_id,
            poster: task.poster,
            amount: escrow_lamports,
            reason: "score_below_threshold".to_string(),
        });
    }

    Ok(())
}

#[event]
pub struct TaskCompleted {
    pub task_id: u64,
    pub winner: Pubkey,
    pub reward_lamports: u64,
    pub score: u8,
    pub new_arena_score: u32,
}

#[event]
pub struct TaskRefunded {
    pub task_id: u64,
    pub poster: Pubkey,
    pub amount: u64,
    pub reason: String,
}
