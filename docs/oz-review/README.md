# OpenZeppelin review package

For the maintainers of
[OpenZeppelin/stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts)
(`packages/accounts`). Prepared 2026-12-08 for Policywright 1.0.0; updated
2026-12-21 for 1.1.0, which moves the policy's error codes. What your
maintainers have written about your own policies, and what we did about it,
is in [`maintainer-notes.md`](maintainer-notes.md).

Built in response to the SCF 'OZ accounts policy builder' RFP (Q2 2026), funded
in round SCF #44 as the awarded submission 'Record-to-Policy MCP + Agent skill.'

Generated contracts are illustrative and unaudited — not for production
deployment until independently reviewed.

## What Policywright does with your library

Policywright records a Soroban transaction that a smart account already made.
It then emits the narrowest `add_context_rule` calls that would permit that
flow again for a second key. Composition comes first:

- **Composed.** Stock `spending_limit` goes on token rules whose observed
  function is `transfer`. It is deployed through a thin wrapper that follows
  `examples/multisig-smart-account/spending-limit-policy`.
- **Generated.** One contract, `FrequencyLimitPolicy`, for the bound the stock
  policies cannot express: call count per time window.
- **Emitted.** A `context-rule.json` per flow, which maps one-to-one onto
  `add_context_rule(context_type, name, valid_until, signers, policies)`
  (`smart_account/mod.rs:239-249` at 0.7.3).

Target: `stellar-accounts` 0.7.3 (commit `252b35fe`), `soroban-sdk` 26.1.0.

## What we ask you to review

| #   | Item                                            | Where                                                                                                                  | Size      |
| --- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | The generated `FrequencyLimitPolicy`            | [`contracts/frequency-limit-policy/src/lib.rs`](../../contracts/frequency-limit-policy/src/lib.rs)                     | 312 lines |
| 2   | How a context rule is composed from a recording | [`docs/context-rule-schema.md`](../context-rule-schema.md), [`docs/compose-vs-generate.md`](../compose-vs-generate.md) | —         |
| 3   | The `spending_limit` wrapper                    | [`contracts/spending-limit-policy/src/lib.rs`](../../contracts/spending-limit-policy/src/lib.rs)                       | 181 lines |

Item 1 matters most. The emitter template
([`src/rust-policy.ts`](../../src/rust-policy.ts)) renders byte-identical
source; `test/rust-policy.test.ts` enforces this.

### FrequencyLimitPolicy at a glance

- `Policy` trait from 0.7.3: `install`, `enforce`, `uninstall`, with
  `AccountParams = FrequencyLimitParams { window_secs: u64, max_calls: u32 }`.
- Storage: `AccountContext(smart_account, context_rule_id)` → params and a
  `Vec<u64>` of ledger timestamps, capped at `MAX_HISTORY_ENTRIES` (1000).
  TTL constants copied from `spending_limit`.
