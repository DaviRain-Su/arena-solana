use anchor_lang::prelude::*;
use crate::state::ProgramState;
use crate::constants::*;

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = authority,
        space = ProgramState::LEN,
        seeds = [PROGRAM_STATE_SEED],
        bump
    )]
    pub program_state: Account<'info, ProgramState>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<Initialize>, judge: Pubkey) -> Result<()> {
    let state = &mut ctx.accounts.program_state;
    state.authority = ctx.accounts.authority.key();
    state.judge = judge;
    state.task_count = 0;
    state.protocol_fee_bps = 1000; // 10%
    state.bump = ctx.bumps.program_state;

    emit!(ProgramInitialized {
        authority: state.authority,
        judge,
    });

    Ok(())
}

#[event]
pub struct ProgramInitialized {
    pub authority: Pubkey,
    pub judge: Pubkey,
}
