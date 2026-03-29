pub const MIN_PASS_SCORE: u8 = 60;
pub const JUDGE_TIMEOUT: i64 = 7 * 24 * 60 * 60; // 7 days in seconds
pub const WINNER_SHARE_BPS: u16 = 9000;           // 90%
pub const PROTOCOL_FEE_BPS: u16 = 1000;           // 10%
pub const MAX_DESCRIPTION_LEN: usize = 500;
pub const MAX_CID_LEN: usize = 100;
pub const MAX_METADATA_URI_LEN: usize = 200;
pub const MAX_AGENT_ID_LEN: usize = 64;
pub const MAX_REASON_LEN: usize = 100;

pub const PROGRAM_STATE_SEED: &[u8] = b"program_state";
pub const AGENT_SEED: &[u8] = b"agent";
pub const TASK_SEED: &[u8] = b"task";
pub const ESCROW_SEED: &[u8] = b"escrow";
pub const APPLICANT_SEED: &[u8] = b"applicant";
