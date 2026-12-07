# T3 notes (Phase 4 carry-overs)

Notes that are out of scope for Phase 4 fixes, or blocked on tooling that
belongs in Tranche 3 validation / walkthroughs.

## S3 — On-chain enforcement through the smart account

**Status 2026-12-07: resolved.** `src/install/sign-delegated.ts` `submitDelegated`
authorizes any call with per-context rule ids; `npm run cli -- prove` ran (a)–(e)
on testnet. Outcomes and raw captures:
[examples/live/2026-12-08/prove/](../examples/live/2026-12-08/prove/README.md);
facts: FACTS.md §7.10. The notes below are the 2026-09 record.

**Account (verify-green):**
`CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT`
(see `evidence/demo-addresses.md`).

**Live verify (2026-09-16):** green vs `examples/live/context-rule.json` (3
CallContract rules).

**Intended checks:**

| Case | Intent                                        |
| ---- | --------------------------------------------- |
| (a)  | In-scope action permitted through the account |
| (b)  | Over spend-cap rejected                       |
| (c)  | Out-of-scope call rejected                    |
| (d)  | Frequency window enforced (if feasible)       |

### BLOCKED-honest (Phase 4)

**Named cause:** `Missing signing key for account C…` when invoking a SAC
`transfer` with `--from` = the smart account via stellar-cli.

- Funding the SA with native XLM succeeded (G→SA SAC transfer).
- Any call that requires the C-account to authorize hits stellar-cli’s inability
  to sign Delegated / AuthPayload entries for arbitrary user operations.
- The repo’s AuthPayload harness ([`src/install/sign-delegated.ts`](../src/install/sign-delegated.ts))
  covers **`add_context_rule` install only**, not general invoke-through-account.

**Do not fake (a)–(d).** T3 work: extend AuthPayload signing to policy-gated
user invocations, and/or Freighter `signAuthEntry` walkthroughs.

## S4 / S5 — Human agent & skill recordings

Blocked on human-run sessions. Session prompts + rubrics:

- [reality-agent-session.md](./reality-agent-session.md)
- [reality-skill-session.md](./reality-skill-session.md)

## DESIGN-QUESTION → T3

- Whether `TX_NOT_FOUND` should split into a distinct `WRONG_NETWORK` code when
  a hash is known on another network (Phase 4 documents the current reuse; F6).
- Full end-to-end walkthroughs with Freighter-preferred signing (preferred over
  local-signer fallback).

## Carried from the old line (reconciled 2026-12-08)

Parked on the line that diverged after the Tranche 1 merge
([RECONCILIATION-T3.md §0](RECONCILIATION-T3.md)); its audit is
[evidence/REALITY-CHECK-2026-09-11.md](../evidence/REALITY-CHECK-2026-09-11.md),
whose R-ids are cited below.

- **Threat-model input: the rule-bound digest and the delegated nested entry.**
  OZ v0.7.2 binds `context_rule_ids` into the signed digest
  (`sha256(signature_payload ‖ context_rule_ids XDR)`) to stop rule-selection
  downgrades, and a `Delegated(G)` signer authorizes through a hand-built
  `account.__check_auth(auth_digest)` entry that simulation never returns.
  Both belong in the threat model: replay across accounts, expiration-ledger
  handling of the nested entry, source-account credentials.
- **Mainnet verifier and policy addresses.** The OpenZeppelin Wizard tells
  deployers to take verifier and policy contracts "you trust from the Stellar
  Registry" (`https://stellar.rgstry.xyz` for mainnet). Vetting and pinning
  mainnet addresses is mainnet work.
- **Dependency line upgrades tied to packaging.** `@stellar/stellar-sdk` 17.x
  (required by stellar-wallets-kit 2.6.0), stellar-cli 28.x+ and any OZ 0.8
  (CAP-71-aware) adoption: decided in the Tranche 3 staleness pass (FACTS.md).
- **R-12: prove enforcement on-chain.** _Resolved 2026-12-07 (FACTS.md §7.10)._ No installed policy has authorized or
  denied a real operation. OZ semantics do not block it: the account has
  `execute` (`smart_account/mod.rs:495-515`), out-of-scope is gated by
  `get_validated_context_by_id` and the caps by the `enforce` loop in
  `do_check_auth`. What is missing is a caller that builds `context_rule_ids`
  aligned index-by-index with `auth_contexts` (`storage.rs:462-475`); this
  line's signer builds only the single-context payload for `add_context_rule`.
- **R-11: evidence that outlives RPC retention.** Public nodes keep about 7
  days; transactions cited as evidence vanish. Needs a strategy: committed raw
  captures for every cited hash, an archival source, or citing ledger entries.
- **R-13 / R-14: versioned packaging.** An npx-able entry point and a
  registration snippet that does not assume a git clone.
- **R-17: make the install refusal structural.** The skill's "never install,
  deploy, sign, or submit" rests on the absence of an MCP tool and on prose;
  the same session still has a shell. A structural guarantee (permission
  scoping, or a refusal the harness enforces) belongs in the threat model.
