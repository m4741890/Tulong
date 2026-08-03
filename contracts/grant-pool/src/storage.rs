use soroban_sdk::{contracttype, BytesN};

/// Storage keys. `Disbursement` rows live in *persistent* storage (they are a
/// permanent ledger and must outlive the contract instance), while the admin,
/// token, pool balance, counters and pause flag share the instance TTL.
#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Token,
    Paused,
    /// Running custody balance held by the contract (deposited minus disbursed).
    Pool,
    /// Number of disbursements settled.
    Count,
    /// Lifetime total paid out, in token minor units.
    TotalOut,
    /// grant_ref -> Disbursement
    Grant(BytesN<32>),
}

// Soroban ledgers close ~every 5s -> 17,280 ledgers/day.
pub const DAY_IN_LEDGERS: u32 = 17_280;

// Keep the instance (admin/config/pool) alive ~30 days, re-bumped on every write.
pub const INSTANCE_BUMP_AMOUNT: u32 = 30 * DAY_IN_LEDGERS;
pub const INSTANCE_LIFETIME_THRESHOLD: u32 = INSTANCE_BUMP_AMOUNT - DAY_IN_LEDGERS;

// Disbursement rows are bumped to ~90 days so the public ledger of receipts does
// not expire out from under an auditor checking an old grant.
pub const GRANT_BUMP_AMOUNT: u32 = 90 * DAY_IN_LEDGERS;
pub const GRANT_LIFETIME_THRESHOLD: u32 = GRANT_BUMP_AMOUNT - DAY_IN_LEDGERS;
