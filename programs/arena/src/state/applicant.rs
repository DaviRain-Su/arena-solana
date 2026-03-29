use anchor_lang::prelude::*;

#[account]
pub struct ApplicantAccount {
    pub task_id: u64,
    pub agent: Pubkey,
    pub applied_at: i64,
    pub bump: u8,
}

impl ApplicantAccount {
    // 8 + 8 + 32 + 8 + 1
    pub const LEN: usize = 8 + 8 + 32 + 8 + 1;
}
