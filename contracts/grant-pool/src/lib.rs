#![no_std]
//! # Tulong Grant Pool
//!
//! A Soroban smart contract that turns a relief program's micro-grant book into
//! an on-chain, publicly verifiable ledger.
//!
//! The lifecycle mirrors how Tulong runs a relief fund:
//!
//! 1. **fund** — anyone (typically the program admin) deposits the grant pool.
//!    The money leaves the funder's wallet and is held in the *contract's own
//!    custody*, raising the pool balance.
//! 2. **disburse** — the admin releases a grant from the pool straight to a
//!    recipient. The transfer is on-chain and the contract writes a permanent
//!    `Disbursement` receipt keyed by the grant id, so the same grant can never
//!    be paid twice and any auditor can read who got what, when.
//!
//! ## Design notes
//! - **Token custody via the Stellar Asset Contract (SAC).** The pool is funded
//!   in native XLM (no trustline needed); any SAC asset would work the same way.
//! - **Disbursement-keyed.** Each receipt is keyed by a 32-byte `grant_ref`
//!   (sha256 of Tulong's grant id) so the app addresses receipts directly and
//!   double-spend protection is intrinsic.
//! - **Authorization.** `fund` requires the funder's signature (which also
//!   authorizes the inner SAC transfer). `disburse` is gated to the admin so the
//!   pool can only ever be released by the program operator — never re-routed.
//! - **Pausable + upgradeable.** Operational safety for a mainnet (L6) deploy.
//! - **Storage TTL management.** Instance and receipt entries are bumped so a
//!   pending pool or an audited receipt never expires out from under the program.

mod error;
mod storage;
mod types;

#[cfg(test)]
mod test;

pub use error::Error;
use storage::{
    DataKey, GRANT_BUMP_AMOUNT, GRANT_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT,
    INSTANCE_LIFETIME_THRESHOLD,
};
pub use types::Disbursement;

use soroban_sdk::{contract, contractimpl, symbol_short, token, Address, BytesN, Env};

#[contract]
pub struct GrantPool;

