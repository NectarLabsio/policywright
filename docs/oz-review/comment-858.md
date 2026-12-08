# Comment for OpenZeppelin/stellar-contracts#858

Target: <https://github.com/OpenZeppelin/stellar-contracts/issues/858>.
Posted 2026-12-08 at 06:57:54Z:
<https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286>.
The text below is what was posted.

---

We have a working frequency limit policy against `stellar-accounts` 0.7.3. It
may be useful data for this proposal.

**Source.** <https://github.com/NectarLabsio/policywright/blob/main/contracts/frequency-limit-policy/src/lib.rs>.
It implements `Policy` with `AccountParams { window_secs: u64, max_calls: u32 }`
and stores a bounded `Vec<u64>` of timestamps per
`(smart_account, context_rule_id)`. The TTL handling follows `spending_limit`.
It is testnet only and not audited.

**Evidence.**

- 28 unit tests: install guards, rollover, eviction, isolation per account and
  per rule, auth, events, and each error code.
- 2 tests through a real account's `__check_auth`.
- On testnet, behind an OZ smart account, the policy refused a third call in
  the window with its own error. The transaction failed on-chain with the
  policy contract named in the diagnostic events. The same rule's
  `spending_limit` refused an over-cap amount. Captures with the raw
  `getTransaction` bodies:
  <https://github.com/NectarLabsio/policywright/tree/main/examples/live/2026-12-08>.

**One lesson for the design here.** Our first version ignored
`authenticated_signers`, reasoning that a frequency limit meters calls, not
signers. A method-agnostic policy is often the only policy on a rule, for
example a rule on a router or a lending pool. In 0.7.3 such a rule matches
with no signer authenticated, so that version admitted unsigned calls up to
the limit. We now refuse an empty signer set, as `spending_limit` does. That is
the case your #975 warning describes. If `frequency_limit` lands, the empty
signer check is worth making part of its spec and tests, because the policy
is designed to sit alone on non-token rules.

**Two choices that differ from the proposal, for discussion.**

1. **Window in timestamp seconds, not ledgers.** Our users state rates in
   human time ("once per hour"), and ledger close time varies. The cost: the
   window depends on validator-set close times. Ledgers would match
   `spending_limit`. We do not have a strong view.
2. **History bound of 1000 entries.** Every `enforce` reads and writes the
   whole vector. A much lower cap, or a bucketed counter, may be the better
   default. #1003 kept a cap of 20 for a different list.

We are happy to contribute tests or an implementation in the library layout
if the design lands.
