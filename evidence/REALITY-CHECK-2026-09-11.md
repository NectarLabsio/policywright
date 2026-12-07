<!-- Ported verbatim (relative links unlinked) on 2026-12-08; see the note below. -->

# Reality check, 2026-09-11 (old line)

> **Provenance.** This audit was run on the line that diverged from this
> repository after the Tranche 1 merge (`547a35a`) and was reconciled into it on
> 2026-12-08 ([docs/RECONCILIATION-T3.md §0](../docs/RECONCILIATION-T3.md)).
> Every file path, commit hash and account in the body refers to that line as of
> its last commit `81078f4`, not to this tree. It is kept because its finding
> ids (R-1…R-17) are cited by the Tranche 3 plan, and because it found defects
> the Phase 4 reality check on this line ([REALITY-CHECK.md](REALITY-CHECK.md))
> did not. Links in the body were unlinked, since their targets do not exist
> here.
>
> **Status of each finding on this line (2026-12-08):**
>
> | Id   | Status here                                                                                               |
> | ---- | --------------------------------------------------------------------------------------------------------- |
> | R-1  | Ported: record warning `1143868`, synth DELTA notes `449e3ce`, permit reason `95eac21`                    |
> | R-2  | Superseded: this line's site pass; re-audited in the Tranche 3 site phase                                 |
> | R-3  | Ported `d8e80c0` (CLI exit 2 + MCP `deviations`)                                                          |
> | R-4  | Already present, stricter: every signer-less rule is blocked (`src/install/prepare.ts:215`)               |
> | R-5  | Re-implemented `8fb35f7`; reproduced live on this line's account first (`examples/live/2026-12-08/`)      |
> | R-6  | Triage in Phase 1 (`docs/CODE-REVIEW-T3.md`)                                                              |
> | R-7  | Triage in Phase 1                                                                                         |
> | R-8  | Not applicable: this line's MCP `simulate` always runs the built-in suite (no `standardScenarios` input)  |
> | R-9  | Not applicable as stated: this line ships no `install-testnet.sh`; the install path is triaged in Phase 1 |
> | R-10 | Open: the `WRONG_NETWORK` split is a Phase 1 fix                                                          |
> | R-11 | Open: evidence durability strategy in Tranche 3                                                           |
> | R-12 | Open: Tranche 3 Phase 4 (on-chain enforcement proof)                                                      |
> | R-13 | Open: Tranche 3 Phase 7 (production release)                                                              |
> | R-14 | Open: Tranche 3 Phase 7                                                                                   |
> | R-15 | Triage in Phase 1                                                                                         |
> | R-16 | Triage in Phase 1                                                                                         |
> | R-17 | Open: threat model (Tranche 3 Phase 3)                                                                    |

---

# Reality check — does it actually work, end to end, for someone who isn't us

An adversarial, real-usage audit. Unit tests do not count here: only clean
environments, real testnet transactions, and real consumption paths. The job was
to **find failures**, not to protect the green badge.

- **Run:** 2026-09-03 (scenarios 1, 2, 6 and the setup for 3) and 2026-09-11
  (re-verification, scenarios 2 and 4, the fixes). Both dates are given per
  finding because one of the findings is about things expiring between them.
- **Baseline:** `b4bde74`, branch `reality-check`.
- **Network:** Stellar testnet throughout. Nothing here touches mainnet.
- **Method:** where the script says _docs-only_, only the public README and
  <https://policywright.lemmalabs.space> were used; anything requiring knowledge
  not written there is a DOC-GAP even where the answer was known.

## Verdict

> **What provably works for a stranger today:** clone the repo and the offline
> half is real — `npm ci && npm run demo` runs green in a clean checkout with no
> key and no network, 223 tests pass, and both committed dry-run reports
> regenerate byte-identically. Point it at a contract it has never seen and the
> synthesis is genuinely general: scope is exactly the observed `(contract, fn)`
> pairs, the gross-outflow cap is arithmetically correct even for a token with
> no metadata, compose-vs-generate partitions sensibly, and no Blend or Soroswap
> assumption leaks. An agent can drive all four MCP tools from their
> descriptions alone.
>
> **What does not work yet:** the published documentation site is eight days
> stale and contradicts the repository — it still says the MCP server and skill
> do not exist, and 7 of 19 pages 404 — so a docs-only stranger concludes the
> two flagship Tranche 2 deliverables were never built. And the central claim
> is still unproven where it matters most: **no policy this project has ever
> installed has authorized or denied a single real operation on-chain.** Every
> transaction to date is a deploy or an `add_context_rule`. Scenario 3 is set up
> and blocked on one human signing step.

