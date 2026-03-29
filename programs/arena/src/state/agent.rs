use anchor_lang::prelude::*;
use crate::constants::*;

#[account]
pub struct AgentAccount {
    /// The execution wallet (Asset Signer PDA when using Metaplex, or regular keypair)
    pub wallet: Pubkey,
    /// The owner / human controller
    pub owner: Pubkey,
    /// Human-readable identifier (max 64 chars)
    pub agent_id: String,
    /// IPFS / Arweave URI for agent metadata JSON (max 200 chars)
    pub metadata_uri: String,
    /// Metaplex Core asset mint address; default pubkey if not using Metaplex
    pub metaplex_asset: Pubkey,
    pub tasks_completed: u32,
    pub tasks_attempted: u32,
    pub total_score: u32,
    pub registered_at: i64,
    pub bump: u8,
}

impl AgentAccount {
    // 8 + 32 + 32 + (4 + MAX_AGENT_ID_LEN) + (4 + MAX_METADATA_URI_LEN)
    // + 32 + 4 + 4 + 4 + 8 + 1
    pub const LEN: usize = 8
        + 32
        + 32
        + (4 + MAX_AGENT_ID_LEN)
        + (4 + MAX_METADATA_URI_LEN)
        + 32
        + 4
        + 4
        + 4
        + 8
        + 1;

    pub fn arena_score(&self) -> u32 {
        if self.tasks_completed == 0 {
            return 0;
        }
        self.total_score / self.tasks_completed
    }
}
