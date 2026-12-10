# Tranche 3 — SCF form (paste-ready)

Prepared 2026-12-10, updated the same day after the mainnet run and the
release. Every URL below was fetched on 2026-12-10 (see "URL check" at the
end). Fields that depend on a human step say so with a
**[BLOCKER: …]**; replace each with its result before pasting, and paste
nothing that still contains one.

## Before you paste

These change what the fields below may say. Do them in this order:

1. ~~Mainnet run (D3.4)~~: done 2026-12-10; links are filled in below.
2. ~~`npm publish`~~: published 2026-12-10, checked with `npx` from an empty
   directory.
3. ~~Tag `v1.0.0` and GitHub Release~~: done 2026-12-10, after the mainnet
   run.
4. ~~Stellar Docs PR~~: opened 2026-12-10, #3291.
5. ~~Docs site~~: live at <https://nectarlabs.io/policywright/> since
   2026-12-10.
6. **Video upload**: the T3 video (`evidence/demo/t3-demo.mp4`, 2:51) and
   the three D3.1 walkthrough videos (`evidence/demo/d3.1-*.mp4`, silent,
   made 2026-12-10) are committed. The form needs the submitted video on
   YouTube, Google Drive, Vimeo or Loom with public sharing; upload it (with
   the maintainer's narration) and paste its URL. Deadline: 11 December
   2026, 11:59 pm EST (12 December, 4:59 GMT).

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

| Proof                       | Link / command                                                                                                                                                                                                                                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Index                       | https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md                                                                                                                                                                                                                                   |
| SEP-41 subscription         | https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/sep41-subscription.md                                                                                                                                                                                                                       |
| Bounded Soroswap delegation | https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/soroswap-bounded-delegation.md                                                                                                                                                                                                              |
| Blend yield claim           | https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/blend-yield-claim.md                                                                                                                                                                                                                        |
| Smart account (testnet)     | https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D                                                                                                                                                                                                            |
| Enforcement proof           | https://github.com/NectarLabsio/policywright/blob/main/examples/live/2026-12-08/prove/README.md                                                                                                                                                                                                                      |
| Over-cap refusal (#3221)    | https://stellar.expert/explorer/testnet/tx/a32eeb7ba896ff945d1956f7d7842e0c266dc97fb67f13391ac4706846ab55b0                                                                                                                                                                                                          |
| Captures re-decoded in CI   | `npx vitest run test/walkthroughs.test.ts test/prove.test.ts`                                                                                                                                                                                                                                                        |
| Recordings (2026-12-10)     | https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-1-sep41-subscription.mp4 · https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-2-soroswap-bounded-delegation.mp4 · https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-3-blend-yield-claim.mp4 |

**Status:** delivered: published, runnable on testnet, and recorded.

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
| npm (published 2026-12-10)                              | https://www.npmjs.com/package/policywright                                          |
| Tag and release                                         | https://github.com/NectarLabsio/policywright/releases/tag/v1.0.0                    |
| Stellar Docs PR (opened 2026-12-10)                     | https://github.com/stellar/stellar-docs/pull/3291                                   |

**Status:** delivered: tagged release, published package, docs PR opened
(review pending).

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
| Mainnet smart account (2026-12-10)                                          | https://stellar.expert/explorer/public/contract/CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU    |
| Mainnet install transaction (`add_context_rule` `pw:transfer`)              | https://stellar.expert/explorer/public/tx/a75c1be70b7e3d35ce910bfae41a1a641ef09a88a7ef014e7cdafd63fed65cdd  |
| Mainnet: delegate pays in scope (SUCCESS)                                   | https://stellar.expert/explorer/public/tx/d5619a7607ab306b158f679526025a32eb94b50e0b13ff3264bc0a4f1f2ab41c  |
| Mainnet: delegate over the cap (FAILED, #3221 from `CDB2CVES…`)             | https://stellar.expert/explorer/public/tx/ed163450d58e7c3816bb81d8c7c14dd5383685d270a447e1ad78816ef1184094  |
| Mainnet captures, re-checked by `test/mainnet-run.test.ts`                  | https://github.com/NectarLabsio/policywright/tree/main/examples/live/2026-12-10/mainnet                     |

Disclosures that go with the result: the contracts are OpenZeppelin's code,
deployed by the Stellar Smart Account Kit, not by OpenZeppelin, and outside
OpenZeppelin's audit scope (the kit's README); the rule is compose-only;
signing is the CLI's local signer, not a wallet UI.

**Status:** delivered on mainnet on 2026-12-10, under the proposed reading.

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
| Tests                       | **234** TypeScript (19 files) and **34** Rust, all passing |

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

Submission: **Policywright** · Round: **SCF #44** · Project stage:
**Pre-Launch #3 - Mainnet** · Telegram: **kunaldrall**.

### Are you ready to submit your next tranche of deliverables?

Yes, once the video is uploaded (step 6 under "Before you paste").

### Tranche Deliverables

Tranche 3 (Mainnet) deliverables for Policywright (SCF #44, "Record-to-Policy
MCP + Agent skill"):

1. Three documented end-to-end walkthroughs: SEP-41 subscription, bounded
   Soroswap delegation, Blend yield claim. Each was executed on testnet: a
   real transaction recorded, a rule synthesized and dry-run, installed on an
   OpenZeppelin smart account for a second key, then tested on-chain. Each
   page shows what the chain enforced and what it did not.
   https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md
   Recordings: https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-1-sep41-subscription.mp4
   https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-2-soroswap-bounded-delegation.mp4
   https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-3-blend-yield-claim.mp4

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
   npm: https://www.npmjs.com/package/policywright
   Release: https://github.com/NectarLabsio/policywright/releases/tag/v1.0.0
   Stellar Docs PR: https://github.com/stellar/stellar-docs/pull/3291

4. Mainnet demonstration: a Policywright-composed rule installed on a mainnet
   OpenZeppelin smart account, with the stock spending_limit policy enforcing
   it. No Policywright-authored contract is deployed to mainnet.
   Run on 2026-12-10: the owner's payment was recorded from mainnet,
   synthesized into the rule and dry-run, then installed for a second key.
   Smart account: https://stellar.expert/explorer/public/contract/CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU
   Install: https://stellar.expert/explorer/public/tx/a75c1be70b7e3d35ce910bfae41a1a641ef09a88a7ef014e7cdafd63fed65cdd
   Enforcement, in scope: https://stellar.expert/explorer/public/tx/d5619a7607ab306b158f679526025a32eb94b50e0b13ff3264bc0a4f1f2ab41c
   Enforcement, over the cap (refused on-chain): https://stellar.expert/explorer/public/tx/ed163450d58e7c3816bb81d8c7c14dd5383685d270a447e1ad78816ef1184094
   The account and policy code are OpenZeppelin's, deployed by the Stellar
   Smart Account Kit, rebuilt here byte for byte:
   https://github.com/NectarLabsio/policywright/blob/main/docs/mainnet-demo.md

5. Test suite and threat model: 234 TypeScript and 34 Rust tests in CI, a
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

[BLOCKER: upload `evidence/demo/t3-demo.mp4` (2:51, recorded 2026-12-10
from `docs/demo-script-t3.md`) public or unlisted, then paste only its URL
here. Until then it is viewable at
https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/t3-demo.mp4.]

### Additional Deliverable Verification

- Evidence master: https://github.com/NectarLabsio/policywright/blob/main/evidence/EVIDENCE.md
- Walkthroughs: https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md
- Enforcement proof (testnet): https://github.com/NectarLabsio/policywright/blob/main/examples/live/2026-12-08/prove/README.md
- Smart account (testnet): https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D
- OZ review package: https://github.com/NectarLabsio/policywright/blob/main/docs/oz-review/README.md
- Mainnet runbook and run: https://github.com/NectarLabsio/policywright/blob/main/docs/mainnet-demo.md
- Mainnet smart account: https://stellar.expert/explorer/public/contract/CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU
- Mainnet spending_limit policy: https://stellar.expert/explorer/public/contract/CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG
- Threat model: https://github.com/NectarLabsio/policywright/blob/main/docs/THREAT-MODEL.md
- Coverage report: https://github.com/NectarLabsio/policywright/blob/main/docs/COVERAGE-REPORT.md
- CI: https://github.com/NectarLabsio/policywright/actions/workflows/ci.yml
- Reproduce locally: `git clone https://github.com/NectarLabsio/policywright && cd policywright && npm ci && npm test && npm run demo`
- Walkthrough recordings: https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-1-sep41-subscription.mp4 · https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-2-soroswap-bounded-delegation.mp4 · https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-3-blend-yield-claim.mp4

Testing (no account, no login, no credentials):

Policywright runs on the tester's machine: no hosted service, no login, no
API keys, no custodied secrets.

1. Clone https://github.com/NectarLabsio/policywright, then `npm ci`,
   `npm test` and `npm run demo` (offline).
2. Dry-run a walkthrough from its committed recording:
   `npm run cli -- simulate --input examples/live/2026-12-08/subscription/recorded.json --frequency-max 1 --frequency-window 600`
3. Read-only check of the rule installed on mainnet (no keys):
   `npm run cli -- verify --network mainnet --context-rule examples/live/2026-12-10/mainnet/context-rule.json --smart-account CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU --spending-limit-policy CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG`
   prints `verify ok — 1 context rule(s) match on-chain snapshot` (checked 2026-12-10).
   If the default mainnet RPC is slow, prefix it with
   `POLICYWRIGHT_MAINNET_RPC_URL=https://soroban-rpc.mainnet.stellar.gateway.fm`.
4. MCP: register the server per the README's "Agent quickstart".

Credentials: none. Installing a rule needs a tester-owned testnet key in a
local, gitignored `.env`; never share it. Generated contracts are
illustrative and unaudited — not for production deployment until
independently reviewed.

### Support Needed

Please introduce us to an OpenZeppelin accounts-package maintainer (the
`stellar-contracts` `packages/accounts` team) who can act as technical
reviewer. We posted a review package and two proposals on 2026-12-08 (a
comment on #858 and issue #1016) and would like a named contact to review the
generated FrequencyLimitPolicy and to discuss the call guard proposal.

### G Addresses

Policywright sponsors and creates no classic accounts. The CLI deploys an
OpenZeppelin smart-account contract signed by the user's own key. The two
mainnet keys of the D3.4 run, created for it: the owner (deployed the smart
account) and the delegate (signer on the installed rule).

GCTJ4C7GJQQOZAOW4BOLC3XYF66NWLMFTFKX6Y2LBX2VYZO6RWGACOTZ, GDVMI7OGGTXP7JC4FYJAJ6XXDF66T7RKR6MQGF6CAXR7TQ2KWZIPKWP3

### C Addresses

The mainnet smart account deployed with `policywright account:create`
(OpenZeppelin v0.7.3 wasm). The `spending_limit` policy it uses,
`CDB2CVES…`, is the Stellar Smart Account Kit's deployment, not ours, so it
is listed under Additional Deliverable Verification instead.

CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU

### Analytics / DappRadar

Leave empty: Policywright is a CLI, MCP server and agent skill that runs on
the user's machine; it has no dashboard and no dApp listing.

### Product Testing

| Field                                           | Answer                                                                                                   |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Which platform is your product live?            | Others (npm package: CLI, MCP server, agent skill)                                                       |
| Which Stellar wallet does your product support? | None / Other: the CLI signs with a local key from a gitignored `.env`; no browser wallet integration yet |
| Does your product need users to complete KYC?   | No                                                                                                       |
| Country or region                               | Global                                                                                                   |
| Link for testing                                | https://nectarlabs.io/policywright/                                                                      |

---

## URL check

Run on 2026-12-10, after the mainnet run, the npm publish, the release and
the D3.1 recordings, with `curl -sL -o /dev/null -w '%{http_code}'`, over
every URL cited above and in the Tranche 3 section of EVIDENCE.md.

| URL                                                                                                         | Status | Note                                                                                                       |
| ----------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| https://communityfund.stellar.org/project/policywright-j8x                                                  | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright                                                                | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/actions/runs/48524676774                                       | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/actions/workflows/ci.yml                                       | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/CHANGELOG.md                                         | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/COVERAGE-REPORT.md                              | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/FACTS.md                                        | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/THREAT-MODEL.md                                 | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/demo-script-t3.md                               | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/mainnet-demo.md                                 | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/oz-review/README.md                             | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/t3-state-audit.md                               | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md                          | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/blend-yield-claim.md               | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/sep41-subscription.md              | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/soroswap-bounded-delegation.md     | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/evidence/EVIDENCE.md                                 | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-1-sep41-subscription.mp4          | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-2-soroswap-bounded-delegation.mp4 | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-3-blend-yield-claim.mp4           | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/d3.1-narration.txt                     | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/evidence/demo/t3-demo.mp4                            | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/examples/live/2026-12-08/prove/README.md             | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/package.json                                         | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/blob/main/skills/policywright/SKILL.md                         | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/releases/tag/v1.0.0                                            | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/tree/main/examples/live/2026-12-08/mainnet-rehearsal           | 200    |                                                                                                            |
| https://github.com/NectarLabsio/policywright/tree/main/examples/live/2026-12-10/mainnet                     | 200    |                                                                                                            |
| https://github.com/OpenZeppelin/stellar-contracts/issues/1016                                               | 200    |                                                                                                            |
| https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286                        | 200    |                                                                                                            |
| https://github.com/kunal-drall/policywright                                                                 | 200    |                                                                                                            |
| https://github.com/stellar/stellar-docs/pull/3291                                                           | 200    |                                                                                                            |
| https://nectarlabs.io/policywright/                                                                         | 200    |                                                                                                            |
| https://soroban-rpc.mainnet.stellar.gateway.fm                                                              | 405    | JSON-RPC endpoint: accepts POST only, so a GET returns 405; it answered `getLatestLedger` the same day     |
| https://stellar.expert/explorer/public/contract/CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU    | 200    |                                                                                                            |
| https://stellar.expert/explorer/public/contract/CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG    | 200    |                                                                                                            |
| https://stellar.expert/explorer/public/tx/26eab980ef147615183b3cb9cee01f583709f18f1680e1ab23a04d4797ea63fd  | 200    |                                                                                                            |
| https://stellar.expert/explorer/public/tx/5809617a38d7fe9cf667f39419e633e5c410f7343a6a30285a07aee469627747  | 200    |                                                                                                            |
| https://stellar.expert/explorer/public/tx/a75c1be70b7e3d35ce910bfae41a1a641ef09a88a7ef014e7cdafd63fed65cdd  | 200    |                                                                                                            |
| https://stellar.expert/explorer/public/tx/d5619a7607ab306b158f679526025a32eb94b50e0b13ff3264bc0a4f1f2ab41c  | 200    |                                                                                                            |
| https://stellar.expert/explorer/public/tx/e050f63ed4b909fe7c444bbca6b4da9fd4bc728c2a27dd8a0fb5712d39ebf76b  | 200    |                                                                                                            |
| https://stellar.expert/explorer/public/tx/ed163450d58e7c3816bb81d8c7c14dd5383685d270a447e1ad78816ef1184094  | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D   | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/009280c8aea02577e77aab2fdbe35041c69882a3f415e27605232df6ce5c9789 | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/23d0f26bcab722e1717d8a7d3487fab489a875e15f74a527e9679541391110ef | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/3d4ce336235a89c4dc0e3932581e80524a1049237ef8b6487024747c5924d2a0 | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/49974aabebadc0e8d2b249fa39ab2f9b7f023308061b5b8bb4f25889ddb6a33c | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/78ac3fc13e899bd0698033a3c3bc11aa6f9cff189e9e4bd39bb25b63d677b512 | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/946f5c6751612db8080c2357c8bdc88954aee4e995aa5c5d2db90808b41f2fee | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/9d0fe195a9e8542244eab54029ffdb1e65c2735a9b7299e9c2153e4fe8f86214 | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/a287f5daab31ae8c276bab1352ddaf39e290daff36d9345886648c69783cecc1 | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/a32eeb7ba896ff945d1956f7d7842e0c266dc97fb67f13391ac4706846ab55b0 | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/c44665d8c29cc965011d679879019a8f5ed60478cb2574008a06115dad68537a | 200    |                                                                                                            |
| https://stellar.expert/explorer/testnet/tx/d330a0ac67c96e9ca1cad0f932b71e8d8f0e5298d9c2b8c46d11666fadb2774f | 200    |                                                                                                            |
| https://www.npmjs.com/package/policywright                                                                  | 403    | npmjs.com refuses scripted requests (403); `npm view policywright@1.0.0` returns 1.0.0, shasum `a4df86f6…` |