## Scorecard

| #   | Scenario                                 | Result                                                   |
| --- | ---------------------------------------- | -------------------------------------------------------- |
| 1   | Cold developer, golden flow, docs-only   | **PASS** (repo) / **FAIL** (published site)              |
| 2   | Novel flow — the generality test         | **PASS**, with 5 findings                                |
| 3   | The chain says no — on-chain enforcement | **BLOCKED**, honestly — awaiting the human signing step  |
| 4.1 | Scripted MCP client                      | **PASS**, 1 finding                                      |
| 4.2 | Unscripted agent session                 | **PREPARED** — human step, docs/reality-agent-session.md |
| 5   | Skill session                            | **PREPARED** — human step, docs/reality-skill-session.md |
| 6   | Hostile inputs                           | **5 of 7 PASS**, 2 findings                              |

---

## Scenario 1 — Cold developer, golden flow, docs-only

Clean temp directory, no repo state, no inherited environment.

```
$ git clone https://github.com/kunal-drall/policywright.git   # 1.8 s
$ cd policywright && npm ci                                    # 3.9 s, 280 packages
$ npm run demo
All 6 dry-run scenarios behaved as expected.
$ npm test
Test Files  10 passed (10)     Tests  215 passed (215)
```

No `.env` present, no network needed. Every command in the README's Quickstart,
Commands and Configuration sections ran as written, and both committed reports
regenerated **byte-identically**:

```
$ npm run cli -- simulate --input examples/live/recorded-claim-swap-fresh.json \
    | diff - examples/live/simulation-report.md          # identical
$ ... --constrain-arguments | diff - examples/live/simulation-report.constrained.md
                                                          # identical
```

**The repository half of Scenario 1 passes cleanly.** The failures are in what
is _published_.

### Packaging realism

`npm pack` produced `policywright-0.1.0.tgz` (642 kB, **161 files**, 3.0 MB
unpacked). Installed into a second clean directory as a dependency:

```
$ npm install ../policywright-0.1.0.tgz
$ node -e "import('policywright')"
IMPORT FAILED: ERR_MODULE_NOT_FOUND
```

`package.json` has no `main`, `exports`, `bin`, `files`, or `types`. The tarball
ships the entire repository — `site/` (29 files), `evidence/`, `docs/`,
`contracts/`, `test/`, `.github/`, `.env.example` — and **not** `dist/`, which is
gitignored. `tsx` is a devDependency and `scripts.cli` is `tsx src/cli.ts`, so a
consumer gets neither a runnable CLI nor an importable module.

Judged as the cold persona: **no page anywhere claims policywright is installable
as an npm package**, so this is not a broken promise. It does mean there is no
supported way to use the tool outside a git clone. Versioned packaging is
explicitly Tranche 3, so this is recorded as R-13 and parked, not fixed.

---

## Scenario 2 — Novel flow, the generality test

A contract pair policywright had never seen, built for this audit:
`examples/sample-vault/`.

