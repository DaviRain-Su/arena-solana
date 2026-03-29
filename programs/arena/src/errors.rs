use anchor_lang::prelude::*;

#[error_code]
pub enum ArenaError {
    #[msg("Agent is already registered")]
    AgentAlreadyRegistered,

    #[msg("Agent not found")]
    AgentNotFound,

    #[msg("Task deadline must be in the future")]
    InvalidDeadline,

    #[msg("Task is not open")]
    TaskNotOpen,

    #[msg("Task deadline has passed")]
    TaskDeadlinePassed,

    #[msg("Task is not in progress")]
    TaskNotInProgress,

    #[msg("Task has not been submitted")]
    TaskNotSubmitted,

    #[msg("Only the assigned agent can submit results")]
    UnauthorizedAgent,

    #[msg("Only the poster or judge can assign tasks")]
    UnauthorizedAssigner,

    #[msg("Only the judge can score tasks")]
    UnauthorizedJudge,

    #[msg("Score must be between 0 and 100")]
    InvalidScore,

    #[msg("Judge timeout has not elapsed yet")]
    JudgeTimeoutNotElapsed,

    #[msg("Reward amount must be greater than zero")]
    InvalidReward,

    #[msg("Description too long")]
    DescriptionTooLong,

    #[msg("CID too long")]
    CidTooLong,

    #[msg("Agent ID too long")]
    AgentIdTooLong,

    #[msg("Metadata URI too long")]
    MetadataUriTooLong,

    #[msg("Arithmetic overflow")]
    ArithmeticOverflow,
}
