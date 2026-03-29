use anchor_lang::prelude::*;
use crate::constants::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum TaskStatus {
    Open,
    InProgress,
    Submitted,
    Completed,
    Refunded,
}

#[account]
pub struct TaskAccount {
    pub id: u64,
    pub poster: Pubkey,
    pub description: String,
    pub evaluation_cid: String,
    pub reward_lamports: u64,
    pub deadline: i64,
    pub status: TaskStatus,
    /// Pubkey::default() when unassigned
    pub assigned_agent: Pubkey,
    pub assigned_at: i64,
    /// assigned_at + JUDGE_TIMEOUT
    pub judge_deadline: i64,
    pub result_cid: String,
    pub score: u8,
    pub winner: Pubkey,
    pub reason_cid: String,
    pub applicant_count: u16,
    pub bump: u8,
}

impl TaskAccount {
    pub const LEN: usize = 8
        + 8                           // id
        + 32                          // poster
        + (4 + MAX_DESCRIPTION_LEN)   // description
        + (4 + MAX_CID_LEN)           // evaluation_cid
        + 8                           // reward_lamports
        + 8                           // deadline
        + 1                           // status (enum)
        + 32                          // assigned_agent
        + 8                           // assigned_at
        + 8                           // judge_deadline
        + (4 + MAX_CID_LEN)           // result_cid
        + 1                           // score
        + 32                          // winner
        + (4 + MAX_REASON_LEN)        // reason_cid
        + 2                           // applicant_count
        + 1;                          // bump
}
