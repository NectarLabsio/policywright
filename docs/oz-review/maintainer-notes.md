# OpenZeppelin maintainer notes, and what we did about them

Status on 2026-12-25, Policywright 1.1.0. Companion to the
[review package](README.md).

Generated contracts are illustrative and unaudited — not for production
deployment until independently reviewed.

## Summary

- **No maintainer has replied to us yet.** We posted on 2026-12-08: a
  [comment on #858](https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286)
  and [#1016](https://github.com/OpenZeppelin/stellar-contracts/issues/1016).
  On 2026-12-25 neither had a maintainer reply, reaction, label or assignee.
  Two third parties have joined in:
  [#1028](https://github.com/OpenZeppelin/stellar-contracts/issues/1028)
  (2026-12-16) cross-references #1016, and on 2026-12-23 neweraXX
  [commented on #1016](https://github.com/OpenZeppelin/stellar-contracts/issues/1016#issuecomment-7994653083)
  with an implementation of the proposed guard
  ([below](#a-third-party-implementation-of-the-guard)).
- **The maintainers have written about their own policies, though.** Between
  October and mid-December 2026 they left notes on issues, pull requests and
  in `Architecture.md` that apply to what Policywright generates or
  composes. None of them is a review of Policywright. Each one we found is
  listed below with what we did about it.
- **One change so far.** Policywright 1.1.0 moves the generated
  FrequencyLimitPolicy's error codes to the block OpenZeppelin reserves for
  third-party policies. Three notes describe issues that still apply to the
  generated policy; they are now documented in the threat model (TM-10),
  and the code is unchanged.

| Status                             | Notes                                       |
| ---------------------------------- | ------------------------------------------- |
| Changed in 1.1.0                   | #928 and `Architecture.md` (error codes)    |
| Found in our own review, fixed     | #975 (signer check)                         |
| Already consistent                 | #1003 guidance, #1025, #1008 on `Delegated` |
| Open, documented                   | #1008 event, #852 / #896, #974 / #1006      |
| For proposal B (#1016)             | #1008 on muxed addresses                    |
| Does not apply to what we generate | #1009, #1024, #1005                         |

## How the notes were collected

On 2026-12-17 we searched `OpenZeppelin/stellar-contracts` through the GitHub
API. We searched issues and pull requests updated since 2026-10-01 for the
project name, our account names and the topics Policywright touches: rate
and frequency limits, call guards, allowlists, `recipient_guard`,
`authenticated_signers`, `Policy::enforce`, `spending_limit`, history caps
and buckets. We then read every thread those hits link to, with their
comments, reviews and review comments.

We kept notes written by maintainers (brozorec and ozgunozerk) that bear on
the generated policy, the stock policies we compose, or our proposals.
Reviews from `catalina-oz` are not counted. It is an automated review
service that a repository workflow calls on request. We re-checked the
replies to our posts and every date below on 2026-12-21.

## Changed in Policywright 1.1.0

### Error codes for third-party policies

- **Note.** [#928](https://github.com/OpenZeppelin/stellar-contracts/pull/928)
  (brozorec, merged 2026-10-07) added an error-code table to
  `Architecture.md`: "The library never allocates codes in 3900–3999; that
  block is reserved for smart-account policies built outside this
  repository." It ships from v0.8.0. Later,
  [#993](https://github.com/OpenZeppelin/stellar-contracts/pull/993)
  (brozorec, merged 2026-11-27) gave 3230–3239 to the new `social_recovery`
  policy (`SocialRecoveryError`, in v0.9.0-rc.1). In review of
  [#1008](https://github.com/OpenZeppelin/stellar-contracts/pull/1008#discussion_r4782117509)
  (2026-12-03), brozorec also treats each 10-code block as a fixed budget:
  "It also uses the last free code in 3240-3249".
- **Where we were.** The generated FrequencyLimitPolicy used 3230–3234. Those
  are the numbers of `SocialRecoveryError`'s first five errors at
  v0.9.0-rc.1. Our review package also asked whether a third-party policy
  should avoid the 32xx range (question 5), which `Architecture.md` already
  answered.
- **What we did.** The errors are now 3930–3934, with the same names and
  order. The crate and the emitter template changed together and still
  render byte-identical source. New wasm `e09619c6…8e8a`, built twice from
  clean with the same hash and asserted in CI. Deployed on testnet on
  2026-12-21 as `CAY2EY4J6ZHWNFL5EBNROKBT4M2AQG2BMVYZBYWCOSYHOE47A2KMDU2Q`,
  which is the new default. Instances deployed earlier keep 3230–3234, and
  the results recorded with them are quoted as recorded.
- **Evidence.** [`lib.rs`](../../contracts/frequency-limit-policy/src/lib.rs)
  (`FrequencyLimitError`), [FACTS §7.15](../FACTS.md), the deploy record in
  [`evidence/EVIDENCE.md`](../../evidence/EVIDENCE.md), the CI contracts job.

## Found in our own review, after the note, and fixed

### Policies own the signer check

- **Note.** [#975](https://github.com/OpenZeppelin/stellar-contracts/issues/975)
  (brozorec, 2026-11-13): "A policy that never looks at
  `authenticated_signers` therefore authorizes the context with an empty
  signer set". #998 added this warning to `Policy::enforce` and a test
  harness, both in v0.9.0-rc.1.
- **Where we were.** Our first FrequencyLimitPolicy had exactly this defect.
  We built against 0.7.3, which has no such warning, did not see #975, and
  found the defect in our own review on 2026-12-07, more than three weeks
  after the note. On testnet, a key with no signer role withdrew 0.5
  XLM of collateral through a rule whose only policy was that version
  (`07304451…`).
- **What we did.** Since commit `1914fdd` (2026-12-07), `enforce` refuses an
  empty signer set (`NoSignerAuthenticated`, #3934 from 1.1.0, #3234
  before). The fixed version refused the same unsigned call on testnet
  (`e6985045…`), and we removed the affected rules. Tests cover it at the
  policy level and through the account's real `__check_auth`.
- **Evidence.** [FACTS §7.12](../FACTS.md),
  [`policy_only_rule.rs`](../../contracts/oz-smart-account/tests/policy_only_rule.rs),
  captures in `examples/live/2026-12-08/empty-signer-set/`.

## Already consistent

### One purpose, an enforced event, a bounded list

- **Note.**
  [#1003](https://github.com/OpenZeppelin/stellar-contracts/issues/1003#issuecomment-7284203406)
  (brozorec, 2026-11-30), design guidance to the author of the
  `recipient_guard` feature request: keep each policy to one purpose, publish
  an enforced event, and bound the list: "`pub recipients: Vec<Recipient>`
  can grow unbounded so I recommend adding a max, 20 is fine".
- **Our status.** The generated policy only counts calls, publishes
  `FrequencyLimitEnforced` on every admitted call, and caps its history at
  `max_calls`, at most 1000. All three date from commit `45fa901`
  (2026-08-03), before this note, so they match it rather than respond to
  it. Our earlier documents called this note "the public review of #1003".
  That was wrong: it was guidance on another contributor's policy. Our
  bound is 1000 timestamps, not 20 entries; see the bounded-window note
  below.

### Empty signer sets refused by default

- **Note.** [#1025](https://github.com/OpenZeppelin/stellar-contracts/pull/1025)
  (brozorec, merged 2026-12-17): "Among the shipped policies only
  `social_recovery` accepts an empty signer set: `spending_limit` and
  `recipient_guard` reject one". The same PR makes `do_check_auth` require a
  matched signer on every context after the first.
- **Our status.** The generated policy has rejected an empty signer set since
  2026-12-07. The account-side change is on OpenZeppelin's unreleased `main`;
  we deploy 0.7.3 accounts, which do not have it.

### `Delegated` signers for agents

- **Note.**
  [#1008 review](https://github.com/OpenZeppelin/stellar-contracts/pull/1008#discussion_r4782117501)
  (brozorec, 2026-12-03): "`Delegated(G...)` is fine and a natural setup for
  an agent".
- **Our status.** Policywright adds the delegate to a rule as a
  `Delegated(G…)` signer, and `prove` runs calls as one.

## Open, documented

These apply to the generated FrequencyLimitPolicy and are not yet changed.
Each is now listed in [THREAT-MODEL](../THREAT-MODEL.md) TM-10 and its open
items.

### The enforced event is not proof the call ran

- **Note.**
  [#1008 review](https://github.com/OpenZeppelin/stellar-contracts/pull/1008#discussion_r4787102081)
  (brozorec, 2026-12-03), on `recipient_guard`: "Any rule that admits calls
  on the policy, including the owner's `Default` rule, can call `P.enforce`
  directly with a made-up transfer context and a non-empty signer list." The
  fix asked for there was a README sentence telling indexers the event alone
  is not proof of payment.
- **Our status.** The same holds for `FrequencyLimitEnforced`. Nothing in
  `enforce` ties the context it is given to a call that runs. Besides
  `smart_account.require_auth()` and a non-empty signer set, it needs only an
  installed entry for the `context_rule.id` passed in, which a direct caller
  chooses, and a window that is not full. Such a direct call would also use
  up one of the delegate's slots. Policywright emits `CallContract` rules
  only for contracts the recorded transaction called. No recorded flow calls
  a policy contract, but the synthesizer does not refuse one, so in practice
  this needs a rule the owner adds, such as `Default`. We have not tested
  this on-chain. Documented in TM-10 and on the Security page.

### The event embeds the full call context

- **Note.**
  [#852](https://github.com/OpenZeppelin/stellar-contracts/issues/852#issuecomment-6581152285)
  reported that enforced events embed the whole `Context`, so a large
  argument can push a permitted call over the per-transaction event-size
  limit. brozorec (2026-11-02): "we're planing this for v0.9.0".
  [#896](https://github.com/OpenZeppelin/stellar-contracts/pull/896)
  (merged 2026-11-20) replaced it with a bounded `EnforcedContext`.
- **Our status.** `FrequencyLimitEnforced` still embeds the full `Context`,
  as the 0.7.3 stock events we follow do. The bounded form belongs to the
  0.9.0 line, which Policywright does not target yet. Documented in TM-10.

### A bounded window instead of a per-call history

- **Note.** [#974](https://github.com/OpenZeppelin/stellar-contracts/issues/974)
  (brozorec, 2026-11-13): "Replace the per-payment history with a fixed ring
  of `N` time buckets." Done for `spending_limit` in
  [#1006](https://github.com/OpenZeppelin/stellar-contracts/pull/1006)
  (brozorec, merged 2026-12-02): at most 25 buckets, 676 bytes, in
  v0.9.0-rc.1.
- **Our status.** Each `enforce` reads, filters and rewrites the whole
  history, up to `max_calls` timestamps (at most 1000). This is our review
  question 2, which we posed on 2026-12-08 without having seen #974 or
  #1006. The bucket design would fit the generated policy too; it is not
  changed yet. The stock `spending_limit` we compose still keeps a
  per-transfer history: capped at 1000 entries at 0.7.3 (testnet) and 815 at
  v0.8.0 (mainnet).

## For proposal B (#1016)

### Muxed addresses

- **Note.** Two
  [#1008](https://github.com/OpenZeppelin/stellar-contracts/pull/1008#discussion_r4782117474)
  [review comments](https://github.com/OpenZeppelin/stellar-contracts/pull/1008#discussion_r4782117492)
  (brozorec, 2026-12-03), on `recipient_guard`: store the allowlisted
  recipients as `MuxedAddress` and match them exactly. Since Protocol 30
  (CAP-84), contracts have muxed forms (`W…`) too.
- **Our status.** The notes are about `recipient_guard`'s allowlist. We think
  they bear on our proposal too. Policywright pins no arguments on-chain
  today. The call guard proposed in #1016 pins chosen arguments to the
  account's own address, and the posted text does not say how muxed forms
  are treated. Not yet raised on #1016.

### A third-party implementation of the guard

- **What was posted.** On 2026-12-23 neweraXX, who is not an OpenZeppelin
  maintainer,
  [commented on #1016](https://github.com/OpenZeppelin/stellar-contracts/issues/1016#issuecomment-7994653083)
  with an implementation of the proposed `call_guard`
  ([source](https://github.com/neweraXX/policyci/tree/main/contracts/call_guard)).
  Ten testnet transactions set it against `frequency_limit` alone on a Blend
  pool rule for one delegate key. With `frequency_limit` alone, a `claim`
  and a 1 XLM withdrawal, both paid to the delegate, succeed; the withdrawal
  is the pattern #1016 reports. With the guard added, both are refused, and
  the same calls paid to the account still succeed. The comment adds that a
  `Borrow` request inside an allowed `submit` passes the guard's pinned
  addresses, and that an optional check on each request's `request_type`
  refuses it. It states its own limits: testnet only, unaudited, and no
  check of amounts or of the asset inside a request.
- **What we checked.** On 2026-12-25 all ten hashes resolved on testnet
  (`getTransaction`): the seven the comment reports as successes have
  status `SUCCESS`, and the three it reports as refused have status
  `FAILED`. We have not reviewed the contract code.
- **Its question.** It asks whether an implementation limited to function
  names, argument counts and pinned addresses would be useful, with nested
  request checks left to a separate proposal. That is the scope #1016
  proposes. Our answer is not posted yet.

## Does not apply to what we generate

- **Overflow in window totals.**
  [#1009](https://github.com/OpenZeppelin/stellar-contracts/pull/1009)
  (brozorec, merged 2026-12-03) is about a `spending_limit` built without
  overflow checks. Our contracts workspace sets `overflow-checks = true`
  (`contracts/Cargo.toml`), and so does OpenZeppelin's v0.8.0 workspace that
  built the mainnet `spending_limit` we compose.
- **Signer-less later contexts.**
  [#1024](https://github.com/OpenZeppelin/stellar-contracts/issues/1024)
  (brozorec, 2026-12-16; fixed by #1025) needs a signer-less
  `social_recovery` rule on a 0.9.0 account. 0.7.3 has no `social_recovery`,
  and our generated rules refuse an empty signer set. A related point we
  have not analysed: a signed authorization can declare a sub-call that
  never runs, and our policy could still count it against the delegate's
  own limit.
- **Policy updates.**
  [#1005](https://github.com/OpenZeppelin/stellar-contracts/issues/1005)
  (brozorec, 2026-12-01, open) proposes that `set_spending_limit` take the
  context rule ID. Our `spending_limit` wrapper exposes no setter. In a
  [later comment](https://github.com/OpenZeppelin/stellar-contracts/issues/1005#issuecomment-7376700580)
  (2026-12-03), brozorec is "leaning to directly embedding update in the
  core `Policy` interface", after v0.9.0. The draft for it,
  [#1018](https://github.com/OpenZeppelin/stellar-contracts/pull/1018)
  (open), lets existing policies keep their current methods; "policies opt
  in by exporting `update`". The generated policy would need an `update`
  method only to support changing its limits in place.

## Our review questions

| #   | Question (from the [review package](README.md)) | Status on 2026-12-21                                                                                                                                                                                                        |
| --- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Window in seconds rather than ledgers           | Waiting for maintainers.                                                                                                                                                                                                    |
| 2   | History bound and pattern                       | Not answered for us. Upstream chose a ring of time buckets for `spending_limit` (#974, #1006).                                                                                                                              |
| 3   | Policy ordering and rollback                    | Waiting for maintainers. Our testnet run is consistent with a full rollback: on rule 1 the frequency policy is listed before `spending_limit`, and counts written during calls that `spending_limit` refused were not kept. |
| 4   | `uninstall` drops the history                   | Waiting for maintainers.                                                                                                                                                                                                    |
| 5   | Third-party error codes                         | Answered by `Architecture.md` (#928). Applied in 1.1.0.                                                                                                                                                                     |

## Corrections to what we wrote before

- The review package and `evidence/EVIDENCE.md` called the #1003 comment
  "the public review of #1003" and said its guidance was "already applied".
  It was guidance on another contributor's policy, not a review of ours, and
  our code matched it before it was written.
- The review package said proposal B (#1016) "would cover" the swap route and
  minimum output. It would not. The posted text excludes values inside a
  `Vec` argument, such as a swap `path`, and pins only `Address` arguments to
  the account.
- The review package described 3230–3234 as "chosen after the stock blocks".
  It did not mention that 3230–3239 is `SocialRecoveryError` from
  v0.9.0-rc.1, or that `Architecture.md` reserves 3900–3999 for us.
