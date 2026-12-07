# Tranche 3 — state audit (2026-12-08)

Where each Tranche 3 deliverable stands at the start of the work, with the
evidence for each judgment. Statuses: **COMPLETE-verified**,
**EXISTS-unverified**, **PARTIAL**, **MISSING**. Read alongside
[RECONCILIATION-T3.md](RECONCILIATION-T3.md) §0 (repository reconciliation)
and [FACTS.md](FACTS.md) GATE 7 (re-verified versions, mainnet survey,
external-clock register).

## Deliverables

| Deliverable                       | Criterion (funded submission)                                                                                                                      | Status                | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D3.1 Three walkthroughs           | "three published, runnable walkthroughs; recorded."                                                                                                | **MISSING**           | The site has three use-case _briefs_ (`site/src/content/docs/use-cases/{agent-yield-operations,sep-41-subscription,bounded-soroswap-delegation}.mdx`); none is an executed walkthrough with captured output, install, on-chain proof or recording. No `docs/walkthroughs/`.                                                                                                                                                              |
| D3.2 OpenZeppelin validation      | "OZ review notes incorporated; summary of validated templates and upstream proposals."                                                             | **MISSING**           | No review package, no discussion post, no notes. External clock: FACTS §7.7 #2.                                                                                                                                                                                                                                                                                                                                                          |
| D3.3 Production release           | "tagged release, published packages, docs PR opened."                                                                                              | **PARTIAL**           | `package.json` has `bin` (both entry points → `dist/`), `files`, `prepack: build` (Phase 4 F2 fix, `7600dfa`); CI now builds `dist/` (`7bafc85`). Missing: version is `0.1.0`; no `exports`/`types`; repository/homepage still old; no `CHANGELOG.md`; no git tag; not published (`npm view policywright` → 404 on 2026-12-08, name free); no Stellar Docs PR; skill has no version (current spec carries it in `metadata`, FACTS §7.3). |
| D3.4 Mainnet demonstration        | "mainnet smart account with an installed generated policy (contract ID + transaction links)." (amended reading: composed policy on OZ's contracts) | **MISSING — BLOCKED** | No mainnet code path exercised. FACTS §7.6: **no OZ-deployed policy contract on mainnet** (third-party `unverified/` deployments exist). SCF amendment answer pending (§7.7 #1). Mainnet cost pending (§7.8).                                                                                                                                                                                                                            |
| D3.5 Test suite + audit readiness | amended: "coverage report; threat-model doc"                                                                                                       | **PARTIAL**           | 141 Vitest tests + 29 Rust tests, green (2026-12-08). `npm run test:coverage` exists with thresholds on two files only (`vitest.config.ts`). No threat model, no coverage report, no published HTML coverage. `docs/` and the site still promise an Audit Bank audit (code-review RISK).                                                                                                                                                 |

## Tranche 1–2 claims that no longer hold today

- D2.5 "live verify green" on `CAXBVHXP…ERXT`: the three rules **expired**
  (ledgers 5231400–5231427, chain at 6129209); verify now reports it
  (`8fb35f7`, `examples/live/2026-12-08/`). Historical claim, true when made.
- The generated-policy reference deployment moved from `CDSVPSTS…2ZPP`
  (0.7.2) to `CAHJ2VL7…6FTH` (0.7.3) after the OZ security release
  (FACTS §7.2). The T1 deployment and its hash remain valid history.
- Canonical CI: lint/format were failing before Tranche 3 (`180428b` fixed);
  GitHub Actions is in an external outage on 2026-12-08 (FACTS §7.7 #5).

## T3-NOTES triage

| Item (docs/T3-NOTES.md)                                          | Disposition                                                                                       |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| S3 on-chain enforcement through the smart account (a)–(d)        | **In scope** — D3.1 prerequisite and Phase 4 (R-12).                                              |
| S4/S5 human agent and skill recordings                           | **In scope as human blockers** — recordings belong to D3.1's "recorded".                          |
| DESIGN-QUESTION: `TX_NOT_FOUND` vs `WRONG_NETWORK`               | **In scope** — Phase 1 fix (R-10).                                                                |
| Freighter-preferred walkthrough signing                          | **In scope** — D3.1 walkthroughs; local Delegated signer is the CI-able path.                     |
| Threat-model input: rule-bound digest, Delegated(G) nested entry | **In scope** — D3.5 threat model.                                                                 |
| Mainnet verifier / policy addresses (Stellar Registry)           | **In scope** — surveyed in FACTS §7.6; outcome is the D3.4 blocker.                               |
| Dependency line upgrades (sdk 17.x, cli 28+, OZ 0.8)             | **Decided** in FACTS §7.1: OZ → 0.7.3; others pinned with reasons.                                |
| R-11 evidence that outlives RPC retention                        | **In scope** — every cited hash gets a committed raw capture (walkthroughs, Phase 4).             |
| R-13 / R-14 versioned packaging, npx entry point                 | **In scope** — D3.3.                                                                              |
| R-17 structural install refusal                                  | **In scope as threat-model content** — D3.5 states the residual risk; no harness change promised. |
| Old R-6, R-7, R-15, R-16                                         | **Triage in the code review** (Phase 1).                                                          |

## Order of work (agreed 2026-12-08)

Phase gates kept, sequenced by what reviewers check first: 0.2–0.4 → 4
(on-chain proof) → 3 (threat model + coverage) → 7 (release) → 5
(walkthroughs) → 6 (OZ package) → 10 (evidence); Phases 1–2 trimmed to what
CI runs and the threat model cites; 8 and 9 prepared up to their human
blockers.
