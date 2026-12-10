# Tranche 3 — SCF form (paste-ready)

Prepared 2026-12-10. Every URL below was fetched on 2026-12-10 (see "URL
check" at the end). Fields that depend on a human step say so with a
**[BLOCKER: …]**; replace each with its result before pasting, and paste
nothing that still contains one.

## Before you paste

These change what the fields below may say. Do them in this order:

1. **Mainnet run (D3.4).** Fund `POLICYWRIGHT_MAINNET_PUBLIC_KEY` and run
   `docs/mainnet-demo.md` steps 1–7 at a terminal. Then add the contract ID
   and transaction links to D3.4 below, to the D3.4 section of EVIDENCE.md,
   and to "Tranche Deliverables".
2. **`npm publish`** (2FA). Then check `npx policywright --help` on a clean
   machine.
3. **Tag `v1.0.0`** and publish the GitHub Release (agreed on 2026-12-10:
   after the mainnet run).
4. **Stellar Docs PR**: run the commands in `docs/stellar-docs-pr.md` and
   paste the PR URL into D3.3.
5. **Docs site**: deploy the current build and add the `nectar-labs-web`
   rewrite, so that <https://nectarlabs.io/policywright/> serves the Overview
   page to a logged-out browser.
6. **Recordings**: the three walkthroughs and the T3 video
   (`docs/demo-script-t3.md`), uploaded public or unlisted.

---

## Project name

**Policywright**

## Award provenance (verbatim)

Built in response to the SCF 'OZ accounts policy builder' RFP (Q2 2026), funded in round SCF #44 as the awarded submission 'Record-to-Policy MCP + Agent skill.'

Public award page: https://communityfund.stellar.org/project/policywright-j8x

## Repository

https://github.com/NectarLabsio/policywright

Tranches 1 and 2 were built on https://github.com/kunal-drall/policywright;
that line is kept in the canonical repository as the branch `old-main`.

## Documentation site

https://nectarlabs.io/policywright/

[BLOCKER: returns 404 on 2026-12-10; see step 5 above. Until it serves the
Overview page, cite the repository's `docs/` folder instead.]

## Amendment (proposed 2026-12-07)

Proposed to SCF on 2026-12-07; no answer as of 2026-12-10.

- **D3.4:** the mainnet policy is one Policywright composes from contracts
  already deployed; no Policywright-authored contract goes to mainnet.
- **D3.5:** a published threat model and coverage report replace the Audit
  Bank scope submission. Policywright operates no contracts and never deploys
  on a user's behalf; its core is off-chain TypeScript.

---

## Deliverable checklist D3.1–D3.5

### D3.1 — Three documented end-to-end walkthroughs

**Criterion:** "three published, runnable walkthroughs; recorded."

| Proof                       | Link / command                                                                                              |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Index                       | https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md                          |
| SEP-41 subscription         | https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/sep41-subscription.md              |
| Bounded Soroswap delegation | https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/soroswap-bounded-delegation.md     |
| Blend yield claim           | https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/blend-yield-claim.md               |
| Smart account (testnet)     | https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D   |
| Enforcement proof           | https://github.com/NectarLabsio/policywright/blob/main/examples/live/2026-12-08/prove/README.md             |
| Over-cap refusal (#3221)    | https://stellar.expert/explorer/testnet/tx/a32eeb7ba896ff945d1956f7d7842e0c266dc97fb67f13391ac4706846ab55b0 |
| Captures re-decoded in CI   | `npx vitest run test/walkthroughs.test.ts test/prove.test.ts`                                               |
| Recordings                  | [BLOCKER: three walkthrough recordings]                                                                     |

**Status:** published and runnable on testnet; recordings outstanding.

### D3.2 — OpenZeppelin validation and coordination

**Criterion:** "OZ review notes incorporated; summary of validated templates
and upstream proposals."

| Proof                                                      | Link                                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Review package and validated-templates summary             | https://github.com/NectarLabsio/policywright/blob/main/docs/oz-review/README.md      |
| Proposal A, data for `frequency_limit` (posted 2026-12-08) | https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286 |
| Proposal B, call guard policy (posted 2026-12-08)          | https://github.com/OpenZeppelin/stellar-contracts/issues/1016                        |
| Review notes                                               | [BLOCKER: maintainer responses; none as of 2026-12-10]                               |

**Status:** package, summary and proposals delivered; review notes wait on
the OpenZeppelin maintainers.

### D3.3 — Production release

**Criterion:** "tagged release, published packages, docs PR opened."

| Proof                                                   | Link / command                                                                      |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Package `policywright@1.0.0` (CLI + MCP server + skill) | https://github.com/NectarLabsio/policywright/blob/main/package.json                 |
| Changelog                                               | https://github.com/NectarLabsio/policywright/blob/main/CHANGELOG.md                 |
| Skill package                                           | https://github.com/NectarLabsio/policywright/blob/main/skills/policywright/SKILL.md |
| Dry run                                                 | `npm pack && npm publish --dry-run` (clean on 2026-12-10)                           |
| npm                                                     | [BLOCKER: `npm publish`; then https://www.npmjs.com/package/policywright]           |
| Tag and release                                         | [BLOCKER: `v1.0.0` tag and GitHub Release, after the mainnet run]                   |
| Stellar Docs PR                                         | [BLOCKER: PR URL from `docs/stellar-docs-pr.md`]                                    |

**Status:** packaged and dry-run clean; tag, publish and docs PR outstanding.

### D3.4 — Mainnet demonstration

**Criterion:** "mainnet smart account with an installed generated policy
(contract ID + transaction links)." Proposed reading: a composed policy on
already-deployed contracts (amendment above).

| Proof                                                                       | Link                                                                                                        |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Path decision (2026-12-08)                                                  | https://github.com/NectarLabsio/policywright/blob/main/docs/FACTS.md                                        |
| Runbook, contracts and cost                                                 | https://github.com/NectarLabsio/policywright/blob/main/docs/mainnet-demo.md                                 |
| Stock `spending_limit` on mainnet (OZ v0.8.0 source, rebuilt byte for byte) | https://stellar.expert/explorer/public/contract/CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG    |
| Testnet rehearsal, same commands and wasms                                  | https://github.com/NectarLabsio/policywright/tree/main/examples/live/2026-12-08/mainnet-rehearsal           |
| Rehearsal over-cap refusal (#3221)                                          | https://stellar.expert/explorer/testnet/tx/a287f5daab31ae8c276bab1352ddaf39e290daff36d9345886648c69783cecc1 |
| Mainnet smart account                                                       | [BLOCKER: contract ID from the mainnet run]                                                                 |
| Mainnet install transaction                                                 | [BLOCKER: transaction link from the mainnet run]                                                            |
| Mainnet enforcement                                                         | [BLOCKER: in-scope and over-cap transaction links from the mainnet run]                                     |

Disclosures that go with the result: the contracts are OpenZeppelin's code,
deployed by the Stellar Smart Account Kit, not by OpenZeppelin, and outside
OpenZeppelin's audit scope (the kit's README); the rule is compose-only;
signing is the CLI's local signer, not a wallet UI.

**Status:** decided, built and rehearsed on testnet; mainnet run outstanding.

### D3.5 — Test suite and audit readiness

**Criterion:** "coverage report; threat-model doc; audit scope submitted to
Audit Bank." Proposed reading: "coverage report; threat-model doc"
(amendment above).

| Proof                        | Link / command                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| Threat model (TM-1 to TM-16) | https://github.com/NectarLabsio/policywright/blob/main/docs/THREAT-MODEL.md          |
| Coverage report              | https://github.com/NectarLabsio/policywright/blob/main/docs/COVERAGE-REPORT.md       |
| CI                           | https://github.com/NectarLabsio/policywright/actions/workflows/ci.yml                |
| Reproduce                    | `npm run test:coverage` · `(cd contracts && cargo llvm-cov --locked --summary-only)` |

**Status:** delivered under the proposed reading. Policywright's own code is
not audited.

---

## Versions (2026-12-10)

| Component                   | Version                                                    |
| --------------------------- | ---------------------------------------------------------- |
| policywright                | **1.0.0**                                                  |
| Node (engines / this check) | `>=22` / **v22.20.0**                                      |
| npm                         | **11.6.2**                                                 |
| `@modelcontextprotocol/sdk` | **1.30.0**                                                 |
| `@stellar/stellar-sdk`      | **15.1.0**                                                 |
| `stellar-accounts`          | **=0.7.3** (GHSA-jpg9-m7w4-c7wc fix)                       |
| `soroban-sdk`               | **=26.1.0**                                                |
| stellar-cli                 | **27.1.0**                                                 |
| Rust toolchain (contracts)  | **1.97.1**                                                 |
| Tests                       | **223** TypeScript (18 files) and **34** Rust, all passing |

---

## Evidence pack

| Item                                | Link                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| Evidence master (Tranche 3 section) | https://github.com/NectarLabsio/policywright/blob/main/evidence/EVIDENCE.md   |
| T3 demo script                      | https://github.com/NectarLabsio/policywright/blob/main/docs/demo-script-t3.md |
| T3 state audit                      | https://github.com/NectarLabsio/policywright/blob/main/docs/t3-state-audit.md |
| Facts register                      | https://github.com/NectarLabsio/policywright/blob/main/docs/FACTS.md          |

---

## SCF Build — Tranche Completion Form (paste fields)

Submission: **Policywright** · Round: **SCF #44** · Tranche: **Tranche 3
(Deliverable Roadmap) - Mainnet** · Telegram: **kunaldrall**.

### Are you ready to submit your next tranche of deliverables?

Yes, once the six steps under "Before you paste" are done.

### Tranche Deliverables

Tranche 3 (Mainnet) deliverables for Policywright (SCF #44, "Record-to-Policy
MCP + Agent skill"):

1. Three documented end-to-end walkthroughs: SEP-41 subscription, bounded
   Soroswap delegation, Blend yield claim. Each was executed on testnet: a
   real transaction recorded, a rule synthesized and dry-run, installed on an
   OpenZeppelin smart account for a second key, then tested on-chain. Each
   page shows what the chain enforced and what it did not.
   https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md
   Recordings: [BLOCKER: links]

2. OpenZeppelin validation and coordination: a review package for the
   stellar-contracts maintainers with a summary of the validated templates,
   and two upstream proposals posted on 2026-12-08.
   https://github.com/NectarLabsio/policywright/blob/main/docs/oz-review/README.md
   https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286
   https://github.com/OpenZeppelin/stellar-contracts/issues/1016
   Maintainer review notes: pending on their side.

3. Production release 1.0.0: one npm package with the CLI (`policywright`),
   the MCP server (`policywright-mcp`, four tools, no install tool) and the
   agent skill, semantic versioning and a changelog.
   npm: [BLOCKER: https://www.npmjs.com/package/policywright after publish]
   Release: [BLOCKER: v1.0.0 release URL]
   Stellar Docs PR: [BLOCKER: PR URL]

4. Mainnet demonstration: a Policywright-composed rule installed on a mainnet
   OpenZeppelin smart account, with the stock spending_limit policy enforcing
   it. No Policywright-authored contract is deployed to mainnet.
   Smart account: [BLOCKER: contract ID]
   Install: [BLOCKER: transaction link]
   Enforcement: [BLOCKER: transaction links]
   The account and policy code are OpenZeppelin's, deployed by the Stellar
   Smart Account Kit, rebuilt here byte for byte:
   https://github.com/NectarLabsio/policywright/blob/main/docs/mainnet-demo.md

5. Test suite and threat model: 223 TypeScript and 34 Rust tests in CI, a
   coverage report mapped to the threat model, and a published threat model
   with 16 entries (two open, shown on-chain).
   https://github.com/NectarLabsio/policywright/blob/main/docs/THREAT-MODEL.md
   https://github.com/NectarLabsio/policywright/blob/main/docs/COVERAGE-REPORT.md

D3.4 and D3.5 follow the amendment proposed on 2026-12-07 (composed policy on
already-deployed contracts; threat model and coverage report in place of the
Audit Bank submission). SCF's confirmation is pending.

Award provenance: Built in response to the SCF 'OZ accounts policy builder'
RFP (Q2 2026), funded in round SCF #44 as the awarded submission
'Record-to-Policy MCP + Agent skill.'

Repo: https://github.com/NectarLabsio/policywright
Evidence: https://github.com/NectarLabsio/policywright/blob/main/evidence/EVIDENCE.md

### Deliverable Verification — Video

[BLOCKER: the public or unlisted URL of the T3 video recorded from
`docs/demo-script-t3.md`.]

### Additional Deliverable Verification

- Evidence master: https://github.com/NectarLabsio/policywright/blob/main/evidence/EVIDENCE.md
- Walkthroughs: https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md
- Enforcement proof (testnet): https://github.com/NectarLabsio/policywright/blob/main/examples/live/2026-12-08/prove/README.md
- Smart account (testnet): https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D
- OZ review package: https://github.com/NectarLabsio/policywright/blob/main/docs/oz-review/README.md
- Mainnet runbook: https://github.com/NectarLabsio/policywright/blob/main/docs/mainnet-demo.md
- Mainnet spending_limit policy: https://stellar.expert/explorer/public/contract/CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG
- Threat model: https://github.com/NectarLabsio/policywright/blob/main/docs/THREAT-MODEL.md
- Coverage report: https://github.com/NectarLabsio/policywright/blob/main/docs/COVERAGE-REPORT.md
- CI: https://github.com/NectarLabsio/policywright/actions/workflows/ci.yml
- Reproduce locally: `git clone https://github.com/NectarLabsio/policywright && cd policywright && npm ci && npm test && npm run demo`

### Support Needed

Please introduce us to an OpenZeppelin accounts-package maintainer (the
`stellar-contracts` `packages/accounts` team) who can act as technical
reviewer. We posted a review package and two proposals on 2026-12-08 (a
comment on #858 and issue #1016) and would like a named contact to review the
generated FrequencyLimitPolicy and to discuss the call guard proposal.

### Product Testing (for SCF testers)

Policywright runs on the tester's machine: no hosted service, no login, no
API keys, no custodied secrets.

1. Clone https://github.com/NectarLabsio/policywright, then `npm ci`,
   `npm test` and `npm run demo` (offline).
2. Dry-run a walkthrough from its committed recording:
   `npm run cli -- simulate --input examples/live/2026-12-08/subscription/recorded.json --frequency-max 1 --frequency-window 600`
3. Read-only check of an installed rule on testnet (no keys):
   `npm run cli -- verify --context-rule examples/live/2026-12-08/mainnet-rehearsal/context-rule.json --smart-account CBFAS2ZROJOXOAYD3UCJWNS5FSVU7PDC2NCPVZDRMKTZFM4PZH75E6Y7 --spending-limit-policy CC3CEYQAP6NPNFIYSWL5MVZRCPJZGWX4XO7WDEJOUVGO2FZX5OONYPA5`
   prints `verify ok — 1 context rule(s) match on-chain snapshot` (checked 2026-12-10).
4. MCP: register the server per the README's "Agent quickstart".

Credentials: none. Installing a rule needs a tester-owned testnet key in a
local, gitignored `.env`; never share it. Generated contracts are
illustrative and unaudited — not for production deployment until
independently reviewed.

---

## URL check

Run on 2026-12-10 with `curl -sL -o /dev/null -w '%{http_code}'`. Rows
marked _after push_ point at files committed today and return 200 only once
the commits are on `main`.

| URL                                                                                                         | Status | Note                                                                                             |
| ----------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| https://communityfund.stellar.org/project/policywright-j8x                                                  | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright                                                                | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/actions/workflows/ci.yml                                       | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/CHANGELOG.md                                         | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/COVERAGE-REPORT.md                              | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/FACTS.md                                        | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/THREAT-MODEL.md                                 | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/demo-script-t3.md                               | 404    | _after push_ (file committed 2026-12-10)                                                         |
| https://github.com/NectarLabsio/policywright/blob/main/docs/mainnet-demo.md                                 | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/oz-review/README.md                             | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/t3-state-audit.md                               | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md                          | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/blend-yield-claim.md               | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/sep41-subscription.md              | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/soroswap-bounded-delegation.md     | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/evidence/EVIDENCE.md                                 | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/examples/live/2026-12-08/prove/README.md             | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/package.json                                         | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/blob/main/skills/policywright/SKILL.md                         | 200    |                                                                                                  |
| https://github.com/NectarLabsio/policywright/tree/main/examples/live/2026-12-08/mainnet-rehearsal           | 200    |                                                                                                  |
| https://github.com/OpenZeppelin/stellar-contracts/issues/1016                                               | 200    |                                                                                                  |
| https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286                        | 200    |                                                                                                  |
| https://github.com/kunal-drall/policywright                                                                 | 200    |                                                                                                  |
| https://nectarlabs.io/policywright/                                                                         | 404    | [BLOCKER: docs-site deploy and rewrite]                                                          |
| https://stellar.expert/explorer/public/contract/CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG    | 200    |                                                                                                  |
| https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D   | 200    |                                                                                                  |
| https://stellar.expert/explorer/testnet/tx/a287f5daab31ae8c276bab1352ddaf39e290daff36d9345886648c69783cecc1 | 200    |                                                                                                  |
| https://stellar.expert/explorer/testnet/tx/a32eeb7ba896ff945d1956f7d7842e0c266dc97fb67f13391ac4706846ab55b0 | 200    |                                                                                                  |
| https://www.npmjs.com/package/policywright                                                                  | 403    | npmjs.com refuses scripted requests (403); `npm view policywright` returns 404 until the publish |
