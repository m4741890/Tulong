use soroban_sdk::{contracttype, Address};

/// A single immutable disbursement record. Once written it is never mutated:
/// the on-chain ledger of who received what, when, keyed by a 32-byte
/// `grant_ref` (sha256 of the app's grant id) so the app can address it
/// directly and so the same grant can never be paid out twice.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Disbursement {
    /// The address the pool paid.
    pub recipient: Address,
    /// Amount paid in the token's minor units (stroops for XLM; 7 decimals).
    pub amount: i128,
    /// Ledger sequence the disbursement landed on (proof-of-time).
    pub ledger: u32,
}
