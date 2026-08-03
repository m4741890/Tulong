#![cfg(test)]

use crate::{Error, GrantPool, GrantPoolClient};
use soroban_sdk::{
    testutils::{Address as _, BytesN as _},
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env,
};

struct Harness {
    env: Env,
    admin: Address,
    funder: Address,
    recipient: Address,
    token: Address,
    pool: GrantPoolClient<'static>,
}

fn setup() -> Harness {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let funder = Address::generate(&env);
    let recipient = Address::generate(&env);

    // Register a SAC token (stands in for native XLM) and fund the funder.
    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let token = sac.address();
    StellarAssetClient::new(&env, &token).mint(&funder, &1_000_000_000);

    let contract_id = env.register(GrantPool, ());
    let pool = GrantPoolClient::new(&env, &contract_id);
    pool.initialize(&admin, &token);

    Harness { env, admin, funder, recipient, token, pool }
}

fn grant_ref(env: &Env) -> BytesN<32> {
    BytesN::random(env)
}

#[test]
fn test_initialize_sets_admin_and_token() {
    let h = setup();
    assert_eq!(h.pool.get_admin(), h.admin);
    assert_eq!(h.pool.get_token(), h.token);
    assert_eq!(h.pool.pool_balance(), 0);
    assert_eq!(h.pool.total_disbursed(), 0);
    assert_eq!(h.pool.total_disbursements(), 0);
    assert_eq!(h.pool.is_paused(), false);
}

#[test]
fn test_initialize_twice_fails() {
    let h = setup();
    let res = h.pool.try_initialize(&h.admin, &h.token);
    assert_eq!(res, Err(Ok(Error::AlreadyInitialized)));
}

#[test]
fn test_fund_increases_pool() {
    let h = setup();
    let token = TokenClient::new(&h.env, &h.token);

    let pool_after = h.pool.fund(&h.funder, &500_000);

    assert_eq!(pool_after, 500_000);
    assert_eq!(h.pool.pool_balance(), 500_000);
    // Funds left the funder and now sit in the contract's custody.
    assert_eq!(token.balance(&h.funder), 1_000_000_000 - 500_000);
    assert_eq!(token.balance(&h.pool.address), 500_000);
}

#[test]
fn test_fund_zero_or_negative_fails() {
    let h = setup();
    assert_eq!(h.pool.try_fund(&h.funder, &0), Err(Ok(Error::InvalidAmount)));
    assert_eq!(h.pool.try_fund(&h.funder, &-10), Err(Ok(Error::InvalidAmount)));
}

#[test]
fn test_disburse_pays_recipient_from_pool() {
    let h = setup();
    let token = TokenClient::new(&h.env, &h.token);
    let r = grant_ref(&h.env);

    h.pool.fund(&h.funder, &1_000_000);
    let paid = h.pool.disburse(&r, &h.admin, &h.recipient, &250_000);

    assert_eq!(paid, 250_000);
    assert_eq!(token.balance(&h.recipient), 250_000);
    assert_eq!(token.balance(&h.pool.address), 750_000);
    assert_eq!(h.pool.pool_balance(), 750_000);
    assert_eq!(h.pool.total_disbursed(), 250_000);
    assert_eq!(h.pool.total_disbursements(), 1);
    assert_eq!(h.pool.is_disbursed(&r), true);

    let receipt = h.pool.get_disbursement(&r);
    assert_eq!(receipt.recipient, h.recipient);
    assert_eq!(receipt.amount, 250_000);
}

#[test]
fn test_disburse_insufficient_pool_fails() {
    let h = setup();
    let r = grant_ref(&h.env);
    h.pool.fund(&h.funder, &100_000);
    let res = h.pool.try_disburse(&r, &h.admin, &h.recipient, &200_000);
    assert_eq!(res, Err(Ok(Error::InsufficientPool)));
}

#[test]
fn test_disburse_zero_amount_fails() {
    let h = setup();
    let r = grant_ref(&h.env);
    h.pool.fund(&h.funder, &100_000);
    let res = h.pool.try_disburse(&r, &h.admin, &h.recipient, &0);
    assert_eq!(res, Err(Ok(Error::InvalidAmount)));
}

#[test]
fn test_double_disburse_same_grant_fails() {
    let h = setup();
    let r = grant_ref(&h.env);
    h.pool.fund(&h.funder, &1_000_000);
    h.pool.disburse(&r, &h.admin, &h.recipient, &10_000);
    // Same grant_ref can never be paid twice.
    let res = h.pool.try_disburse(&r, &h.admin, &h.recipient, &10_000);
    assert_eq!(res, Err(Ok(Error::AlreadyDisbursed)));
}

#[test]
fn test_stranger_cannot_disburse() {
    let h = setup();
    let r = grant_ref(&h.env);
    let stranger = Address::generate(&h.env);
    h.pool.fund(&h.funder, &1_000_000);
    // Auth is mocked, but a non-admin caller is rejected by the contract guard.
    let res = h.pool.try_disburse(&r, &stranger, &h.recipient, &10_000);
    assert_eq!(res, Err(Ok(Error::NotAuthorized)));
}

#[test]
fn test_get_unknown_disbursement_fails() {
    let h = setup();
    let r = grant_ref(&h.env);
    assert_eq!(h.pool.is_disbursed(&r), false);
    let res = h.pool.try_get_disbursement(&r);
    assert_eq!(res, Err(Ok(Error::DisbursementNotFound)));
}

#[test]
fn test_paused_blocks_fund_and_disburse() {
    let h = setup();
    let r = grant_ref(&h.env);
    h.pool.fund(&h.funder, &1_000_000);

    h.pool.pause();
    assert_eq!(h.pool.is_paused(), true);
    assert_eq!(h.pool.try_fund(&h.funder, &1_000), Err(Ok(Error::Paused)));
    assert_eq!(
        h.pool.try_disburse(&r, &h.admin, &h.recipient, &1_000),
        Err(Ok(Error::Paused))
    );

    h.pool.unpause();
    // Unpaused — disburse now succeeds.
    h.pool.disburse(&r, &h.admin, &h.recipient, &1_000);
    assert_eq!(h.pool.is_disbursed(&r), true);
}