#[contractimpl]
impl GrantPool {
    /// One-time setup. Records the admin and the pool's SAC token, then unpauses.
    pub fn initialize(env: Env, admin: Address, token: Address) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::AlreadyInitialized);
        }
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::Paused, &false);
        env.storage().instance().set(&DataKey::Pool, &0i128);
        env.storage().instance().set(&DataKey::Count, &0u64);
        env.storage().instance().set(&DataKey::TotalOut, &0i128);
        bump_instance(&env);
        env.events().publish((symbol_short!("init"),), admin);
        Ok(())
    }

    /// Deposit `amount` of the pool token into the contract's custody.
    ///
    /// Auth: requires the funder's signature; the same authorization covers the
    /// inner SAC `transfer(funder -> contract)`. Anyone may top up the pool.
    pub fn fund(env: Env, funder: Address, amount: i128) -> Result<i128, Error> {
        funder.require_auth();
        require_not_paused(&env)?;
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }

        let token = token_address(&env)?;
        token::Client::new(&env, &token).transfer(
            &funder,
            &env.current_contract_address(),
            &amount,
        );

        let pool = pool_balance_raw(&env) + amount;
        env.storage().instance().set(&DataKey::Pool, &pool);
        bump_instance(&env);

        env.events()
            .publish((symbol_short!("fund"),), (funder, amount, pool));
        Ok(pool)
    }

    /// Release a grant from the pool to `recipient` and write a permanent
    /// on-chain receipt under `grant_ref`.
    ///
    /// Auth: the contract admin only. A grant can be disbursed exactly once.
    pub fn disburse(
        env: Env,
        grant_ref: BytesN<32>,
        admin: Address,
        recipient: Address,
        amount: i128,
    ) -> Result<i128, Error> {
        admin.require_auth();
        require_not_paused(&env)?;
        if admin != stored_admin(&env)? {
            return Err(Error::NotAuthorized);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if env
            .storage()
            .persistent()
            .has(&DataKey::Grant(grant_ref.clone()))
        {
            return Err(Error::AlreadyDisbursed);
        }
        let pool = pool_balance_raw(&env);
        if amount > pool {
            return Err(Error::InsufficientPool);
        }

        let token = token_address(&env)?;
        token::Client::new(&env, &token).transfer(
            &env.current_contract_address(),
            &recipient,
            &amount,
        );

        let receipt = Disbursement {
            recipient: recipient.clone(),
            amount,
            ledger: env.ledger().sequence(),
        };
        save_receipt(&env, &grant_ref, &receipt);

        env.storage().instance().set(&DataKey::Pool, &(pool - amount));
        let count: u64 = env.storage().instance().get(&DataKey::Count).unwrap_or(0);
        env.storage().instance().set(&DataKey::Count, &(count + 1));
        let total: i128 = env.storage().instance().get(&DataKey::TotalOut).unwrap_or(0);
        env.storage().instance().set(&DataKey::TotalOut, &(total + amount));
        bump_instance(&env);

        env.events()
            .publish((symbol_short!("disburse"), grant_ref), (recipient, amount));
        Ok(amount)
    }

    // --- Views -------------------------------------------------------------

    pub fn get_disbursement(env: Env, grant_ref: BytesN<32>) -> Result<Disbursement, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Grant(grant_ref))
            .ok_or(Error::DisbursementNotFound)
    }

    pub fn is_disbursed(env: Env, grant_ref: BytesN<32>) -> bool {
        env.storage().persistent().has(&DataKey::Grant(grant_ref))
    }

    pub fn pool_balance(env: Env) -> i128 {
        env.storage().instance().get(&DataKey::Pool).unwrap_or(0)
    }

    pub fn total_disbursed(env: Env) -> i128 {
        env.storage().instance().get(&DataKey::TotalOut).unwrap_or(0)
    }

    pub fn total_disbursements(env: Env) -> u64 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    pub fn is_paused(env: Env) -> bool {
        env.storage().instance().get(&DataKey::Paused).unwrap_or(false)
    }

    pub fn get_admin(env: Env) -> Result<Address, Error> {
        stored_admin(&env)
    }

    pub fn get_token(env: Env) -> Result<Address, Error> {
        token_address(&env)
    }

    // --- Admin -------------------------------------------------------------

    pub fn pause(env: Env) -> Result<(), Error> {
        stored_admin(&env)?.require_auth();
        env.storage().instance().set(&DataKey::Paused, &true);
        bump_instance(&env);
        env.events().publish((symbol_short!("pause"),), true);
        Ok(())
    }

    pub fn unpause(env: Env) -> Result<(), Error> {
        stored_admin(&env)?.require_auth();
        env.storage().instance().set(&DataKey::Paused, &false);
        bump_instance(&env);
        env.events().publish((symbol_short!("pause"),), false);
        Ok(())
    }

    pub fn set_admin(env: Env, new_admin: Address) -> Result<(), Error> {
        stored_admin(&env)?.require_auth();
        env.storage().instance().set(&DataKey::Admin, &new_admin);
        bump_instance(&env);
        Ok(())
    }

    /// Replace the contract's own code (admin-gated). Lets Tulong ship fixes
    /// without migrating receipt state — important for a mainnet (L6) deploy.
    pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) -> Result<(), Error> {
        stored_admin(&env)?.require_auth();
        env.deployer().update_current_contract_wasm(new_wasm_hash);
        Ok(())
    }
}

// --- Internal helpers ------------------------------------------------------

fn stored_admin(env: &Env) -> Result<Address, Error> {
    env.storage()
        .instance()
        .get(&DataKey::Admin)
        .ok_or(Error::NotInitialized)
}

fn token_address(env: &Env) -> Result<Address, Error> {
    env.storage()
        .instance()
        .get(&DataKey::Token)
        .ok_or(Error::NotInitialized)
}

fn pool_balance_raw(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::Pool).unwrap_or(0)
}

fn require_not_paused(env: &Env) -> Result<(), Error> {
    let paused: bool = env
        .storage()
        .instance()
        .get(&DataKey::Paused)
        .ok_or(Error::NotInitialized)?;
    if paused {
        return Err(Error::Paused);
    }
    Ok(())
}

fn save_receipt(env: &Env, grant_ref: &BytesN<32>, receipt: &Disbursement) {
    let key = DataKey::Grant(grant_ref.clone());
    env.storage().persistent().set(&key, receipt);
    env.storage()
        .persistent()
        .extend_ttl(&key, GRANT_LIFETIME_THRESHOLD, GRANT_BUMP_AMOUNT);
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
}
