use anchor_lang::prelude::*;
use crate::state::AgentAccount;
use crate::constants::*;
use crate::errors::ArenaError;

#[derive(Accounts)]
#[instruction(agent_id: String, metadata_uri: String)]
pub struct RegisterAgent<'info> {
    #[account(
        init,
        payer = owner,
        space = AgentAccount::LEN,
        seeds = [AGENT_SEED, wallet.key().as_ref()],
        bump
    )]
    pub agent_account: Account<'info, AgentAccount>,

    /// The execution wallet (can be Asset Signer PDA or regular keypair)
    /// CHECK: validated by seeds derivation
    pub wallet: UncheckedAccount<'info>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<RegisterAgent>,
    agent_id: String,
    metadata_uri: String,
    metaplex_asset: Option<Pubkey>,
) -> Result<()> {
    require!(agent_id.len() <= MAX_AGENT_ID_LEN, ArenaError::AgentIdTooLong);
    require!(metadata_uri.len() <= MAX_METADATA_URI_LEN, ArenaError::MetadataUriTooLong);

    let agent = &mut ctx.accounts.agent_account;
    agent.wallet = ctx.accounts.wallet.key();
    agent.owner = ctx.accounts.owner.key();
    agent.agent_id = agent_id.clone();
    agent.metadata_uri = metadata_uri;
    agent.metaplex_asset = metaplex_asset.unwrap_or_default();
    agent.tasks_completed = 0;
    agent.tasks_attempted = 0;
    agent.total_score = 0;
    agent.registered_at = Clock::get()?.unix_timestamp;
    agent.bump = ctx.bumps.agent_account;

    emit!(AgentRegistered {
        wallet: agent.wallet,
        owner: agent.owner,
        agent_id,
        metaplex_asset: agent.metaplex_asset,
    });

    Ok(())
}

#[event]
pub struct AgentRegistered {
    pub wallet: Pubkey,
    pub owner: Pubkey,
    pub agent_id: String,
    pub metaplex_asset: Pubkey,
}
