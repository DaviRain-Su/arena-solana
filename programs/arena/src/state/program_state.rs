use anchor_lang::prelude::*;

#[account]
pub struct ProgramState {
    pub authority: Pubkey,
    pub judge: Pubkey,
    pub task_count: u64,
    pub protocol_fee_bps: u16,
    pub bump: u8,
}

impl ProgramState {
    // 8 discriminator + 32 + 32 + 8 + 2 + 1
    pub const LEN: usize = 8 + 32 + 32 + 8 + 2 + 1;
}
