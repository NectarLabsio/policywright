# Issue for OpenZeppelin/stellar-contracts: a call guard policy

Target: a new issue on <https://github.com/OpenZeppelin/stellar-contracts/issues>,
feature-request template. Not posted. [BLOCKER: posting needs the user's
approval.]

---

**Title:** Feature request: call guard policy, function allowlist and
argument pinning for `CallContract` rules

### Problem

A `CallContract(C)` context rule admits every function of `C`
(`get_validated_context_by_id` compares the contract only). Stock
`spending_limit` narrows a rule to `transfer`. `recipient_guard` (#1008)
narrows a token rule to `transfer(from = account, to ∈ allowlist)`. No stock
policy narrows a rule on a **protocol** contract, such as a router, a lending
pool or a vault.

That matters when the protocol pays out from its own balance. On testnet we
installed a rule for a delegate key on a Blend pool, scoped by intent to
`claim`, with a call-frequency policy. The delegate then called:

```text
submit(from = account, spender = account, to = delegate, [WithdrawCollateral 1 XLM])
```

The account authorized one context, the pool call. The rule matched, and the
pool paid 1 XLM of the account's collateral to the delegate. Transaction
`3d4ce336235a89c4dc0e3932581e80524a1049237ef8b6487024747c5924d2a0` (testnet).
Blend's `submit` asks only `from` and `spender` to authorize, and pays
withdrawals to `to`. The account authorizes no token transfer, so a
`spending_limit` on a token rule never sees the payment. Write-up and
captures:
<https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/blend-yield-claim.md>.

### Proposal

A policy, `call_guard`, installed on a `CallContract(target)` rule:

```rust
pub struct CallGuardAccountParams {
    /// Functions the rule may call on `target`. At most MAX_FUNCTIONS.
    pub functions: Vec<FunctionGuard>,
}
pub struct FunctionGuard {
    pub fn_name: Symbol,
    /// Exact argument count, so positions are unambiguous.
    pub arg_count: u32,
    /// Argument positions that must equal the smart account's address.
    pub pinned_to_account: Vec<u32>,
}
```

`enforce`, first failure wins:

1. `smart_account.require_auth()`;
2. at least one authenticated signer (the #975 rule);
3. installed;
4. the context is `Contract { contract == target }`;
5. `fn_name` is listed, and `args.len() == arg_count`;
6. every pinned position decodes to an `Address` equal to `smart_account`.

For the Blend case: `claim` with `arg_count: 3`, `pinned_to_account: [0, 2]`
(`from`, `to`), and `submit` omitted or pinned at `[0, 1, 2]`. For a Soroswap
router swap: `swap_exact_tokens_for_tokens` with `pinned_to_account: [3]`
(`to`). The router already requires `to` to authorize, so this mostly
documents intent there.

### Scope notes

- **Single purpose.** Function and recipient only. Amount stays with
  `spending_limit` and token-level payees with `recipient_guard`. Rate is
  #858.
- **Not covered:** value inside a `Vec`/struct argument, for example the
  `requests` in Blend's `submit` or a swap `path`. Pinning top-level
  `Address` arguments covers the recipient cases we have seen. A path
  allowlist would be a separate, narrower policy.
- **Composition.** The policy is independent of the others. It is meant to
  sit alongside a frequency or threshold policy on protocol rules, which are
  the rules that today have no function or argument check.

We can contribute an implementation with tests, using `PolicyTestHarness`
(#998) for the unsigned and wrong-recipient cases, if the design is
acceptable.