|              |                                                                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bare-token` | SEP-41-shaped `transfer`/`mint`/`balance` with the CAP-67 three-topic transfer event, and deliberately **no** `symbol()`, `decimals()` or `name()` |
| `vault`      | `deposit(from, amount)` / `withdraw(to, amount)`; depends on the token _interface_, not the crate                                                  |

Nothing resembles the worked example: no swap, no route, no `path` argument, no
Blend, no Soroswap, and no metadata for the recorder to resolve.

### Deployed and executed on testnet

Built with the pinned toolchain (rustc 1.97.1, `soroban-sdk =26.1.0`,
stellar-cli 27.1.0) and deployed from the committed source by
`deploy-testnet.sh`:

|              |                                                                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bare-token` | [`CBST3R7VI2MR4CBTKZVQVFHNYTKNTPXGO2WF4TLF3H5ERYS5SQG72Q2W`](https://stellar.expert/explorer/testnet/contract/CBST3R7VI2MR4CBTKZVQVFHNYTKNTPXGO2WF4TLF3H5ERYS5SQG72Q2W)                |
| `vault`      | [`CAAAVEP6KRBT3NFHQTOVA6X75FAO7CDWWZL752UAHE6II7NIMW4XFZQ5`](https://stellar.expert/explorer/testnet/contract/CAAAVEP6KRBT3NFHQTOVA6X75FAO7CDWWZL752UAHE6II7NIMW4XFZQ5)                |
| Step 1       | [`50b12f19…abdad`](https://stellar.expert/explorer/testnet/tx/50b12f19d2c9a7389fb689477511faf325808d4d64e0cf512bda5cb4a48abdad) — `transfer(G…, vault, 500000000)`                     |
| Step 2       | [`171780ea…83db7`](https://stellar.expert/explorer/testnet/tx/171780ea12dd72016d91e66b3690f6dee9e56a3d15f463b8e2dddd2f08283db7) — `deposit(G…, 250000000)`, pulling a second 250000000 |

Gross outflow from the subject: **750000000** raw units.

### Judged as a skeptic

| Question                                                           | Answer                                                                                                                                              |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Is the scope exactly the observed `(contract, fn)` pairs?          | **Yes.** `transfer @ CBST3R7V…`, `deposit @ CAAAVEP6…` and nothing else.                                                                            |
| Is the cap on gross outflow correct for an asset with no metadata? | **Yes.** `spending_limit: 825000000` = 750000000 × 1.1, exact. The fallback is **explicit**, not garbage: `resolved: false` plus a named warning.   |
| Does compose-vs-generate partition sensibly?                       | **Yes, and protocol-independently.** Stock `spending_limit` composed onto the token rule; `FrequencyLimitPolicy` generated for the frequency bound. |
| Any hardcoded Blend/Soroswap assumption leaking?                   | **One, cosmetic** (R-7). The swap-path rule correctly stayed inert — no fabricated route scenario, no phantom argument constraint.                  |

The recorder's own warning, verbatim:

> `token metadata for CBST3R7V… could not be resolved; symbol falls back to the contract id and decimals to 7 (flagged resolved: false)`

**Scenario 2 passes.** The generality claim holds. The findings below are about
what the output _says_, not what it computes.

---

## Scenario 3 — The chain says no — **BLOCKED, honestly**

This is the product's core claim and the most valuable thing in this audit. It is
**set up and one human action from running**. It is not faked and not skipped.

### What is in place

| Piece            | State                                                                                                                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Smart account #2 | [`CCKEOCULIOKU6N2MADWOXHXPK6BIM2TT5AJTSCGXJ7PMQTTOP7QMC3H4`](https://stellar.expert/explorer/testnet/contract/CCKEOCULIOKU6N2MADWOXHXPK6BIM2TT5AJTSCGXJ7PMQTTOP7QMC3H4), deploy tx [`aa321f1f…8eb55`](https://stellar.expert/explorer/testnet/tx/aa321f1ff6b86ef1ffdcff7c767fb01e56a00d780b84a5e6bb538d3cf358eb55) |
| Provenance       | deployed from account #1's exact on-chain wasm hash `1815dda1…afde`, so the code is provably identical                                                                                                                                                                                                             |
| Signer           | `Delegated(GATUKCIM…KS3W)`, admin rule 0                                                                                                                                                                                                                                                                           |
| Funded           | 2,000,000,000 bare-token units                                                                                                                                                                                                                                                                                     |
| Artifact         | the Scenario 2 policy with real `--signer` and both deployed policy addresses; frequency deliberately tightened to **2 calls / 300 s** so leg (d) is testable in one sitting                                                                                                                                       |
| Install dry run  | `✓ simulation passed (enforcing, 2 auth entries)` for **both** rules                                                                                                                                                                                                                                               |
| Rules installed  | **none yet** — `get_context_rules_count` returns 1, the constructor's admin rule                                                                                                                                                                                                                                   |

### Why the deny legs are reachable — verified in the pinned crate

Read from `stellar-accounts` v0.7.2, not assumed:

- The account implements `ExecutionEntryPoint`, giving it
  `execute(target, target_fn, target_args)` (`smart_account/mod.rs:495-515`).
- `do_check_auth` requires `context_rule_ids.len() == auth_contexts.len()`,
  **aligned by index** (`storage.rs:462-475`) — a detail the existing
  single-context install path never exercises.
- Leg (c), out-of-scope, is gated by `get_validated_context_by_id`, which panics
  `UnvalidatedContext` on a context-type mismatch (`storage.rs:303-308`).
- Legs (b) and (d) are gated by the policy `enforce` loop at the end of
  `do_check_auth` (`storage.rs:513-521`).

So all four legs are genuinely runnable. Nothing about OZ semantics blocks them.

### What blocks it

**The human signing step.** Installation is deliberately not agent-driven
(code-first, deploy-second), so this session stopped at the boundary and did not
install. The runner is committed:

```bash
examples/sample-vault/install-scenario3.sh
```

`scripts/install-testnet.sh` **cannot** be used — see R-9.

A second, smaller gap: once installed, driving `execute` through the account
needs an `AuthPayload` with per-context rule ids. `src/install.ts` exports every
primitive required (`authDigest`, `buildAuthPayload`,
`buildDelegatedCheckAuthEntry`, `localFallbackSigner`) but only ever builds the
**single-context** case for `add_context_rule`. The multi-context caller is
perhaps 60 lines and does not exist in the repo. That is the honest scope of
what Tranche 3 must resolve, and it is smaller than the project's own notes
imply — `evidence/EVIDENCE.md:948-952` describes the machinery as absent when in
fact only the caller is.

### The standing claim this leaves unproven

**R-12 (BLOCKER).** Every on-chain transaction in this project is a deploy or an
`add_context_rule` management call. No installed policy has ever authorized or
denied a real operation. A reviewer asking "does this least-privilege policy
actually stop anything on-chain?" currently has **no evidence at all** — only
source argument and an offline harness. The repo states this
(`evidence/EVIDENCE.md:948-952`, `docs/smart-account-install.md:143-151`), so it
is disclosed rather than hidden, but it remains the single largest gap between
what the project claims and what it has shown.

---

## Scenario 4.1 — Scripted MCP client — **PASS**

A client written **from the tool descriptions and JSON Schemas only**, run from a
clean directory whose sole dependency is `@modelcontextprotocol/client@2.0.0`:
`examples/sample-vault/reality-check-mcp-client.mjs`.
It logs every point where the surface failed to say what to do, so the gap count
is a measurement rather than a judgement.

```
── 1. record ──  ok. output keys: schemaVersion, ok, source, network, rpcUrl,
                 recording, summary, warnings
── 2. synthesize ──  installable.asIs: false (4 violations, each naming its flag)
                 spend cap read from contextRule: 825000000
── 3. simulate ──  deviations: 0 | counts: {"permit":1,"deny":4,"flag":0}
── 4. verify ──  pass: false | rows: 2  ("not installed" — correct for account #2)

══ GAPS NEEDING SOURCE KNOWLEDGE: 1 ══
```

**The surface held up better than expected.** No source knowledge was needed to
chain the four tools: `record`'s output carries `recording`; `synthesize`'s
`contextRule` is exactly what `verify` takes as `artifact`; and the derived spend
cap was readable straight out of the emitted rules. `installable.asIs: false`
came back with per-field violations naming the precise flag to add — the single
most useful thing in the whole surface.

One real bug fell out, R-8 below, now fixed.

---

## Scenario 6 — Hostile inputs

Every case run for real against live testnet and mainnet RPC. Actionability
judged as the cold persona.

| Case                                        | Response                                                                                                                                                                                                                                          | Verdict                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| (a) garbage hash                            | `[BAD_INPUT] "not-a-hash-at-all" is not a 64-character hex transaction hash`                                                                                                                                                                      | **PASS** — names the value and the requirement                                   |
| (a2) hex, wrong length                      | same                                                                                                                                                                                                                                              | **PASS**                                                                         |
| (b) valid format, nonexistent               | `[TX_NOT_FOUND] … not found on testnet. Public RPC nodes only retain recent history (this node: ledgers 4350765–4471724, oldest closed 2026-08-26…, about 7 days); older transactions must be recorded from a saved capture or an archival node.` | **PASS** — the best message in the codebase: states the window and both remedies |
| (c) **mainnet hash on `--network testnet`** | **byte-identical to (b)**                                                                                                                                                                                                                         | **FAIL** → R-10                                                                  |
| (d) empty sequence                          | `[BAD_INPUT] record requires at least one transaction hash (or --from-simulation <file>): npm run record -- <txHash> [<txHash> ...]`                                                                                                              | **PASS** — includes the corrected invocation                                     |
| (e) duplicate hashes                        | `[BAD_INPUT] duplicate transaction hashes given; each hash records once`                                                                                                                                                                          | **PASS**                                                                         |
| (f) **`--account` with zero involvement**   | exit 0, no error, **no warning**, `flows: []`                                                                                                                                                                                                     | **FAIL** → R-1, the worst finding in this audit                                  |

---

## Findings

Severity: **BLOCKER** (core claim false) / **BUG** / **DOC-GAP** /
**UX-FRICTION** / **DESIGN-QUESTION** (park for T3).

| #    | Sev             | Finding                                                                     | Status                                  |
| ---- | --------------- | --------------------------------------------------------------------------- | --------------------------------------- |
| R-1  | BLOCKER         | A wrong `--account` silently produces an **uncapped** authorization         | **Fixed** `b13b8e4` `cf05410` `5c17211` |
| R-2  | BLOCKER         | The published docs site contradicts the repo; 7 of 19 pages 404             | **Open** → Prompt 6                     |
| R-3  | BUG             | `simulate` dropped the harness's own deviation detection                    | **Fixed** `0d64921`                     |
| R-4  | BUG             | A signer-less rule cleared the install gate with `✓ simulation passed`      | **Fixed** `57ee2d3`                     |
| R-5  | BUG             | `verify` reported PASS for rules whose `valid_until` had passed             | **Fixed** `7a5dc17`                     |
| R-6  | BUG             | Unresolved-token amounts rendered at an assumed 7 decimals                  | **Open** → Prompt 6                     |
| R-7  | UX-FRICTION     | The probe token is listed in reports that never used it                     | **Open** → Prompt 6                     |
| R-8  | BUG             | `simulate` with `standardScenarios: false` returned a vacuous "reviewed"    | **Fixed** `a3cfc87`                     |
| R-9  | BUG             | `install-testnet.sh` silently aims a stranger's key at the author's account | **Open** → Prompt 6                     |
| R-10 | UX-FRICTION     | A wrong-network hash is indistinguishable from a retention-expired one      | **Open** → Prompt 6                     |
| R-11 | BLOCKER         | Evidence transactions evaporate from RPC retention in ~7 days               | **Open** → T3                           |
| R-12 | BLOCKER         | No installed policy has ever authorized or denied anything on-chain         | **Open** → Scenario 3 / T3              |
| R-13 | DESIGN-QUESTION | No supported way to consume policywright outside a git clone                | **Parked** → T3                         |
| R-14 | UX-FRICTION     | `.mcp.json` is cwd-relative; no npx entry point for a non-cloner            | **Parked** → T3                         |
| R-15 | UX-FRICTION     | `deploy-account.sh` overwrites committed evidence                           | **Open** → Prompt 6                     |
| R-16 | DOC-GAP         | Undeclared prerequisites; README states none at all                         | **Open** → Prompt 6                     |
| R-17 | DESIGN-QUESTION | The skill's install refusal is behavioural, not structural                  | **Parked** → T3                         |

### R-1 — BLOCKER — a wrong `--account` silently produces an uncapped grant

The single likeliest stranger mistake, with the worst possible failure mode.
Reproduced end to end on the live flow:

```
$ npm run record -- <h1> <h2> --account GAAAAAAA…AWHF --network testnet
exit 0   flows: []   warnings: []

$ npm run cli -- synth --input …
Policies (1)
  - frequency-limit: <= 5 call(s) per 86400s          ← no spend cap at all

$ npm run cli -- simulate --input …
| replay recorded flow | ✅ permit | … | within scope, lifetime, argument,
                                          spend cap, and frequency limits |
```

Three failures compounding. The recorder said nothing. Synthesis derives caps
from observed outflow, so zero flows meant **no cap** — an unbounded delegation.
And the permit row _named a spend cap that did not exist_, while the "over the
spend cap" scenario was silently omitted, leaving `deviations: 0` — the very
value the MCP tool description and the skill define as the review gate. The
guardrail blessed an uncapped grant.

Choosing the wrong subject is not exotic: the tool's own help says smart-account
flows usually act through a `C…` address rather than the transaction source, so
the user is explicitly invited to choose, with no feedback when they choose
wrong.

**Fixed** in three places — the recorder now names the addresses that _did_ move
value and states that no cap can be derived; the spec carries a warning and the
artifact a `DELTA:` note; and the permit reason enumerates only the checks that
exist, appending "(no spend cap was derived — value is not limited)".

### R-2 — BLOCKER — the published site contradicts the repository

Measured 2026-09-03 and **again unchanged on 2026-09-11**:

| Path                                |                                                                                                |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| `/reference/skill/`                 | **404**                                                                                        |
| `/reference/smart-account-install/` | **404**                                                                                        |
| `/reference/dry-run-harness/`       | **404**                                                                                        |
| `/use-cases/*` (all four)           | **404**                                                                                        |
| `/reference/mcp-tools/`             | renders "**Status: Planned**"                                                                  |
| `/`                                 | "There is no MCP server, Claude skill, or wallet integration yet"                              |
| `/`                                 | still carries the mainnet "Circle-issued USDC" promise `docs/site-delta.md` ruled inadmissible |

7 of 19 pages absent. A docs-only persona reads the site as authoritative — the
README links to it and it is the URL on the SCF submission — and concludes D2.1
and D2.2 do not exist. Redeploy is a manual `vercel --prod`, so it will not
self-heal: eight days passed between the two measurements with no change.

**Not fixed here** — deploying the public site is outside an audit's remit and
needs the maintainer's Vercel credentials. It is the highest-priority item
handed to Prompt 6.

### R-3 — BUG — `simulate` dropped its own deviation detection

`evaluateScenarios` checks every scenario against the decision it should reach.
`demo` fails on a mismatch; `simulate` printed the table and discarded them. The
"unseen function" scenario hardcodes `set_admin` (`simulate.ts:368`), so a
recording that _contains_ `set_admin` produced:

```
| call to an unseen function | ✅ permit (permit) | — | within scope, … |
```

a self-contradicting row, exit 0, no remark — while internally
`deviations: 1` with full detail. **Fixed**: `simulate` now prints the
mismatches and exits 2.

### R-4 — BUG — a signer-less artifact cleared the install gate

`install --dry-run` printed `✓ simulation passed` **twice** for an artifact
whose own synth summary says `signers: (none supplied — not installable
as-is)`. The zero-signer guard only covered `stock:spending_limit`, so a rule
carrying just the generated `FrequencyLimitPolicy` passed.

This is worse than a dead rule. OZ defers signer matching to `enforce` whenever
a rule has policies (`storage.rs:316-321`), and the emitted
`FrequencyLimitPolicy` ignores `authenticated_signers` **by design** ("policy-only
context rules must stay usable", `lib.rs:38-39`). So the rule authorizes an
`AuthPayload` with an **empty signers map** — no signature at all, bounded only
by a rate limit. A stranger trusting two green ticks over one summary line would
install it.

Established by source reading plus the gate's observable behaviour; **not**
proven on-chain, because that needs Scenario 3's blocked leg. **Fixed**: the gate
refuses any signer-less rule carrying policies. Verified against account #2 —
refused signer-less, still passes with `--signer`.

### R-5 — BUG — `verify` passed expired rules

The docs promise "after expiry the valid_until rows fail (pass: false)". They
did not. With an install log — the branch the documented flow always takes — the
check was equality against the logged value, ignoring expiry. Demonstrated live
on 2026-09-11 against rules 4-6, which lapsed at ledger 4588890:

```
# policywright verify — PASS        (read at ledger 4609635)
| pw:claim | valid_until | 4588890 (install log) | 4588890 | ✅ |
```

`verify` is the **one on-chain command the docs invite a stranger to run**, so it
was the most likely thing to mislead one. **Fixed**: expiry fails every branch
and the actual column reads `4588890 — EXPIRED at ledger 4609635`.

### R-6 — BUG — assumed decimals in the approval surface — **open**

A token with no `decimals()` falls back to 7, and every human-readable amount is
rendered on that assumption. The install parameter is correct
(`spending_limit: 825000000`); the _rendering_ is a guess:

```
| over the spend cap | ⛔ deny | … | outflow of 82.5000001 CBST3R7V… exceeds
                                     the 82.5 cap per 86400s |
```

The `(unresolved)` marker appears in the summary lines above the table but not
in the deny row a reviewer reads. If the token really has 2 decimals, the human
approved a figure five orders of magnitude off. Not fixed: the right fix is a
rendering decision (refuse to scale unresolved amounts, or mark every rendered
figure) that touches the committed golden reports, and it belongs with Prompt 6's
truthfulness pass rather than being slipped in here.

### R-7 — UX-FRICTION — the probe token appears in reports that never used it — **open**

Every report's Tokens legend lists the probe token with its provenance blurb,
including on flows with no swap and no XLM:

```
- XLM = CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC — native XLM
  Stellar Asset Contract on testnet, derived from the network passphrase
```

That legend sits under a report about a vault flow containing no XLM at all. It
is the closest thing to a Blend/Soroswap assumption leaking into a foreign flow —
cosmetic, but it reads as if XLM were in scope.

### R-9 — BUG — `install-testnet.sh` aims a stranger's key at the author's account — **open**

The script reads the account from the committed
`examples/live/testnet/account.json` and never passes `--admin-signer`, so the
CLI defaults it to the local key. A stranger who creates their own `.env` and
follows the docs installs into **`CBQ6H7IL…QHDT`**, whose rule 0 signer is the
author's key. It fails late with OZ `UnauthorizedSigner 3016`, pointing at
someone else's contract. `account.json` records `adminSigners` correctly — the
installer just never reads it. Confirmed by reading; this is why Scenario 3 ships
its own runner.

### R-10 — UX-FRICTION — wrong network is indistinguishable from expired — **open**

A real mainnet hash passed with `--network testnet` produces a message
byte-identical to the retention-expired one, differing only in the network name
and ledger window. It ends "Also check the hash is on the right network" — a
hedge, not a diagnosis. The two fixes are entirely different (change a flag vs.
find an archival node), and the recorder has everything it needs to probe.

### R-11 — BLOCKER — the evidence evaporates in about seven days — **open, T3**

Demonstrated on this audit's _own_ evidence. The Scenario 2 transactions were
created 2026-09-03; on 2026-09-11 both returned:

```
c824c2b5… -> NOT_FOUND (oldestLedger 4488393)
960ec3c5… -> NOT_FOUND (oldestLedger 4488394)
```

Eight days. The contracts survived; the proof did not. This is exactly how the
entire Tranche 1 evidence trail already vanished, and rules 4-6 expired in the
same window (R-5). The scenario had to be re-deployed and re-run to produce
citable hashes — which will themselves be gone by roughly 2026-09-18.

Any tranche review arriving more than a week after a deliverable lands sees dead
links rather than proof. This is structural, not a bug: it needs an archival
strategy (committed raw captures for every cited hash, an archival node, or
citing ledger entries rather than transactions). Parked for T3 as the highest-
priority evidence-integrity item.

### R-15 / R-16 — open

`scripts/deploy-account.sh` unconditionally overwrites
`examples/live/testnet/account.json` — a committed file every other script and
doc treats as the pointer to the live account — and appends to
`evidence/EVIDENCE.md`. A stranger's first documented on-chain action destroys
the repo's own record of the live account. No prompt, no backup, no `--out`.

The README states **no prerequisites at all** and the site states only Node ≥ 22.
The documented commands additionally need git, a POSIX shell, python3
(`install-testnet.sh`), a funded testnet key in a gitignored `.env`, Rust 1.97.1
with `wasm32v1-none`, stellar-cli 27.1.0, and the Claude Code CLI. There is no
`engine-strict`, so a Node 20 user gets a warning and an opaque failure later.

---

## Fixes applied this session

Each its own commit, on branch `reality-check`. All CI gates green after every
one: 223 tests, lint, `format:check`, `typecheck`, `npm run demo`, the MCP schema
drift check, and every committed golden-file diff (both dry-run reports, the
side-by-side artifacts, the demo-script artifact) reproduce unchanged.

| Commit    | Fix                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------- |
| `b13b8e4` | `fix(record)`: warn when the subject took part in no movement, naming who did                             |
| `cf05410` | `fix(synth)`: state what the authorization does **not** constrain — no spend cap, unconstrained arguments |
| `5c17211` | `fix(simulate)`: name only the checks a permit actually passed                                            |
| `0d64921` | `fix(cli)`: surface dry-run deviations instead of dropping them; exit 2                                   |
| `a3cfc87` | `fix(mcp)`: refuse a simulate run that evaluates no scenarios                                             |
| `57ee2d3` | `fix(install)`: refuse a rule that has policies but no signers                                            |
| `7a5dc17` | `fix(verify)`: fail a rule whose `valid_until` has passed                                                 |

Supporting commits: `ea0de31` (the sample-vault fixture), `112f80f` (its live
recording), `ca7e9e7` (the scripted MCP client), `215c5ea` (the two session
docs), `22f16be` (the dry run and artifacts), `2d0069c` (lint scope).

Every fix carries a regression test. Notably, **none of these failures were
visible to the 215-test suite** — each needed either a foreign contract, a wrong
subject, a real clock, or a hostile input, and the suite had no case of any kind.

---

## Handed to Prompt 6 (truthfulness pass)

1. **R-2** — the published site contradicts the repo. Highest priority: it is
   the public face of the submission and it says the flagship deliverables do
   not exist. Needs a `vercel --prod`, then re-verification of all 19 pages.
2. **R-6** — decide the rendering rule for unresolved-decimals amounts, then
   regenerate the committed reports.
3. **R-7** — drop the probe token from legends where no scenario used it.
4. **R-9** — `install-testnet.sh` must take an account argument, or read
   `adminSigners` from `account.json` and refuse a mismatch.
5. **R-10** — probe the other network before reporting `TX_NOT_FOUND`, or say
   plainly that the two causes are indistinguishable.
6. **R-15** — `deploy-account.sh` must not overwrite committed evidence.
7. **R-16** — state the real prerequisites in the README and on the site.
8. **Claim audit** — `evidence/EVIDENCE.md:948-952` describes the enforcement
   machinery as absent; Scenario 3 found only the multi-context _caller_ is
   missing. Correct the characterisation.

## Handed to T3 (`docs/T3-NOTES.md`)

- **R-12** — execute through a smart account and prove permit/deny on-chain.
  Scenario 3 is set up; the remaining work is the multi-context `AuthPayload`
  caller.
- **R-11** — an evidence-archival strategy that survives the ~7-day retention
  window.
- **R-13 / R-14** — versioned packaging: `main`/`exports`/`bin`/`files`, a
  published `dist/`, and an npx-able MCP entry point.
- **R-17** — make the skill's install refusal structural rather than
  behavioural.

## Reproducing this audit

```bash
# Scenario 1 — cold clone
git clone https://github.com/kunal-drall/policywright.git && cd policywright
npm ci && npm run demo && npm test

# Scenario 2 — the novel flow
examples/sample-vault/deploy-testnet.sh      # needs .env, testnet only
examples/sample-vault/run-flow.sh            # prints two fresh hashes
npm run record -- <h1> <h2> --account <G…> --network testnet > rec.json
npm run cli -- synth --input rec.json && npm run cli -- simulate --input rec.json

# Scenario 3 — the human signing step
examples/sample-vault/install-scenario3.sh

# Scenario 4.1 — the scripted MCP client (from a clean directory)
mkdir /tmp/pw-client && cd /tmp/pw-client && npm init -y && npm pkg set type=module
npm i @modelcontextprotocol/client@2.0.0
PW_ROOT=/path/to/policywright node /path/to/reality-check-mcp-client.mjs <h1> <h2> <G…> <C…>
```

Hashes cited here will fall out of RPC retention around 2026-09-18 — R-11.
Re-run `run-flow.sh` for fresh ones.
