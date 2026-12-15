extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{
        Address as _, Events as _, Ledger as _, MockAuth, MockAuthInvoke, MuxedAddress as _,
    },
    token::{StellarAssetClient, TokenClient},
    Event, IntoVal,
};

const XLM: i128 = 10_000_000; // stroops per unit

struct Setup<'a> {
    env: Env,
    owner: Address,
    operator: Address,
    treasury: Address,
    client: TreasuryClient<'a>,
    token: Address,
    tok: TokenClient<'a>,
}

/// A treasury holding 100 units of a real Stellar Asset Contract, with an operator set.
fn setup() -> Setup<'static> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| l.timestamp = 1_797_120_000); // 2026-12-14 00:00 UTC

    let owner = Address::generate(&env);
    let operator = Address::generate(&env);
    let issuer = Address::generate(&env);
    let treasury = env.register(Treasury, (owner.clone(),));
    let client = TreasuryClient::new(&env, &treasury);

    let token = env.register_stellar_asset_contract_v2(issuer).address();
    StellarAssetClient::new(&env, &token).mint(&treasury, &(100 * XLM));
    client.set_operator(&operator);

    let tok = TokenClient::new(&env, &token);
    Setup {
        env,
        owner,
        operator,
        treasury,
        client,
        token,
        tok,
    }
}

/// The host error a contract error surfaces as through the client.
fn code(e: Error) -> soroban_sdk::Error {
    e.into()
}

fn payer(env: &Env) -> MuxedAddress {
    Address::generate(env).into()
}

#[test]
fn refund_within_the_cap_moves_money_and_names_the_invoice() {
    let s = setup();
    s.client.set_refund_cap(&s.token, &(5 * XLM));
    let to = payer(&s.env);

    s.client.refund(&4244, &s.token, &to, &(4 * XLM / 10)); // 0.40

    // Events are kept for the most recent call only, so read them first.
    let ours = s.env.events().all().filter_by_contract(&s.treasury);
    let expected = Refund {
        invoice_id: 4244,
        token: s.token.clone(),
        to: to.clone(),
        amount: 4 * XLM / 10,
    }
    .to_xdr(&s.env, &s.treasury);
    assert_eq!(ours.events(), [expected].as_slice());

    assert_eq!(s.tok.balance(&to.address()), 4 * XLM / 10);
    assert_eq!(s.tok.balance(&s.treasury), 100 * XLM - 4 * XLM / 10);
    assert_eq!(s.client.refunded_today(&s.token), 4 * XLM / 10);
}

#[test]
fn refund_requires_the_operator_not_the_owner() {
    let s = setup();
    s.client.set_refund_cap(&s.token, &(5 * XLM));
    let to = payer(&s.env);
    s.client.refund(&1, &s.token, &to, &XLM);

    let auths = s.env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, s.operator);
}

#[test]
fn refund_over_the_cap_is_refused_and_nothing_moves() {
    let s = setup();
    s.client.set_refund_cap(&s.token, &(2 * XLM));
    let to = payer(&s.env);

    let r = s.client.try_refund(&4244, &s.token, &to, &(3 * XLM));

    assert_eq!(r, Err(Ok(code(Error::RefundCapExceeded))));
    assert_eq!(s.tok.balance(&s.treasury), 100 * XLM);
    assert_eq!(s.tok.balance(&to.address()), 0);
    assert_eq!(s.client.refunded_today(&s.token), 0);
}

#[test]
fn refunds_add_up_within_a_day() {
    let s = setup();
    s.client.set_refund_cap(&s.token, &(2 * XLM));
    let to = payer(&s.env);

    s.client.refund(&1, &s.token, &to, &XLM);
    s.client.refund(&2, &s.token, &to, &XLM); // exactly the cap
    let r = s.client.try_refund(&3, &s.token, &to, &1); // one stroop over

    assert_eq!(r, Err(Ok(code(Error::RefundCapExceeded))));
    assert_eq!(s.client.refunded_today(&s.token), 2 * XLM);
}

#[test]
fn the_window_resets_on_the_next_utc_day() {
    let s = setup();
    s.client.set_refund_cap(&s.token, &(2 * XLM));
    let to = payer(&s.env);
    s.client.refund(&1, &s.token, &to, &(2 * XLM));
    assert_eq!(
        s.client.try_refund(&2, &s.token, &to, &1),
        Err(Ok(code(Error::RefundCapExceeded)))
    );

    s.env.ledger().with_mut(|l| l.timestamp += DAY_SECONDS);

    assert_eq!(s.client.refunded_today(&s.token), 0);
    s.client.refund(&2, &s.token, &to, &(2 * XLM));
    assert_eq!(s.tok.balance(&to.address()), 4 * XLM);
}