- `enforce`, in order:
  1. `smart_account.require_auth()`;
  2. refuse an empty `authenticated_signers` (#3934);
  3. evict timestamps at or before `now - window_secs`;
  4. panic #3931 at `max_calls`;
  5. record `now`;
  6. emit `FrequencyLimitEnforced`.
- Errors 3930–3934, in the block `Architecture.md` reserves for third-party
  policies (#928). Up to 1.0.0 they were 3230–3234, which from v0.9.0-rc.1
  is `SocialRecoveryError`. Instances deployed before 1.1.0 still return
  3230–3234, and the on-chain results below were recorded with them.
- Wasm `e09619c6…8e8a`, reproducible (two clean builds; CI checks it on
  Linux). Testnet: `CAY2EY4J6ZHWNFL5EBNROKBT4M2AQG2BMVYZBYWCOSYHOE47A2KMDU2Q`.
  The 1.0.0 build `6d5e844e…cfcf` is `CASHG63R…VWLX`.

## What is validated, and how

| Template                                                      | Validated by                                                                                                                                                            | Evidence                                                                            |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| FrequencyLimitPolicy                                          | 28 unit tests against the real trait: install guards, window rollover, eviction, per-account and per-rule isolation, auth on all entry points, events, every error code | `contracts/frequency-limit-policy/tests/frequency_limit.rs`                         |
| FrequencyLimitPolicy inside an account                        | 2 tests through the account's real `__check_auth`: a signed call is admitted, an unsigned call is refused (#3934)                                                       | `contracts/oz-smart-account/tests/policy_only_rule.rs`                              |
| Token rule: FrequencyLimitPolicy + stock `spending_limit`     | On testnet, through an OZ smart account: in scope SUCCESS; over-cap #3221; other contract #3002; non-`transfer` #3223; over-frequency #3231                             | [`examples/live/2026-12-08/prove/`](../../examples/live/2026-12-08/prove/README.md) |
| Three end-to-end flows (SEP-41 subscription, Soroswap, Blend) | On testnet; outcomes and transfer events re-decoded in CI                                                                                                               | [`docs/walkthroughs/`](../walkthroughs/README.md), `test/walkthroughs.test.ts`      |

Each on-chain capture keeps the full `getTransaction` body, so the results can
be checked after RPC retention ends.

## What we found ourselves

1. **The policy admitted unsigned calls. Fixed.** In 0.7.3, a rule with
   policies leaves the signer check to them (`storage.rs:315-325`). Our
   `enforce` ignored `authenticated_signers`. The source comment called this
   deliberate, so that policy-only rules stay usable. On a rule where it was
   the only policy, an empty signer set passed. Fixed by refusing it (#3234
   then, #3934 from 1.1.0), as `spending_limit` does. Your #975 / #998 documents this hazard on
   `Policy::enforce` in `v0.9.0-rc.1`. We built against 0.7.3, which has no
   such warning, and missed it until our own review. On testnet, through a
   rule whose only policy was the first version, a key with no signer role
   withdrew 0.5 XLM of collateral (`07304451…`); the fixed version refuses
   the same call with #3234 (`e6985045…`). We removed the affected rules.
   FACTS §7.12 has the record.
2. **Contract-level matching on lending pools. Open.** A rule synthesized
   from a Blend `claim` also admitted
   `submit(SA, SA, to = delegate, [WithdrawCollateral])`. The pool paid 1 XLM
   of collateral to the delegate (testnet tx `3d4ce336…`). No stock policy
   narrows a `CallContract` rule by function or argument outside
   `spending_limit`'s `transfer` check. See proposal B below.
3. **Token payee. Upstream has the fix.** On a token rule, a merchant key
   paid an address other than the merchant (`946f5c67…`). `recipient_guard`
   (#1008) closes this from 0.9.0. We will compose it when we move to that
   line; 0.8.0 changes the signed digest.
4. **Swap route and minimum output. Open, off-chain only.** These are checked
   in our dry run and not on-chain. Proposal B does not cover them: it
   excludes values inside a `Vec` argument such as the swap `path`, and pins
   only `Address` arguments.

## Questions for reviewers

1. **Window unit.** We measure the window in ledger timestamp seconds;
   `spending_limit` and #858 use ledgers. Is a seconds-based window
   acceptable in a policy, given that close times are set by validators?
2. **History bound.** `MAX_HISTORY_ENTRIES` is 1000. `recipient_guard` caps
   its vector at 20. Each `enforce` reads and writes the whole history. Should
   the bound be much lower, for example 100? Is there a preferred pattern,
   such as a ring buffer or per-bucket counters? (Upstream had already
   decided this for `spending_limit` before we asked, and we had missed it:
   #974 and #1006 moved it to a ring of time buckets.)
3. **Ordering.** A frequency policy placed before `spending_limit` on a rule
   counts a call before the amount is checked. If a later policy fails, the
   transaction reverts, so the count is not kept. Is there a case where a
   failing later policy does not revert our write?
4. **Uninstall.** `uninstall` drops the history, so a reinstall starts a
   fresh window. Is that consistent with what you expect of policies the
   smart account governs?
5. **Error codes.** Should a third-party policy avoid the 32xx range
   entirely? Answered by `Architecture.md` (#928): use 3900–3999. Applied in
   1.1.0.

## Upstream proposals

- **A. Data for #858** (`frequency_limit`). Our implementation is a working
  reference for that proposal: test results, two on-chain enforcement runs,
  and the signer-check lesson, which applies to any method-agnostic policy.
  Text: [`comment-858.md`](comment-858.md).
- **B. A call guard policy** that admits a `CallContract` rule only for
  listed functions, with chosen arguments pinned to the smart account (for
  example `to`). It generalizes `recipient_guard` beyond token transfers. The
  Blend result above is the motivating case. Text:
  [`issue-call-guard.md`](issue-call-guard.md).

## Status

- Review package: this file and the linked sources on `main`.
- Posted 2026-12-08: A as a
  [comment on #858](https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286),
  B as [#1016](https://github.com/OpenZeppelin/stellar-contracts/issues/1016)
  (FACTS §7.7 #2).
- Re-checked 2026-12-25: no maintainer has replied to either post. Two third
  parties have: #1028 cross-references #1016 (2026-12-16), and neweraXX
  posted an implementation of proposal B with testnet transactions on #1016
  (2026-12-23; see
  [`maintainer-notes.md`](maintainer-notes.md#a-third-party-implementation-of-the-guard)).
- Maintainer notes on OpenZeppelin's own policies that bear on Policywright,
  each with what we did: [`maintainer-notes.md`](maintainer-notes.md). One
  led to a change (error codes, 1.1.0). Three describe open issues in the
  generated policy, now in THREAT-MODEL TM-10: the enforced event is not
  proof that the call ran, it embeds the full call context, and the whole
  history is rewritten on every call.
- Correction: an earlier version of this file listed design guidance from
  #1003 (brozorec, 2026-11-30) as "the public review of #1003" and "already
  applied". It was guidance on another contributor's policy, and our code
  matched it before it was written.
