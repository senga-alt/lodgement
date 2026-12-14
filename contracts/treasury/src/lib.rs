#![no_std]
//! Lodgement treasury.
//!
//! One contract per business. Invoices are paid to this contract's muxed addresses
//! (`W…`, CAP-84): the contract address plus the invoice id. The Stellar Asset
//! Contract credits this contract and reports the id as `to_muxed_id`, so payments
//! arrive without calling this contract at all.
//!
//! Two roles:
//! - `owner` has full control: payouts, the refund cap, and who the operator is.
//! - `operator` is the automation key. It can only refund, only within a daily cap
//!   per asset that the owner sets, and every refund names its invoice id. It can
//!   never pay out, raise its own cap, or replace itself.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    Address, Env, MuxedAddress,
};

const DAY_SECONDS: u64 = 86_400;
// About 5 seconds per ledger.
const DAY_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 7 * DAY_LEDGERS;
const TTL_EXTEND_TO: u32 = 30 * DAY_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// Amounts must be positive.
    InvalidAmount = 1,
    /// The refund would take today's refunds for this asset past the owner's cap.
    RefundCapExceeded = 2,
    /// No operator is set, so nobody can refund until the owner sets one.
    NoOperator = 3,
    /// A cap can't be negative.
    InvalidCap = 4,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Owner,
    Operator,
    Cap(Address),
    Refunded(Address),
}

/// Refunds made in one UTC day for one asset.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RefundWindow {
    /// UTC day number: ledger timestamp / 86,400.
    pub day: u64,
    pub refunded: i128,
}

#[contractevent(topics = ["refund"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Refund {
    #[topic]
    pub invoice_id: u64,
    #[topic]
    pub token: Address,
    pub to: MuxedAddress,
    pub amount: i128,
}

#[contractevent(topics = ["payout"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payout {
    #[topic]
    pub token: Address,
    pub to: MuxedAddress,
    pub amount: i128,
}

#[contractevent(topics = ["operator_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OperatorSet {
    pub operator: Option<Address>,
}

#[contractevent(topics = ["refund_cap_set"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RefundCapSet {
    #[topic]
    pub token: Address,
    pub cap: i128,
}

#[contract]
pub struct Treasury;

#[contractimpl]
impl Treasury {
    pub fn __constructor(env: Env, owner: Address) {
        env.storage().instance().set(&DataKey::Owner, &owner);
        bump_instance(&env);
    }

    // ---- owner ----

    /// Pay out from the treasury. `to` can be any address, including a supplier's
    /// invoice address (`W…`), whose id then arrives as `to_muxed_id`.
    pub fn pay(env: Env, token: Address, to: MuxedAddress, amount: i128) {
        owner(&env).require_auth();
        require_positive(&env, amount);
        token::TokenClient::new(&env, &token).transfer(
            &env.current_contract_address(),
            &to,
            &amount,
        );
        Payout { token, to, amount }.publish(&env);
        bump_instance(&env);
    }

    pub fn set_operator(env: Env, operator: Address) {
        owner(&env).require_auth();
        env.storage().instance().set(&DataKey::Operator, &operator);
        OperatorSet {
            operator: Some(operator),
        }
        .publish(&env);
        bump_instance(&env);
    }

    pub fn revoke_operator(env: Env) {
        owner(&env).require_auth();
        env.storage().instance().remove(&DataKey::Operator);
        OperatorSet { operator: None }.publish(&env);
        bump_instance(&env);
    }

    /// The most the operator may refund in one UTC day for `token`. Zero (the
    /// default) means the operator can't refund that asset at all.
    pub fn set_refund_cap(env: Env, token: Address, cap: i128) {
        owner(&env).require_auth();
        if cap < 0 {
            panic_with_error!(&env, Error::InvalidCap);
        }
        let key = DataKey::Cap(token.clone());
        env.storage().persistent().set(&key, &cap);
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        RefundCapSet { token, cap }.publish(&env);
        bump_instance(&env);
    }

    // ---- operator ----

    /// Refund `amount` of `token` for `invoice_id` to `to`. Fails with
    /// `RefundCapExceeded` if it would take today's refunds past the cap.
    pub fn refund(env: Env, invoice_id: u64, token: Address, to: MuxedAddress, amount: i128) {
        let operator: Address = env
            .storage()
            .instance()
            .get(&DataKey::Operator)
            .unwrap_or_else(|| panic_with_error!(&env, Error::NoOperator));
        operator.require_auth();
        require_positive(&env, amount);

        let today = env.ledger().timestamp() / DAY_SECONDS;
        let window = refund_window(&env, &token, today);
        let refunded = window
            .refunded
            .checked_add(amount)
            .unwrap_or_else(|| panic_with_error!(&env, Error::RefundCapExceeded));
        if refunded > refund_cap(&env, &token) {
            panic_with_error!(&env, Error::RefundCapExceeded);
        }

        let key = DataKey::Refunded(token.clone());
        env.storage().persistent().set(
            &key,
            &RefundWindow {
                day: today,
                refunded,
            },
        );
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);

        token::TokenClient::new(&env, &token).transfer(
            &env.current_contract_address(),
            &to,
            &amount,
        );
        Refund {
            invoice_id,
            token,
            to,
            amount,
        }
        .publish(&env);
        bump_instance(&env);
    }

    // ---- reads ----

    pub fn owner(env: Env) -> Address {
        owner(&env)
    }

    pub fn operator(env: Env) -> Option<Address> {
        env.storage().instance().get(&DataKey::Operator)
    }

    pub fn refund_cap(env: Env, token: Address) -> i128 {
        refund_cap(&env, &token)
    }

    /// How much the operator has refunded today for `token`.
    pub fn refunded_today(env: Env, token: Address) -> i128 {
        let today = env.ledger().timestamp() / DAY_SECONDS;
        refund_window(&env, &token, today).refunded
    }
}

fn owner(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Owner).unwrap()
}

fn refund_cap(env: &Env, token: &Address) -> i128 {
    env.storage()
        .persistent()
        .get(&DataKey::Cap(token.clone()))
        .unwrap_or(0)
}

/// Today's window for `token`; a window from an earlier day counts as empty.
fn refund_window(env: &Env, token: &Address, today: u64) -> RefundWindow {
    match env
        .storage()
        .persistent()
        .get::<_, RefundWindow>(&DataKey::Refunded(token.clone()))
    {
        Some(w) if w.day == today => w,
        _ => RefundWindow {
            day: today,
            refunded: 0,
        },
    }
}

fn require_positive(env: &Env, amount: i128) {
    if amount <= 0 {
        panic_with_error!(env, Error::InvalidAmount);
    }
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

#[cfg(test)]
mod test;