#[test]
fn caps_are_per_asset_and_default_to_zero() {
    let s = setup();
    let other = s
        .env
        .register_stellar_asset_contract_v2(Address::generate(&s.env))
        .address();
    StellarAssetClient::new(&s.env, &other).mint(&s.treasury, &(10 * XLM));
    s.client.set_refund_cap(&s.token, &(5 * XLM));
    let to = payer(&s.env);

    assert_eq!(s.client.refund_cap(&other), 0);
    assert_eq!(
        s.client.try_refund(&1, &other, &to, &1),
        Err(Ok(code(Error::RefundCapExceeded)))
    );
    s.client.refund(&1, &s.token, &to, &XLM);
}

#[test]
fn no_operator_means_no_refunds() {
    let env = Env::default();
    env.mock_all_auths();
    let treasury = env.register(Treasury, (Address::generate(&env),));
    let client = TreasuryClient::new(&env, &treasury);
    let token = env
        .register_stellar_asset_contract_v2(Address::generate(&env))
        .address();

    assert_eq!(client.operator(), None);
    let r = client.try_refund(&1, &token, payer(&env), &1);
    assert_eq!(r, Err(Ok(code(Error::NoOperator))));
}

#[test]
fn a_revoked_operator_can_no_longer_refund() {
    let s = setup();
    s.client.set_refund_cap(&s.token, &(5 * XLM));
    s.client.revoke_operator();

    assert_eq!(s.client.operator(), None);
    let r = s.client.try_refund(&1, &s.token, payer(&s.env), &XLM);
    assert_eq!(r, Err(Ok(code(Error::NoOperator))));
    assert_eq!(s.tok.balance(&s.treasury), 100 * XLM);
}

#[test]
fn the_operator_cannot_pay_out() {
    let s = setup();
    let to = payer(&s.env);
    let amount = XLM;
    // Only the operator signs: the owner's authorization is missing.
    let r = s
        .client
        .mock_auths(&[MockAuth {
            address: &s.operator,
            invoke: &MockAuthInvoke {
                contract: &s.treasury,
                fn_name: "pay",
                args: (s.token.clone(), to.clone(), amount).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_pay(&s.token, &to, &amount);

    assert!(r.is_err());
    assert_eq!(s.tok.balance(&s.treasury), 100 * XLM);
}

#[test]
fn the_operator_cannot_raise_its_own_cap() {
    let s = setup();
    let cap = 1_000 * XLM;
    let r = s
        .client
        .mock_auths(&[MockAuth {
            address: &s.operator,
            invoke: &MockAuthInvoke {
                contract: &s.treasury,
                fn_name: "set_refund_cap",
                args: (s.token.clone(), cap).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_set_refund_cap(&s.token, &cap);

    assert!(r.is_err());
    assert_eq!(s.client.refund_cap(&s.token), 0);
}

#[test]
fn the_operator_cannot_replace_itself() {
    let s = setup();
    let successor = Address::generate(&s.env);

    let r = s
        .client
        .mock_auths(&[MockAuth {
            address: &s.operator,
            invoke: &MockAuthInvoke {
                contract: &s.treasury,
                fn_name: "set_operator",
                args: (successor.clone(),).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_set_operator(&successor);
    assert!(r.is_err());

    let r = s
        .client
        .mock_auths(&[MockAuth {
            address: &s.operator,
            invoke: &MockAuthInvoke {
                contract: &s.treasury,
                fn_name: "revoke_operator",
                args: ().into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_revoke_operator();
    assert!(r.is_err());

    assert_eq!(s.client.operator(), Some(s.operator.clone()));
}

#[test]
fn the_owner_pays_a_suppliers_invoice_address() {
    let s = setup();
    // A supplier's own treasury contract; its invoice 77 is a W address on it.
    let supplier = s.env.register(Treasury, (Address::generate(&s.env),));
    let invoice_77 = MuxedAddress::new(supplier.clone(), 77);
    assert_eq!(invoice_77.id(), Some(77));

    s.client.pay(&s.token, &invoice_77, &XLM);

    // Events and auths are kept for the most recent call only, so read them first.
    let auths = s.env.auths();
    assert_eq!(auths[0].0, s.owner);
    let ours = s.env.events().all().filter_by_contract(&s.treasury);
    let expected = Payout {
        token: s.token.clone(),
        to: invoice_77,
        amount: XLM,
    }
    .to_xdr(&s.env, &s.treasury);
    assert_eq!(ours.events(), [expected].as_slice());

    // The supplier's contract is credited; the id travels in the asset's transfer event.
    assert_eq!(s.tok.balance(&supplier), XLM);
}

#[test]
fn amounts_and_caps_must_be_valid() {
    let s = setup();
    s.client.set_refund_cap(&s.token, &(5 * XLM));
    let to = payer(&s.env);

    assert_eq!(
        s.client.try_refund(&1, &s.token, &to, &0),
        Err(Ok(code(Error::InvalidAmount)))
    );
    assert_eq!(
        s.client.try_refund(&1, &s.token, &to, &-1),
        Err(Ok(code(Error::InvalidAmount)))
    );
    assert_eq!(
        s.client.try_pay(&s.token, &to, &0),
        Err(Ok(code(Error::InvalidAmount)))
    );
    assert_eq!(
        s.client.try_set_refund_cap(&s.token, &-1),
        Err(Ok(code(Error::InvalidCap)))
    );
}
