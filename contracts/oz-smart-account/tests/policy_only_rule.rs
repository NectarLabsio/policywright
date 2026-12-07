//! A context rule that has policies matches in `__check_auth` even when none
//! of its signers authenticated (stellar-accounts 0.7.3
//! `get_validated_context_by_id`). These tests run the account's real
//! `__check_auth` against a rule whose only policy is the generated
//! FrequencyLimitPolicy, the shape Policywright emits for protocol contracts.

use frequency_limit_policy::{FrequencyLimitParams, FrequencyLimitPolicy};
use oz_smart_account::{OzSmartAccount, OzSmartAccountClient};
use soroban_sdk::{
    auth::{Context, ContractContext},
    symbol_short,
    testutils::{Address as _, BytesN as _},
    vec, Address, Bytes, BytesN, Env, IntoVal, InvokeError, Map, String, Val,
};
use stellar_accounts::smart_account::{AuthPayload, ContextRuleType, Signer, SmartAccountError};

struct Fixture {
    e: Env,
    account: Address,
    target: Address,
    delegate: Address,
    rule_id: u32,
}

/// An account with a Default rule for the owner, plus one rule on `target`
/// whose signer is `delegate` and whose only policy is FrequencyLimitPolicy.
fn fixture() -> Fixture {
    let e = Env::default();
    e.mock_all_auths();
    let owner = Address::generate(&e);
    let account = e.register(
        OzSmartAccount,
        (
            vec![&e, Signer::Delegated(owner)],
            Map::<Address, Val>::new(&e),
        ),
    );
    let policy = e.register(FrequencyLimitPolicy, ());
    let target = Address::generate(&e);
    let delegate = Address::generate(&e);
    let mut policies = Map::<Address, Val>::new(&e);
    policies.set(
        policy,
        FrequencyLimitParams {
            window_secs: 3600,
            max_calls: 3,
        }
        .into_val(&e),
    );
    let rule = OzSmartAccountClient::new(&e, &account).add_context_rule(
        &ContextRuleType::CallContract(target.clone()),
        &String::from_str(&e, "pw:claim"),
        &None,
        &vec![&e, Signer::Delegated(delegate.clone())],
        &policies,
    );
    Fixture {
        e,
        account,
        target,
        delegate,
        rule_id: rule.id,
    }
}

fn check_auth(
    f: &Fixture,
    signers: Map<Signer, Bytes>,
) -> Result<(), Result<SmartAccountError, InvokeError>> {
    let context = Context::Contract(ContractContext {
        contract: f.target.clone(),
        fn_name: symbol_short!("claim"),
        args: vec![&f.e],
    });
    let payload = AuthPayload {
        signers,
        context_rule_ids: vec![&f.e, f.rule_id],
    };
    f.e.try_invoke_contract_check_auth::<SmartAccountError>(
        &f.account,
        &BytesN::<32>::random(&f.e),
        payload.into_val(&f.e),
        &vec![&f.e, context],
    )
}

#[test]
fn unsigned_call_on_frequency_only_rule_is_refused_by_the_policy() {
    let f = fixture();
    let result = check_auth(&f, Map::new(&f.e));
    // 3234 is FrequencyLimitError::NoSignerAuthenticated; it is not a
    // SmartAccountError, so it surfaces as the raw contract error.
    assert_eq!(result, Err(Err(InvokeError::Contract(3234))));
}

#[test]
fn call_signed_by_the_rule_signer_is_admitted() {
    let f = fixture();
    let mut signers = Map::new(&f.e);
    signers.set(Signer::Delegated(f.delegate.clone()), Bytes::new(&f.e));
    assert_eq!(check_auth(&f, signers), Ok(()));
}
