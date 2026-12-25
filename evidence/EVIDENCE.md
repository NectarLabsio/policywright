# EVIDENCE

What has been delivered → how a reviewer verifies it independently → the exact
links, paths, and hashes.

Every row is checkable without trusting this document. Where a claim cannot be
verified from the repository, it says so instead of claiming completion.

**Scope note.** Tranche 1 (D1.1–D1.4) delivered 2026-08-03. Tranche 2
(D2.1–D2.5) shipped on branch `cursor/t2-complete-production-93d7`
(2026-09-16). Tranche 3 (D3.1–D3.5) is in [its own section](#tranche-3--d31d35),
with each human step marked as a blocker. Since D1.3 a generated
frequency-limit policy is on testnet; since D2.5 a smart account holds
installed rules (see [Deployment log](#deployment-log)). Fixture addresses
remain synthetic ([FACTS.md §5](../docs/FACTS.md)).

**Repository move.** Tranches 1 and 2 were built on
`github.com/kunal-drall/policywright`, and their sections below keep the links
and CI runs from that line. The canonical repository is now
<https://github.com/NectarLabsio/policywright>; the old line is kept as the
branch `old-main` ([RECONCILIATION-T3.md](../docs/RECONCILIATION-T3.md) §0).

**Award provenance (verbatim):** Built in response to the SCF 'OZ accounts
policy builder' RFP (Q2 2026), funded in round SCF #44 as the awarded
submission 'Record-to-Policy MCP + Agent skill.'

**Where the completion criteria come from.** The public SCF project page
([SCF #44 — "Record-to-Policy MCP + Agent skill"](https://communityfund.stellar.org/project/policywright-j8x),
re-checked 2026-09-16) shows the award but does not expose per-deliverable
completion criteria. The "Criterion" line under each D1.x / D2.x therefore
quotes the funded tranche plan as recorded in this repository (the
deliverable list in the [README](../README.md#deliverables) and
[roadmap](https://policywright.lemmalabs.space/roadmap/)) — it is not a quote
of hidden portal text.

Last updated 2026-12-25.

---

## How to verify everything at once

```bash
git clone https://github.com/NectarLabsio/policywright && cd policywright
npm ci
npm run lint && npm run format:check && npm run typecheck && npm test && npm run demo
(cd contracts && cargo test --locked)   # Rust policy crate; toolchain per contracts/rust-toolchain.toml
```

`npm run demo` is a self-checking smoke test: it asserts each dry-run scenario
matches its expected decision and exits non-zero on any deviation. It requires no
network access and no secrets. CI runs exactly this sequence on every push to
`main` ([ci.yml](../.github/workflows/ci.yml),
[runs](https://github.com/NectarLabsio/policywright/actions/workflows/ci.yml)).
The Tranche 1 and 2 sections cite manually dispatched runs from the old
repository, which was a GitHub fork (see the D1.2 CI-trigger note).

---

## Delivered

### D1 — Recording layer

**Delivered.** A `RecordedTx` can be produced from the committed offline fixture
or from a live Soroban RPC node by transaction hash.

| Verify                                     | How                                                                                      |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Offline path                               | `npm run cli -- synth` — reads [fixtures/recorded-tx.json](../fixtures/recorded-tx.json) |
| Live path exists and is typed              | [src/sources/rpc.ts](../src/sources/rpc.ts)                                              |
| Live path shape (SAC metadata, `resolved`) | [src/types.ts](../src/types.ts) `TokenRef.resolved`                                      |

~~**Honest limits.** The live path is not exercised by the demo or the test
suite … The simulated-transaction recording path in the T1 plan is not
built.~~ **Superseded by D1.1 below** (2026-08-03): the decoders are now
exercised network-free against committed raw captures of real testnet
transactions, and the simulated path is built and fixture-tested.

The fixture's addresses are well-formed but synthetic; its `hash` is a synthetic
64-hex-character placeholder. Both facts are recorded in
[FACTS.md §5](../docs/FACTS.md) and stated in the fixture's own `note` field.

### D1.1 — Hardened recording layer (multi-hash, simulated path, typed errors)

**Criterion (T1 plan):** "Recording layer (live + simulated)."

**Delivered 2026-08-03.** The CLI ingests a real testnet Blend-claim → swap
transaction sequence by hash and outputs one structured, merged `RecordedTx`.

The exact command that produced the committed output, run against the live
public testnet RPC:

```bash
npm run record -- \
  acf256a0688e7f9c36520f4fc20cfa924d1b2e593033d85b0e443ce770b2d452 \
  2dcff6618ff12fb629700cab627b3870afa3f0dd000becf88b2eb7826d0b2c1b \
  --network testnet \
  --account CCW6R5ZKEIJJ75YT54TEHMRUYTP4XQGUI6H63EE3W65H4P4FAUICXP3Q \
  > examples/live/recorded-claim-swap.json
```

| Item                                                                 | Value                                                                                                                                                                                              |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claim tx (Blend TestnetV2 pool `claim` event, via wrapper `harvest`) | `acf256a0688e7f9c36520f4fc20cfa924d1b2e593033d85b0e443ce770b2d452` — [stellar.expert](https://stellar.expert/explorer/testnet/tx/acf256a0688e7f9c36520f4fc20cfa924d1b2e593033d85b0e443ce770b2d452) |
| Swap tx (Soroswap router `swap_exact_tokens_for_tokens`)             | `2dcff6618ff12fb629700cab627b3870afa3f0dd000becf88b2eb7826d0b2c1b` — [stellar.expert](https://stellar.expert/explorer/testnet/tx/2dcff6618ff12fb629700cab627b3870afa3f0dd000becf88b2eb7826d0b2c1b) |
| Committed output                                                     | [examples/live/recorded-claim-swap.json](../examples/live/recorded-claim-swap.json)                                                                                                                |
| Raw captures (ground truth)                                          | [examples/live/](../examples/live/) `<hash>.json` — verbatim `getTransaction` exchanges                                                                                                            |

**Subject choice, stated plainly.** These are third-party transactions (the
user's own claim→swap flow has not been executed yet — FACTS §3.1). The swap's
economic actor is the smart-wallet contract account `CCW6R5ZK…` (it authorizes
via `__check_auth` and both transfer events name it), so `--account` uses it;
the claim moved 0 tokens (the only claim in the retention window), so it
contributes calls but no flows. When the human runs their own flow with one
`G...` account, the identical command applies with that account.

**Movement reconciliation** (spot-check of every amount against the raw
events; also asserted exactly in the test suite):

| Flow in `recorded-claim-swap.json`     | Raw event it reconciles against                                          |
| -------------------------------------- | ------------------------------------------------------------------------ |
| `out 10000000` of `CDLZFC3S…` (native) | `2dcff6…` ev[0]: SAC `transfer` `CCW6R5ZK… → pair`, data `i128 10000000` |
| `in 308600` of `CB3TLW74…`             | `2dcff6…` ev[1]: token `transfer` `pair → CCW6R5ZK…`, data `i128 308600` |
| (no claim flows)                       | `acf256…` emits zero token-movement events (claimed amount was 0)        |

**What D1.1 added**, each verifiable in the named file:

| Capability                                                                                                                                                                              | Evidence                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Multi-hash sequence recording, merged in ledger-close-time order, per-invocation `sourceHash`                                                                                           | [src/sources/rpc.ts](../src/sources/rpc.ts), [src/sources/decode.ts](../src/sources/decode.ts); order test in [test/recorder.test.ts](../test/recorder.test.ts)                                                                                              |
| Decoders rewritten to the FACTS §3 protocol-27 shapes: fee-bump envelopes, authorization-entry trees, both `transfer` topic shapes, CAP-67 muxed map data, SAC `mint`/`burn`/`clawback` | [src/sources/decode.ts](../src/sources/decode.ts); every decoder runs against the committed captures in [test/recorder.test.ts](../test/recorder.test.ts) — no network                                                                                       |
| Explicit `--account <G\|C>` subject (the tx source is often NOT the economic actor — RECONCILIATION row 27)                                                                             | [src/sources/rpc.ts](../src/sources/rpc.ts); default-subject warning test                                                                                                                                                                                    |
| Simulated-path ingestion: `record --from-simulation <file>` → `RecordedTx` with `source: "simulation"`                                                                                  | [src/sources/simulation.ts](../src/sources/simulation.ts); committed real exchange [examples/live/simulated-soroswap-swap.json](../examples/live/simulated-soroswap-swap.json) captured by [scripts/capture-simulation.ts](../scripts/capture-simulation.ts) |
| Typed error taxonomy `BAD_INPUT` / `TX_NOT_FOUND` (with retention explanation) / `NETWORK` / `DECODE_FAILED` (naming the XDR section); no silent catches                                | [src/sources/errors.ts](../src/sources/errors.ts); taxonomy tests                                                                                                                                                                                            |
| Unresolved token metadata falls back to the FULL contract id + `resolved: false` + a warning — never a sliced pseudo-symbol                                                             | [src/sources/decode.ts](../src/sources/decode.ts) `fallbackToken`; fallback test                                                                                                                                                                             |
| `@stellar/stellar-sdk` pinned exact `15.1.0` per FACTS §1.1                                                                                                                             | [package.json](../package.json)                                                                                                                                                                                                                              |

**Honest limits.** (1) The two real hashes were ~4–6 h from leaving the ~7-day
RPC retention window at delivery time; after expiry the live command above
returns `TX_NOT_FOUND` (with exactly that explanation) and the committed raw
captures + tests are the reproduction path — the explorer links keep working.
(2) The `acf256…` claim is _nested_ (top-level fn is `harvest` on a wrapper):
its authorization tree carries no sub-invocations, so the pool-level `claim`
is visible in the recording's events/flows but not as a scoped call —
documented in RECONCILIATION row 20 as a T1 limitation. (3) Recording a
FAILED transaction is rejected as `BAD_INPUT` by design.

### D1.2 — Installable OZ context rules with composed stock-policy params

**Criterion (T1 plan):** "Least-privilege synthesizer (scope + composed
policies + minimal permission)."

**Delivered 2026-08-03.** The synthesizer consumes the merged multi-transaction
`RecordedTx` sequence and emits `context-rule.json`: installable OpenZeppelin
context rules using the REAL v0.7.2 install shapes — one `CallContract` rule
per called contract, plus a rule for the token whose direct `transfer` the
subject authorized inside the swap, which is where the stock `spending_limit`
composes with its real parameters.

The committed artifact from the real recorded sequence, and the exact command
that produces it (offline — the input is the committed D1.1 recorder output):

```bash
npm run cli -- synth --input examples/live/recorded-claim-swap.json
# committed: examples/live/context-rule.json
```

| Item                                | Value                                                                                                                                                                                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Committed emitted artifact          | [examples/live/context-rule.json](../examples/live/context-rule.json) (schema: [docs/context-rule-schema.md](../docs/context-rule-schema.md), `schemaVersion: 1`)                                                                                                              |
| Its source recording                | [examples/live/recorded-claim-swap.json](../examples/live/recorded-claim-swap.json) — both original tx hashes are carried in the artifact's `source.sourceHashes`                                                                                                              |
| Stock params emitted                | `stock:spending_limit { spending_limit: "11000000", period_ledgers: 17280 }` on the `CallContract(native XLM SAC)` rule — 11000000 = ceil(observed gross out 10000000 × 1.1); 17280 ledgers = the configured 86400 s window at ~5 s/ledger, equal to OZ's own `DAY_IN_LEDGERS` |
| Verified install surface it targets | `add_context_rule(context_type, name, valid_until, signers, policies: Map<Address, Val>)` — [FACTS.md §2.5](../docs/FACTS.md)                                                                                                                                                  |

**Field-by-field cross-check against the OZ source** (every citation is at tag
`v0.7.2`, commit `a9c4216…`, re-verified against a fresh clone on 2026-08-03):

| Emitted                                 | OZ source it satisfies                                                                                                 |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `spending_limit` (i128, decimal string) | `SpendingLimitAccountParams.spending_limit: i128` — `spending_limit.rs:88-94`; positive, so passes `:380-382`          |
| `period_ledgers` (u32, > 0)             | `SpendingLimitAccountParams.period_ledgers: u32` — `spending_limit.rs:88-94`; nonzero, so passes `:380-382`            |
| Rule type `CallContract`                | install panics `OnlyCallContractAllowed` otherwise — `spending_limit.rs:376-378`                                       |
| Bound only to a `transfer` context      | `enforce` meters only `fn_name == "transfer"`, amount at `args[2]`; anything else panics — `spending_limit.rs:222-294` |
| Rule names ≤ 20 bytes                   | `MAX_NAME_SIZE = 20` bytes — `smart_account/mod.rs:522-530`                                                            |
| ≥ 1 policy per emitted rule             | rules must carry a signer or policy — `smart_account/mod.rs:20-21`                                                     |
| `valid_until` as ledger sequence        | compared against `e.ledger().sequence()` — `storage.rs:282`                                                            |

This cross-check is **committed as a CI-run test**, not just asserted here:
`test/oz-context-rules.test.ts` → _"committed examples/live/context-rule.json
satisfies the OZ install signature"_ validates the artifact file itself.

**CI run for this deliverable:**
[run 30765581963](https://github.com/kunal-drall/policywright/actions/runs/30765581963)
— all jobs green (`build`: lint → format → typecheck → 86 tests → demo;
`site`: docs build) on commit `e30c468`.

**Honest limit (CI trigger).** This repository is a GitHub fork, and GitHub
does not fire push-triggered workflows on forks until workflows are enabled
from the repo's Actions tab — which is why no CI runs existed before D1.2
despite the workflow being configured. `workflow_dispatch` was added to
[ci.yml](../.github/workflows/ci.yml) and the runs above were dispatched
manually; enabling workflows in the Actions tab UI makes every future push
run automatically. (This session also fixed the docs-site lockfile, which
was missing the wasm-runtime chain npm drops from macOS-generated locks —
the first real CI runs caught it immediately.)

**Why a token rule exists at all** (the load-bearing verified fact):
`__check_auth` receives one `Context` per `require_auth` call, so the nested
XLM `transfer` the subject authorized inside the router swap needs its own
matching rule — and that rule is the only place the stock spending limit can
meter the outflow ([FACTS.md §2.5](../docs/FACTS.md)).

**Deltas recorded, not papered over.** Where the stock primitive cannot express
what was observed, the artifact says so in `notes` instead of emitting
parameters the real contract would reject: the fixture-derived artifact
([examples/context-rule.json](../examples/context-rule.json)) records its BLND
cap as a `DELTA` note because the fixture carries no authorization trees;
seconds→ledgers conversions and the install-time `valid_until` recomputation
obligation are stated in every artifact.

**Tests** (all network-free; `npm test`, wired into CI like everything else):
28 in [test/oz-context-rules.test.ts](../test/oz-context-rules.test.ts) —
`secsToLedgers` conversion (day → exactly 17280; ceil rounding), per-contract
rule split and fn dedup, token-rule derivation from the authorization tree,
real-param composition (`spending_limit`/`period_ledgers` exact values),
gross-vs-net regression at the OZ-binding level, inflow-only assets get no
rule and no cap, DELTA note instead of rejectable params, no token rules
without a subject, `validUntilLedger` computation and null + compute-at-install
note, 20-byte name cap with multibyte symbols, deterministic name
disambiguation, schema version, the merged two-hash live sequence end-to-end,
and the committed-artifact install-signature validation above. The
gross-vs-net, inflow-only, exact-scope, and >5-policy warning regressions also
remain in [test/synthesizer.test.ts](../test/synthesizer.test.ts).

### D1.3 — Generated policy compiled, tested, and deployed to testnet

**Criterion (T1 plan):** "Generated-policy compile + testnet deploy."

**Delivered 2026-08-03.** The generated `FrequencyLimitPolicy` exists as a
compiled Rust crate implementing the real OpenZeppelin `Policy` trait, its
wasm builds reproducibly, and one instance is deployed on testnet with the
on-chain wasm hash verified equal to the local build.

| Item                   | Value                                                                                                                                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Crate                  | [contracts/frequency-limit-policy](../contracts/frequency-limit-policy) — `stellar-accounts = "=0.7.2"`, `soroban-sdk = "=26.1.0"`, toolchain pinned in [rust-toolchain.toml](../contracts/rust-toolchain.toml)                                                                |
| Rust tests             | 25 (`cd contracts && cargo test --locked`): window rollover both sides of the boundary, count limit, per-(account, rule) isolation in both directions, uninstall lifecycle + fresh reinstall, install/uninstall/enforce auth guards, install-param guards, genesis-edge window |
| Emitter equality       | `renderFrequencyLimitPolicy` output is byte-identical to the crate source — locked in CI by [test/rust-policy.test.ts](../test/rust-policy.test.ts)                                                                                                                            |
| Reproducible build     | Two clean builds → identical SHA-256 `42227f2b6150c95a7084bb7c5ff2e7a40793eae39bf0c5dc95bd752d18ee6eed` (12,639 bytes; exact command in [FACTS.md §1.5](../docs/FACTS.md))                                                                                                     |
| **Contract ID**        | [`CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP`](https://stellar.expert/explorer/testnet/contract/CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP)                                                                                                        |
| Wasm upload tx         | [`5ac3320d…c082e2c`](https://stellar.expert/explorer/testnet/tx/5ac3320d84e3b2952d641f159e497a76b76c0aca74162dbcf901ecb39c082e2c) (submitted by the first script run — see the honest limits below)                                                                            |
| Deploy tx              | [`35ddaeaa…236af0`](https://stellar.expert/explorer/testnet/tx/35ddaeaa935af7233dbee577942edfcea2abda1ab12c1cd37d51b4c432236af0)                                                                                                                                               |
| Deployer               | `GATUKCIM…KS3W` (testnet-only identity from the gitignored `.env`)                                                                                                                                                                                                             |
| On-chain == local wasm | [scripts/deploy-testnet.sh](../scripts/deploy-testnet.sh) fetches the on-chain wasm back (`stellar contract fetch --id … --network testnet`) and hard-fails on any SHA-256 mismatch; full record in the [Deployment log](#deployment-log)                                      |

**How a reviewer verifies it end to end:**

```bash
cd contracts && cargo test --locked && cd ..                        # 25 Rust tests
npm test                                                            # incl. the byte-equality lock
(cd contracts && rm -rf target && stellar contract build --package frequency-limit-policy)
shasum -a 256 contracts/target/wasm32v1-none/release/frequency_limit_policy.wasm
# → 42227f2b6150c95a7084bb7c5ff2e7a40793eae39bf0c5dc95bd752d18ee6eed
stellar contract fetch --id CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP \
  --network testnet -o /tmp/onchain.wasm && shasum -a 256 /tmp/onchain.wasm   # → same hash
```

**CI run for this deliverable:**
[run 30787953610](https://github.com/kunal-drall/policywright/actions/runs/30787953610)
— dispatched manually (fork; see the D1.2 CI-trigger note) on commit
`b669d06`, all three jobs green: `build` (lint → format → typecheck → 90
Vitest tests → demo), `site` (docs build), and the new `contracts` job
(`cargo fmt --check` → `clippy -D warnings` → 25 tests, on the pinned
1.97.1 toolchain).

**Honest limits.** (1) The contract is **unaudited** — the banner stays on
every generated file and the audit is a Tranche 3 deliverable. (2) A second
instance `CBZHVZJF…4BHS` (same wasm hash) exists from an interrupted first run
of the deploy script — it died between deploying and hash-verifying because
it grepped for a stderr line stellar-cli 27.1.0 does not print
([FACTS.md §5](../docs/FACTS.md) records both instances; the evidence cites
the fully verified one). (3) The deployed policy has not been **installed
into a smart account on-chain** — `enforce` has run only in the unit tests;
installing rules + policies on a live smart account is wallet-integration
work, deferred with T2 ([T2-NOTES.md](../docs/T2-NOTES.md)).

### D1.4 — Public MIT repo, green CI, evidence pack

**Criterion (T1 plan):** "Open-source CLI + CI" — specifically: public MIT
repo, green CI, `npm run demo` produces artifacts, plus the tranche evidence
pack that makes review trivial.

**Delivered 2026-08-03.**

| Item           | Value                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public repo    | <https://github.com/kunal-drall/policywright> (public; description + topics set — `gh repo view kunal-drall/policywright --json isPrivate,description,repositoryTopics`)                                                                                                                                                                                                                                                              |
| License        | MIT — [LICENSE](../LICENSE), `license` field in [package.json](../package.json). The repo was Apache-2.0 until 2026-08-03 and was switched to MIT per the funded plan; every commit is by the project author (both git identities — `git shortlog -sne --all`), so no third-party consent was needed                                                                                                                                  |
| CI             | [ci.yml](../.github/workflows/ci.yml): `build` (npm ci → lint → format:check → typecheck → 90 tests → demo), `site` (docs build), `contracts` (pinned Rust 1.97.1: fmt → clippy `-D warnings` → 25 tests → `stellar contract build` via the official `stellar/stellar-cli@v27.1.0` action, wasm hash reported against FACTS §1.5). Node toolchain cached by `setup-node`, Rust by `Swatinem/rust-cache`                               |
| Demo artifacts | `npm run demo` writes `spec.json`, `context-rule.json`, `summary.txt`, `simulation-report.md`, `FrequencyLimitPolicy.rs` to `out/` and exits non-zero unless all 6 dry-run scenarios behave as expected (byte-identical committed copies under [examples/](../examples/) — hashes in D3)                                                                                                                                              |
| Evidence pack  | This file — one section per deliverable with its criterion, what was delivered, and the exact reproduction commands                                                                                                                                                                                                                                                                                                                   |
| Demo script    | [docs/demo-script.md](../docs/demo-script.md) — the exact command sequence for the recorded demo, every expected-output block produced by really running the command on 2026-08-03                                                                                                                                                                                                                                                    |
| Housekeeping   | [.env.example](../.env.example) (no secrets; documents the `STELLAR_RPC_URL` pitfall from FACTS §1.6), [CONTRIBUTING.md](../CONTRIBUTING.md), `.gitignore` covers `.env` and `out/` (see [Secrets hygiene](#secrets-hygiene))                                                                                                                                                                                                         |
| Recorded demo  | [Loom, 4:35](https://www.loom.com/share/c5d5dea5fab8498fb31c1044ed3cf3a7) — the five-beat demo: fresh claim→swap recording by hash (raw captures committed: `examples/live/9fff676c….json`, `examples/live/ae943f99….json`, merged `examples/live/recorded-claim-swap-fresh.json`), synthesis with real OZ install params, dry-run, and the deployed contract's on-chain wasm hash verified live (public link re-verified 2026-12-08) |

**How a reviewer verifies it end to end (no secrets needed):**

```bash
git clone https://github.com/kunaldrall29/policywright && cd policywright
head -3 LICENSE                                       # MIT License
npm ci
npm run lint && npm run format:check && npm run typecheck && npm test   # 90 tests
npm run demo && ls out/                               # 5 artifacts, exit 0
(cd contracts && cargo test --locked)                 # 25 Rust tests
```

**CI run for this deliverable:**
[run 30839117017](https://github.com/kunal-drall/policywright/actions/runs/30839117017)
— dispatched manually (fork; see the D1.2 CI-trigger note) on commit
`99fc1b2`, all three jobs green: `build` (lint → format → typecheck → 90
Vitest tests → demo), `site` (docs build), and `contracts` (fmt → clippy `-D
warnings` → 25 Rust tests → `stellar contract build`, whose Linux-built wasm
hashed **identically** to the macOS-recorded reproducible hash
`42227f2b…6eed` — cross-platform reproducibility now recorded in
[FACTS.md §1.5](../docs/FACTS.md) and asserted by CI since).

**Corrections this deliverable made while removing unprovable claims:** the
README claimed the project was "Stellar SCF #43 ('OZ accounts policy
builder')" — the public SCF portal (checked 2026-08-03) lists policywright
under **SCF #44** with submission title **"Record-to-Policy MCP + Agent
skill"** ("OZ accounts policy builder" is a different SCF #44 project, by
Gateway.fm); the README CI badge pointed at the stale parent repository
instead of this one, where CI actually runs.

**Honest limits.** (1) Push-triggered CI still does not fire on this fork
until workflows are enabled from the Actions tab (D1.2 note); every cited run
is a manual dispatch of exactly the committed workflow. (2) The cited run
executed the wasm-hash step in its original _report_ form; the hash matched,
so the step was tightened to a hard assert immediately after — the assert
form is exercised by every subsequent dispatched run. (3) GitHub's license
auto-detection may lag the LICENSE file change briefly.

### D2 — Least-privilege synthesizer

**Delivered.** [src/synthesizer.ts](../src/synthesizer.ts) turns a `RecordedTx`
into a `SmartAccountSpec`.

| Property                                                     | Verify                                                                          |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Scope binds to exactly the observed `(contract, fn)` pairs   | `npm run cli -- synth`; [test/synthesizer.test.ts](../test/synthesizer.test.ts) |
| Spend caps derive from **gross** outflow, not net            | BLND is claimed then swapped (nets ~0) yet is still capped — see the summary    |
| Assets that only flow **in** get no cap (minimal permission) | USDC receives no spending-limit policy in `spec.json`                           |
| Policy count is checked against OZ's `MAX_POLICIES`          | [src/synthesizer.ts](../src/synthesizer.ts) emits a warning past 5              |

`MAX_POLICIES = 5` is verified against OZ source, not assumed
([FACTS.md §2.3](../docs/FACTS.md)).

### D3 — Emitter

**Delivered.** Four artefacts per run: `spec.json`, `context-rule.json` (since
D1.2), `summary.txt`, and an illustrative Rust policy. A committed example run
is checked in under [examples/](../examples/) so a reviewer can read the output
without running anything.

SHA-256 of the committed artefacts as of 2026-08-03 (post-D1.3):

```
8f91c68ef1fd16aba90f9a76b9491ed702e5bef7ab9e8ec892ef79888351db5e  examples/FrequencyLimitPolicy.rs
f3e2121fbd567242d99bee6f7dcca392cd14adeaacd07f7e17c6ef4b0ad67c41  examples/spec.json
be2853607fe692cf87c30780f7de857bf8a44f0146ef2a1ed0b409e91c76416f  examples/summary.txt
77740e716cde4432c73a3e00d70e86ef2647344cca156bfd25d7e0f7fced5947  examples/simulation-report.md
7cf76cfd50596a3c399f714a7ae0d6e25ea395221ef5b7f8718503a1f99a86c6  examples/context-rule.json
0fd2c0e25845552cd35fb7de73e14001421bc33624b64ecaa7ed660431604bfb  examples/live/context-rule.json
0dd46d1d48664534f0324c4a606f1f2ba5e8ce0da0ec2c5723424372f85131aa  fixtures/recorded-tx.json
```

Reproduce with `npm run demo && shasum -a 256 out/*` — `out/` should match
`examples/` byte for byte.

`examples/FrequencyLimitPolicy.rs` was regenerated on 2026-12-21 for
Policywright 1.1.0. It had not been refreshed after the signer check
(2026-12-07). It now carries the signer check and errors 3930–3934, equals
`contracts/frequency-limit-policy/src/lib.rs`, and has sha256
`5a456b0e1345aefe4981e56b8d23c67b344ca8e089428e64805df2e0d6a168e8`.
`test/rust-policy.test.ts` now checks the sample against the emitter. The
hashes above are the 2026-08-03 values. The other four files have changed
since then, and on 2026-12-21 `npm run demo` reproduced all five committed
files byte for byte.

### D4 — Generated Rust conforms to the real OZ `Policy` trait

**Delivered, and verified against source.** The emitted contract implements
`install` / `enforce` / `uninstall` with signatures matching
`OpenZeppelin/stellar-contracts` at tag `v0.7.2`. There is no `can_enforce`
hook and `enforce` rejects by panicking — both confirmed from the trait
definition, not from memory.

| Verify                     | How                                                                                                 |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| The trait's real shape     | [FACTS.md §2.1](../docs/FACTS.md) quotes the pinned source + link                                   |
| What policywright emits    | [examples/FrequencyLimitPolicy.rs](../examples/FrequencyLimitPolicy.rs)                             |
| Why it is generated at all | OZ ships no stock frequency policy ([FACTS.md §2.4](../docs/FACTS.md)) — compose-first is satisfied |

**Honest limit, updated by D1.3.** The generated Rust now compiles and passes
25 unit tests against the real trait as the crate
[contracts/frequency-limit-policy](../contracts/frequency-limit-policy)
(emitter output byte-identical — [test/rust-policy.test.ts](../test/rust-policy.test.ts);
reproducible wasm build — [FACTS.md §1.5](../docs/FACTS.md)), and one instance
is deployed to testnet ([Deployment log](#deployment-log)). It has still
**never been audited**. At the time it carried this banner verbatim, on every
generated file:

> Generated contracts are illustrative and unaudited — not for production
> deployment until the Audit Bank audit.

Since Tranche 3 (2026-12-08) the banner reads: "Generated contracts are
illustrative and unaudited — not for production deployment until
independently reviewed." No audit is planned (D3.5).

Check it survives: `npm run demo && head -12 out/FrequencyLimitPolicy.rs`.

### D5 — Offline dry-run harness

**Delivered.** Six scenarios — one permit, four denies, one flag — each with a
machine-checked expected decision.

```
$ npm run demo
| replay recorded flow              | ✅ permit (permit)            |
| over the spend cap                | ⛔ deny (spending-limit)      |
| call to an unseen function        | ⛔ deny (scope)               |
| call after rule expiry            | ⛔ deny (lifetime)            |
| over the frequency limit          | ⛔ deny (frequency-limit)     |
| route through an unobserved token | ⚠️ flag (argument-constraint) |
All 6 dry-run scenarios behaved as expected.
```

Source: [src/simulate.ts](../src/simulate.ts). Report:
[examples/simulation-report.md](../examples/simulation-report.md).

**Honest limit.** The `lifetime` deny case models Unix time. OZ compares
`valid_until` against a **ledger sequence**, so this scenario is internally
consistent but does not model on-chain expiry. Since D1.2 the _emitted_
`context-rule.json` carries `valid_until` as a ledger sequence with the
conversion basis stated; the offline simulator still reasons in seconds.

### D6 — CLI, tests, and CI

**Delivered.**

| Item                | Evidence                                                                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CLI                 | [src/cli.ts](../src/cli.ts) — `synth`, `simulate`, `record`, with synthesis knobs as flags                                                                                                                                                                                                             |
| Test suite          | 90 Vitest tests across 5 files — `npm test` (22 run every decoder against the committed raw captures; 28 cover the D1.2 OZ context rules; 4 lock the emitted Rust byte-identical to the compiled crate — all network-free) — plus 25 Rust tests in [contracts/](../contracts/) (`cargo test --locked`) |
| Coverage thresholds | `synthesizer.ts` 97.21% lines, `simulate.ts` 90.47% lines (re-run 2026-08-03); both gated ≥90 in [vitest.config.ts](../vitest.config.ts) — `npm run test:coverage`                                                                                                                                     |
| CI                  | lint → format:check → typecheck → test → demo, plus a docs-site build ([ci.yml](../.github/workflows/ci.yml))                                                                                                                                                                                          |

### D7 — Documentation site

**Delivered.** Astro + Starlight, fully static, under [site/](../site/), built in
CI on every push. Published at <https://policywright.lemmalabs.space>. The
required unaudited banner is a fixed component
([UnauditedBanner.astro](../site/src/components/UnauditedBanner.astro)).

### D8 — Verified-facts record

**Delivered.** [docs/FACTS.md](../docs/FACTS.md) records every external fact the
code depends on, each with the pinned source and the date it was checked. The
two divergences it recorded between policywright's emitted spec and the OZ
shapes it targets (`valid_until` units; context-rule scope granularity) were
**closed by D1.2**: the emitted `context-rule.json` now uses the real shapes,
and [docs/RECONCILIATION.md](../docs/RECONCILIATION.md) rows 11–15 carry the
delivered status with test references.

---

## Tranche 2 — D2.1–D2.5

Verified this session **2026-09-16** on branch
`cursor/t2-complete-production-93d7`. Keep T1 history above; these sections
are additive.

Reality-check gate: [REALITY-CHECK.md](./REALITY-CHECK.md) — S1/S2/S6 PASS;
S3 BLOCKED-honest (AuthPayload invoke-through-account); S4/S5 human
recordings outstanding. Sample-vault generality artefacts (S2):
[examples/sample-vault/](../examples/sample-vault/) (token
`CCQWXNKS…`, vault `CDEYULOA…`, deposit
[`e1461011…`](https://stellar.expert/explorer/testnet/tx/e14610110c2cd5f760455664c66e96cb1cfc9093f81c21353eff0a4976f623b0),
withdraw
[`3d0113ff…`](https://stellar.expert/explorer/testnet/tx/3d0113ff3cf56773f8064f100d14c9e3d785e19c4a0d588bb4ea5ba6ceda2322)).

---

### D2.1 — MCP server

**Criterion (approved, verbatim):** "The server runs locally and an agent
calls each tool end to end; a reference session is recorded."

**What shipped.** Stdio MCP server exposing exactly four tools —
`record` / `synthesize` / `simulate` / `verify` — wrapping the shared
pipeline. No install/deploy tool (permanent code-first rule).

| Item             | Path / command                                                                                           |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| Server entry     | [src/mcp/server.ts](../src/mcp/server.ts)                                                                |
| Start            | `npm run mcp` (or `node dist/mcp/server.js` after `npm run build`)                                       |
| Stdio tests      | [test/mcp-stdio.test.ts](../test/mcp-stdio.test.ts) — included in `npm test` (8 tests, green 2026-09-16) |
| Docs             | [docs/mcp-server.md](../docs/mcp-server.md), [docs/mcp-determinism.md](../docs/mcp-determinism.md)       |
| Reference script | [docs/mcp-reference-session.md](../docs/mcp-reference-session.md)                                        |
| SDK              | `@modelcontextprotocol/sdk` **1.30.0** (lockfile)                                                        |

**Reviewer verification**

```bash
git clone https://github.com/kunaldrall29/policywright && cd policywright
npm ci
npm test -- test/mcp-stdio.test.ts   # spawns stdio; calls all four tools
npm run mcp                          # leave running; register in Claude Desktop/Code per docs/mcp-reference-session.md
```

Confirm tool list length === 4 and names are exactly `record`, `synthesize`,
`simulate`, `verify`.

**Recording (2026-09-17):** stdio reference session with all four tools —
[evidence/sessions/mcp-reference-session-latest.md](./sessions/mcp-reference-session-latest.md)
(script: `scripts/mcp-reference-session.ts`; see
[docs/mcp-reference-session.md](../docs/mcp-reference-session.md)). Criterion
recording clause closed by the committed transcript; optional human agent-UI
screen capture remains video polish only.

---

### D2.2 — Claude skill

**Criterion (approved, verbatim):** "Skill packaged; a demo shows 'grant
permission to do X from this transaction' producing a reviewed policy."

**What shipped.** Packaged Agent Skill at
[skills/policywright/SKILL.md](../skills/policywright/SKILL.md) (YAML
`name` + `description` frontmatter per
[agentskills.io](https://agentskills.io/specification) / platform.claude.com).
Demo conversation + expected tool calls:
[docs/skill-demo-script.md](../docs/skill-demo-script.md). Guardrails: no MCP
install tool; always `simulate` before install talk; UNAUDITED banner;
clarification on cap / lifetime / argument constraints.

**Reviewer verification**

1. Open [skills/policywright/SKILL.md](../skills/policywright/SKILL.md) —
   frontmatter validates; non-negotiables forbid agent install.
2. Walk [docs/skill-demo-script.md](../docs/skill-demo-script.md) against a
   registered MCP server (`npm run mcp`).
3. Confirm turn table hits four tools + at least one clarification + install
   refused as an agent action.

**Recording (2026-09-17):** skill demo conversation + real tool I/O —
[evidence/sessions/skill-demo-conversation-2026-09-17.md](./sessions/skill-demo-conversation-2026-09-17.md)
(see [docs/skill-demo-script.md](../docs/skill-demo-script.md)). Pass criteria
met in-artefact; optional human agent-UI capture remains video polish only.

---

### D2.3 — Dry-run harness + argument-level scope

**Criterion (approved, verbatim):** "The harness outputs a permit/deny/flag
report for a generated policy including an argument-constrained case
(BLND→XLM denied when enabled); tests green."

**What shipped.** Dual live reports against
`examples/live/recorded-claim-swap.json`:

| Mode                        | Committed report                                                                                            | BLND→XLM row                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `--constrain-arguments` off | [examples/live/simulation-report-args-off.md](../examples/live/simulation-report-args-off.md) (`1def29f7…`) | ⚠️ flag (advisory)            |
| `--constrain-arguments` on  | [examples/live/simulation-report-args-on.md](../examples/live/simulation-report-args-on.md) (`10ec9cc7…`)   | ⛔ deny (argument-constraint) |

Derivation rules + limits: [docs/argument-scope.md](../docs/argument-scope.md).
Harness: [src/simulate.ts](../src/simulate.ts).

**Reviewer verification** (captured green 2026-09-16):

```bash
npx tsx src/cli.ts simulate --input examples/live/recorded-claim-swap.json
npx tsx src/cli.ts simulate --input examples/live/recorded-claim-swap.json --constrain-arguments
npm test   # 126 tests green including simulate + synthesizer argument-scope cases
```

Hold on the BLND→XLM pair: flag when off, deny when on. Criterion is
literally reproducible from those commands + the committed reports.

---

### D2.4 — Compose + generate (storage segregation)

**Criterion (approved, verbatim):** "Generates both a composed-policy
configuration and a net-new stateful policy contract; both compile and pass
simulation."

**What shipped.**

| Artefact                         | Proof                                                                                                                                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Composed stock `spending_limit`  | [examples/live/context-rule.json](../examples/live/context-rule.json) rule `pw:xfer:native` (OZ v0.7.2 citation in `paramsSource`)                                                             |
| Generated `FrequencyLimitPolicy` | [contracts/frequency-limit-policy](../contracts/frequency-limit-policy) — storage keyed by `(smart_account, context_rule_id)`                                                                  |
| Dual-harness report              | [examples/live/simulation-report-compose-and-generate.md](../examples/live/simulation-report-compose-and-generate.md)                                                                          |
| Decision boundary tests          | [test/compose-boundary.test.ts](../test/compose-boundary.test.ts)                                                                                                                              |
| Docs                             | [docs/compose-vs-generate.md](../docs/compose-vs-generate.md)                                                                                                                                  |
| On-chain instance                | [`CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP`](https://stellar.expert/explorer/testnet/contract/CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP) — wasm `42227f2b…6eed` |

**Reviewer verification**

```bash
npm test -- test/compose-boundary.test.ts test/rust-policy.test.ts
(cd contracts && cargo test --locked)
npx tsx src/cli.ts synth --input examples/live/recorded-claim-swap.json
# inspect context-rule.json: stock spending_limit + custom FrequencyLimitPolicy
```

Both compile and the dual simulation report shows permit / over-cap deny
(composed) / frequency deny (generated).

---

### D2.5 — Wallet / smart-account install

**Criterion (approved, verbatim):** "A testnet smart account with an installed
generated policy; end-to-end demo recorded."

**What shipped (fallback path; cohort-wallet track remains open).** Local-signer
fallback (FACTS §5.3): preferred path is Freighter `signAuthEntry` via
stellar-wallets-kit; headless CLI uses labeled local ed25519 from `.env`.

| Artefact                 | Value / link                                                                                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Smart account            | [`CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT`](https://stellar.expert/explorer/testnet/contract/CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT)           |
| Deploy SA                | [`8beb1d4cb94b40a318326c0b056509177ff7c4de33caf7ac28c2ed01c652ac32`](https://stellar.expert/explorer/testnet/tx/8beb1d4cb94b40a318326c0b056509177ff7c4de33caf7ac28c2ed01c652ac32) |
| FrequencyLimitPolicy     | [`CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP`](https://stellar.expert/explorer/testnet/contract/CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP)           |
| Spending-limit wrapper   | [`CC4KFQ7SIFVW45FDZ6NSKB4NETCE25CDLXIWK2GTQRT52KZUQESVTFTM`](https://stellar.expert/explorer/testnet/contract/CC4KFQ7SIFVW45FDZ6NSKB4NETCE25CDLXIWK2GTQRT52KZUQESVTFTM)           |
| Install `pw:swap`        | [`5907ecbf76be7738fc1468dbfb4023a4833fe63a011dbe73b85268ce9b6fe8da`](https://stellar.expert/explorer/testnet/tx/5907ecbf76be7738fc1468dbfb4023a4833fe63a011dbe73b85268ce9b6fe8da) |
| Install `pw:harvest`     | [`589faaad0a4ff19fed88b5fe9714f21d930b4b541b9b24469d34868bb54b30aa`](https://stellar.expert/explorer/testnet/tx/589faaad0a4ff19fed88b5fe9714f21d930b4b541b9b24469d34868bb54b30aa) |
| Install `pw:xfer:native` | [`36791fe400463f32654ed8b003c7d7c776e5fe9775bc3631ff835e1a41a44654`](https://stellar.expert/explorer/testnet/tx/36791fe400463f32654ed8b003c7d7c776e5fe9775bc3631ff835e1a41a44654) |
| Live verify              | green — `npm run cli -- verify --smart-account CAXBVHXP… --context-rule examples/live/context-rule.json` (re-run 2026-09-16)                                                      |
| Install docs             | [docs/smart-account-install.md](../docs/smart-account-install.md)                                                                                                                 |
| Addresses index          | [evidence/demo-addresses.md](./demo-addresses.md)                                                                                                                                 |

**Reviewer verification**

```bash
npm run cli -- verify --smart-account CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT \
  --context-rule examples/live/context-rule.json
# expect: verify ok — 3 context rule(s) match on-chain snapshot (live CAXBVHXP…)
```

Open the three install txs + SA contract on stellar.expert (HTTP 200 verified
2026-09-16).

**Reality-check verdict:** [REALITY-CHECK.md](./REALITY-CHECK.md) — S3 chain
enforcement through C-account is **BLOCKED-honest** (AuthPayload /
stellar-cli cannot sign nested `__check_auth`); install+verify path is green
via local-signer fallback. _Resolved in Tranche 3 (2026-12-07): S3 passes
on-chain — [examples/live/2026-12-08/prove/](../examples/live/2026-12-08/prove/README.md)._

**Freighter preferred path (2026-09-17):** extension installed + wallet
imported; page bridge/`isConnected` failed for unpacked Freighter 5.48 —
[evidence/freighter/SESSION-2026-09-17.md](./freighter/SESSION-2026-09-17.md).
Local-signer install+verify remains green (incl. Freighter-linked
`CALCGK5…` this session). **Demo video (narrated):** primary cut
[evidence/demo/t2-demo-complete-with-audio.mp4](./demo/t2-demo-complete-with-audio.mp4);
live CLI/docs companion
[evidence/demo/t2-demo-live-cli-docs-with-audio.mp4](./demo/t2-demo-live-cli-docs-with-audio.mp4).
SCF form paste remains human (`TRANCHE2-FORM.md`). Cohort-wallet track → T3.

---

## Tranche 3 — D3.1–D3.5

Verified 2026-12-10 on `main` of
<https://github.com/NectarLabsio/policywright>. Each criterion below is
quoted verbatim from the funded submission (SCF #44, "Tranche 3 (Deliverable
Roadmap) - Mainnet"). Human steps are marked **[BLOCKER: …]**; nothing in
this section claims one of them is done.

**Amendment proposed to SCF on 2026-12-07** ([FACTS.md §7.7](../docs/FACTS.md)
#1). Two readings:

- **D3.4:** the mainnet policy is one Policywright _composes_ from contracts
  already deployed; no Policywright-authored contract goes to mainnet.
- **D3.5:** a published threat model and coverage report replace "audit scope
  submitted to Audit Bank". Policywright operates no contracts, its core is
  off-chain TypeScript, and generated templates are deployed by their users.

**SCF's answer had not been received as of 2026-12-10.** D3.4 and D3.5 below
are delivered under the proposed readings and say so.

**Current state of the gate.** 234 TypeScript tests in 19 files and 34 Rust
tests pass (2026-12-10, after the mainnet run). CI is green on every push to
`main`; the release commit `6196b7f` (tag `v1.0.0`) passed all three jobs in
run
[48524676774](https://github.com/NectarLabsio/policywright/actions/runs/48524676774),
including the Linux rebuild of the policy wasm against its recorded hash.

---

### D3.1 — Three documented end-to-end walkthroughs

**Criterion (verbatim):** "Three documented end-to-end walkthroughs. Blend
yield-claim, SEP-41 subscription, and bounded Soroswap delegation (or
equivalents). Completion: three published, runnable walkthroughs; recorded."

**Shipped.** Three walkthroughs, each executed on testnet on 2026-12-07 (UTC)
on one OpenZeppelin smart account,
[`CA5PHZEK…WZ4D`](https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D):
record a real transaction, synthesize and dry-run a rule, install it for a
second key, then test on-chain what that key can and cannot do. Every outcome
comes from a committed capture holding the full `getTransaction` body, and
[`test/walkthroughs.test.ts`](../test/walkthroughs.test.ts) re-decodes them
in CI.

| Walkthrough                                                                        | Enforced on-chain                                              | Shown not enforced                                      | Example transactions                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [SEP-41 subscription](../docs/walkthroughs/sep41-subscription.md)                  | one pull per period (#3231), amount cap (#3221), token (#3002) | the payee                                               | first pull [`009280c8…`](https://stellar.expert/explorer/testnet/tx/009280c8aea02577e77aab2fdbe35041c69882a3f415e27605232df6ce5c9789); over cap [`d330a0ac…`](https://stellar.expert/explorer/testnet/tx/d330a0ac67c96e9ca1cad0f932b71e8d8f0e5298d9c2b8c46d11666fadb2774f); other payee [`946f5c67…`](https://stellar.expert/explorer/testnet/tx/946f5c6751612db8080c2357c8bdc88954aee4e995aa5c5d2db90808b41f2fee)    |
| [Bounded Soroswap delegation](../docs/walkthroughs/soroswap-bounded-delegation.md) | XLM cap (#3221), frequency (#3231)                             | swap route, minimum output                              | in scope [`c44665d8…`](https://stellar.expert/explorer/testnet/tx/c44665d8c29cc965011d679879019a8f5ed60478cb2574008a06115dad68537a); over cap [`49974aab…`](https://stellar.expert/explorer/testnet/tx/49974aabebadc0e8d2b249fa39ab2f9b7f023308061b5b8bb4f25889ddb6a33c); unobserved route [`9d0fe195…`](https://stellar.expert/explorer/testnet/tx/9d0fe195a9e8542244eab54029ffdb1e65c2735a9b7299e9c2153e4fe8f86214) |
| [Blend yield claim](../docs/walkthroughs/blend-yield-claim.md)                     | frequency (#3231)                                              | reward recipient; collateral withdrawn through `submit` | recorded flow [`23d0f26b…`](https://stellar.expert/explorer/testnet/tx/23d0f26bcab722e1717d8a7d3487fab489a875e15f74a527e9679541391110ef); withdrawal [`3d4ce336…`](https://stellar.expert/explorer/testnet/tx/3d4ce336235a89c4dc0e3932581e80524a1049237ef8b6487024747c5924d2a0)                                                                                                                                       |

The right-hand columns are the open items TM-2 and TM-3 in
[THREAT-MODEL.md](../docs/THREAT-MODEL.md). The Blend result means a rule on a
lending pool must not be given to a key you do not trust.

The walkthroughs rest on the enforcement proof, also on testnet:
[examples/live/2026-12-08/prove/](../examples/live/2026-12-08/prove/README.md).
A delegate's in-scope call succeeded, and over-cap (#3221), other-contract
(#3002), other-function (#3223) and over-frequency (#3231) calls failed
on-chain, each naming the contract that refused it.

**Verify.**

```sh
npx vitest run test/walkthroughs.test.ts test/prove.test.ts   # re-decodes every capture
# Re-run a walkthrough's offline steps from its committed recording:
npm run cli -- simulate --input examples/live/2026-12-08/subscription/recorded.json \
  --frequency-max 1 --frequency-window 600
```

On 2026-12-10 the subscription payment `9700f420…edb0` was re-recorded live
from testnet with the packed 1.0.0 CLI, and the result equalled the committed
recording.

- [BLOCKER: screen recordings of the three walkthroughs (human). Each
  walkthrough page carries the placeholder for its link.]

**Status:** published and runnable; recordings outstanding.

---

### D3.2 — OpenZeppelin validation and coordination

**Criterion (verbatim):** "OpenZeppelin validation + coordination. OZ accounts
maintainers review generated-code quality as technical reviewers; identify
primitives worth upstreaming. Completion: OZ review notes incorporated;
summary of validated templates and upstream proposals."

**Shipped.**

- Review package for the `stellar-contracts` maintainers:
  [docs/oz-review/README.md](../docs/oz-review/README.md). It covers what
  Policywright does with the library, the review asks, what is validated and
  how, what we found ourselves (including the TM-10 fix), five questions for
  reviewers, and two upstream proposals.
- Summary of validated templates: the "What is validated, and how" table in
  that file (FrequencyLimitPolicy against the real trait and through an
  account's `__check_auth`; the composed token rule on testnet; the three
  walkthroughs).
- Upstream proposals, posted 2026-12-08:
  - A. Data for `frequency_limit`:
    [comment on #858](https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286)
    (text: [comment-858.md](../docs/oz-review/comment-858.md));
  - B. A call guard policy:
    [#1016](https://github.com/OpenZeppelin/stellar-contracts/issues/1016)
    (text: [issue-call-guard.md](../docs/oz-review/issue-call-guard.md)).
- Maintainer notes and how they were addressed (2026-12-21):
  [docs/oz-review/maintainer-notes.md](../docs/oz-review/maintainer-notes.md).
  No maintainer has replied to our posts, so these are notes OpenZeppelin
  maintainers wrote on their own policies that bear on Policywright. One led
  to a change: Policywright 1.1.0 moves the generated policy's error codes to
  3930–3934, the block `Architecture.md` reserves for third-party policies
  (#928; FACTS §7.15). Three describe open issues, now in THREAT-MODEL TM-10.
- Correction: this section used to list the #1003 design guidance as
  "maintainer guidance already applied, from the public review of #1003". It
  was guidance on another contributor's policy, and our code matched it
  before it was written (maintainer-notes.md).

**Verify.** Open the two links above. On 2026-12-25 neither post had a
maintainer reply or a reaction. #858 had no reply after ours. #1016's only
comment was from a third party, neweraXX (2026-12-23), who posted an
implementation of the proposed guard
([maintainer-notes.md](../docs/oz-review/maintainer-notes.md#a-third-party-implementation-of-the-guard))
(`gh api repos/OpenZeppelin/stellar-contracts/issues/1016`,
`gh api repos/OpenZeppelin/stellar-contracts/issues/858/comments`).

- [PENDING: replies from the OpenZeppelin maintainers to #858 and #1016.
  They are added to maintainer-notes.md, with dates and links, when they
  come.]

**Status:** package, summary and proposals delivered; maintainer notes
mapped and addressed (one code change, three documented open issues);
replies to our two posts still pending on the maintainers' side.

---

### D3.3 — Production release

**Criterion (verbatim):** "Production release. Versioned MCP server endpoint

- packaged Agent skill (npm + skill package), semantic versioning, and docs
  contributed to the Stellar Developer Docs. Completion: tagged release,
  published packages, docs PR opened."

**Shipped.**

- `policywright@1.0.0`: one package with two `bin` entries, `policywright`
  (CLI) and `policywright-mcp` (MCP server), plus `exports`, `types` and the
  agent skill under `skills/policywright/` (skill metadata version `1.0.0`).
  [CHANGELOG.md](../CHANGELOG.md) has the 1.0.0 entry.
- `npm publish --dry-run` runs clean (167 files, 582.5 kB; the bin-path
  warning was fixed in `54c5106`).
- Checked on 2026-12-10 from a tarball packed from `54c5106`, in an empty
  directory: `npx --package <tarball>
policywright --help` and `simulate` run, and `policywright-mcp` answers
  `initialize` as `policywright 1.0.0` with exactly the tools `record`,
  `synthesize`, `simulate`, `verify`. A cold `npm install` of the tarball
  plus the README's agent quickstart (`.mcp.json` with
  `npx policywright-mcp`, skill copied from `node_modules`) also works.
- Stellar Developer Docs page and PR text:
  [docs/stellar-docs-pr.md](../docs/stellar-docs-pr.md).

- **Tagged release:** annotated tag `v1.0.0` on `6196b7f` (CI run
  [48524676774](https://github.com/NectarLabsio/policywright/actions/runs/48524676774)
  green), GitHub Release
  <https://github.com/NectarLabsio/policywright/releases/tag/v1.0.0>,
  published 2026-12-10 after the mainnet run, as the maintainer decided.
- **Published package:** <https://www.npmjs.com/package/policywright>,
  version 1.0.0, published by the maintainer from the tagged commit. The
  registry shasum `a4df86f624a6de5dd0c4d0b4a3a19959f97de602` equals the dry
  run of the tag (170 files, 606.6 kB). From an empty directory,
  `npx policywright --help` runs, and a stdio MCP client against
  `npx policywright-mcp` reports `{"name":"policywright","version":"1.0.0"}`
  with tools `record,synthesize,simulate,verify`. `record`, `synth` and
  `simulate` on the subscription payment reproduce the walkthrough's output.

**Verify.**

```sh
npm view policywright@1.0.0 dist.shasum        # a4df86f624a6de5dd0c4d0b4a3a19959f97de602
npx policywright --help
gh release view v1.0.0 --repo NectarLabsio/policywright
```

- Stellar Docs PR opened 2026-12-10:
  [stellar/stellar-docs#3291](https://github.com/stellar/stellar-docs/pull/3291),
  adding a guide page under contract accounts
  ([docs/stellar-docs-pr.md](../docs/stellar-docs-pr.md)). Closed unmerged
  on 2026-12-15 by a stellar-docs maintainer
  ([comment](https://github.com/stellar/stellar-docs/pull/3291#issuecomment-7737171070)): stellar-docs
  does not take a guide page centred on one third-party project
  (CONTRIBUTING, "Promotional and third-party content"), and suggested
  proposing Policywright for an ecosystem list page through an issue.

**Status:** delivered: tagged release, published package, docs PR opened
(closed unmerged 2026-12-15, on scope).

---

### D3.4 — Mainnet demonstration

**Criterion (verbatim):** "Mainnet demonstration. Generate → simulate →
install a policy on a mainnet Soroban smart account via the integrated
wallet. Completion: mainnet smart account with an installed generated policy
(contract ID + transaction links)."

**Proposed reading** (amendment of 2026-12-07, answer pending): a policy
Policywright composes from already-deployed contracts; no
Policywright-authored contract on mainnet.

**Shipped.**

- **Path decision**, dated 2026-12-08:
  [FACTS.md §7.13](../docs/FACTS.md). The mainnet rule is composed against
  contracts the Stellar Smart Account Kit deployed from OpenZeppelin's
  example source. Both were rebuilt here byte for byte:
  - account wasm `203e2970…` (OZ v0.7.3);
  - stock `spending_limit`, mainnet
    `CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG` (OZ v0.8.0).
- **Tooling** (`e713287`): `account:create --wasm-hash` (mainnet allow-list
  of that one hash), `account:fund` (mainnet cap 5 XLM),
  `prove --network mainnet`, alongside the gated `install --network mainnet`.
  Each mainnet transaction needs `--network mainnet`, a `POLICYWRIGHT_MAINNET_*`
  key, a printed fee, and `mainnet` typed at a terminal.
- **Testnet rehearsal** with the same commands and the same wasms
  ([examples/live/2026-12-08/mainnet-rehearsal/](../examples/live/2026-12-08/mainnet-rehearsal/),
  re-decoded by `test/mainnet-rehearsal.test.ts`):
  - account `CBFAS2ZR…E6Y7` created and funded;
  - owner payment recorded, rule installed against the testnet twin
    `CC3CEYQA…`, verified;
  - the delegate's in-scope payment succeeded
    ([`78ac3fc1…`](https://stellar.expert/explorer/testnet/tx/78ac3fc13e899bd0698033a3c3bc11aa6f9cff189e9e4bd39bb25b63d677b512));
  - the over-cap payment failed on-chain with #3221 from `CC3CEYQA…`
    ([`a287f5da…`](https://stellar.expert/explorer/testnet/tx/a287f5daab31ae8c276bab1352ddaf39e290daff36d9345886648c69783cecc1)).
- **Mainnet run, 2026-12-10** (ledgers 65,921,033–65,921,302;
  [FACTS.md §7.14](../docs/FACTS.md);
  captures in [examples/live/2026-12-10/mainnet/](../examples/live/2026-12-10/mainnet/),
  re-checked offline by `test/mainnet-run.test.ts`):
  - **Mainnet smart account:**
    [`CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU`](https://stellar.expert/explorer/public/contract/CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU),
    an instance of OZ account wasm `203e2970…`
    ([`26eab980…`](https://stellar.expert/explorer/public/tx/26eab980ef147615183b3cb9cee01f583709f18f1680e1ab23a04d4797ea63fd)),
    funded with 1 XLM
    ([`e050f63e…`](https://stellar.expert/explorer/public/tx/e050f63ed4b909fe7c444bbca6b4da9fd4bc728c2a27dd8a0fb5712d39ebf76b)).
  - **Generate:** the owner's 0.1 XLM payment
    ([`5809617a…`](https://stellar.expert/explorer/public/tx/5809617a38d7fe9cf667f39419e633e5c410f7343a6a30285a07aee469627747))
    was recorded from mainnet and synthesized `--compose-only` into one rule,
    `pw:transfer`: `CallContract` on the native XLM SAC, stock
    `spending_limit` 0.11 XLM per 17,280 ledgers.
  - **Simulate:** the dry run permits the replay and denies over-cap, an
    unseen function and a call after expiry (`simulate.txt`).
  - **Install:** `add_context_rule` for the delegate
    `Delegated(GDVMI7OG…KWP3)` with policy
    [`CDB2CVES…`](https://stellar.expert/explorer/public/contract/CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG),
    SUCCESS:
    [`a75c1be7…5cdd`](https://stellar.expert/explorer/public/tx/a75c1be70b7e3d35ce910bfae41a1a641ef09a88a7ef014e7cdafd63fed65cdd).
  - **Verify:** `verify ok — 1 context rule(s) match on-chain snapshot`.
  - **Enforcement:** the delegate's 0.1 XLM payment succeeded
    ([`d5619a76…`](https://stellar.expert/explorer/public/tx/d5619a7607ab306b158f679526025a32eb94b50e0b13ff3264bc0a4f1f2ab41c)).
    A further 0.05 XLM, over the cap, failed on-chain with contract error
    #3221 from `CDB2CVES…`
    ([`ed163450…`](https://stellar.expert/explorer/public/tx/ed163450d58e7c3816bb81d8c7c14dd5383685d270a447e1ad78816ef1184094)).
  - Fees charged: 4,356,822 stroops (0.436 XLM) for six transactions. Each
    send printed its simulated fee first. The maintainer delegated typing
    `mainnet` on the condition that the fee was under 1 XLM, and the captures
    log each confirmation.
- **Runbook and cost:** [docs/mainnet-demo.md](../docs/mainnet-demo.md).

**Disclosures that go with the mainnet result.**

- The contracts are OpenZeppelin's code, deployed by the Stellar Smart Account
  Kit, not by OpenZeppelin, and outside OpenZeppelin's audit scope (the kit's
  README).
- The rule is compose-only: the generated FrequencyLimitPolicy stays on
  testnet.
- Signing is the CLI's local signer, not a wallet UI.
- The run used `POLICYWRIGHT_MAINNET_RPC_URL` (Gateway.fm) because the default
  RPC timed out. Two defects surfaced and were fixed before the install
  (`a609a15`, `d79677d`).

**Verify.**

```sh
npm run cli -- verify --network mainnet \
  --smart-account CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU \
  --context-rule examples/live/2026-12-10/mainnet/context-rule.json \
  --spending-limit-policy CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG
npx vitest run test/mainnet-run.test.ts
```

The rule is valid until ledger 66,439,676 (about 30 days after the install).
After that, verify reports it expired.

- [BLOCKER: SCF's answer to the 2026-12-07 amendment.]

**Status:** delivered on mainnet under the proposed reading.

---

### D3.5 — Test suite and audit readiness

**Criterion (verbatim):** "Test suite + audit readiness. Comprehensive tests
across synthesizer input shapes; threat model and audit-prep for the
synthesizer + generated templates, with audit scope submitted to the Audit
Bank (audit itself not budgeted). Completion: coverage report; threat-model
doc; audit scope submitted to Audit Bank."

**Proposed reading** (amendment of 2026-12-07, answer pending): "coverage
report; threat-model doc", with the Audit Bank submission dropped.

**Shipped.**

- [docs/THREAT-MODEL.md](../docs/THREAT-MODEL.md): assets, trust boundaries
  and a dataflow diagram, with TM-1 to TM-16, each with severity, mitigations
  and residual risk. TM-2 (rules on protocol contracts admit every function)
  and TM-3 (unconstrained arguments) are open and shown on-chain in D3.1.
  TM-10, the generated policy admitting unsigned calls, was found, shown on
  testnet and fixed (#3234).
- [docs/COVERAGE-REPORT.md](../docs/COVERAGE-REPORT.md), measured 2026-12-08:
  - TypeScript: 223 tests in 18 files; statements and lines 54.57%, branches
    69.34%, functions 80.30%; per-file floors in `vitest.config.ts`;
  - Rust: 34 tests, 97.29% lines;
  - each gap is mapped to the threats it touches.
- Docs site Security page source rewritten to this position
  (`site/src/content/docs/security.mdx`).

**Verify.**

```sh
npm run test:coverage                                   # enforces the floors
(cd contracts && cargo llvm-cov --locked --summary-only)
```

**Status:** delivered under the proposed reading. Policywright's own code is
not audited, and no document here says otherwise.

---

### Tranche 3 demo

Script: [docs/demo-script-t3.md](../docs/demo-script-t3.md), five beats,
5:00 maximum. Its EXPECT blocks were captured on 2026-12-10.

- Recorded 2026-12-10:
  [evidence/demo/t3-demo.mp4](./demo/t3-demo.mp4) (2:51, narrated; how it
  was made is in [evidence/demo/README.md](./demo/README.md)).
- [BLOCKER: upload it public or unlisted and put the URL in the form.]

### Docs site

Live at <https://nectarlabs.io/policywright/> since 2026-12-10. The docs
project serves the build under `/policywright/` (`site/vercel.json`), and a
routing rule on the Vercel project that owns `nectarlabs.io` forwards the path
to it (FACTS §7.7 #4).

---

## Not yet delivered

Stated plainly so no reviewer has to infer it.

| Item                                                       | Tranche | Status                                                                |
| ---------------------------------------------------------- | ------- | --------------------------------------------------------------------- |
| Simulated-transaction recording path                       | T1      | **Delivered** (D1.1, 2026-08-03)                                      |
| Compile the generated policy                               | T1      | **Delivered** (D1.3, 2026-08-03)                                      |
| Deploy a generated policy to testnet                       | T1      | **Delivered** (D1.3, 2026-08-03)                                      |
| Resolve `valid_until` ledger-sequence mismatch             | T1      | **Delivered** (D1.2, 2026-08-03)                                      |
| Resolve context-rule scope granularity                     | T1      | **Delivered** (D1.2, 2026-08-03)                                      |
| MCP server (4 tools) + stdio tests                         | T2      | **Delivered** — D2.1 + recorded stdio session                         |
| Claude skill packaged                                      | T2      | **Delivered** — D2.2 + recorded skill conversation                    |
| Dry-run + argument-level scope                             | T2      | **Delivered** — D2.3                                                  |
| Net-new policy codegen with storage segregation            | T2      | **Delivered** — D2.4                                                  |
| Wallet / testnet smart-account install (local-signer path) | T2      | **Delivered** — D2.5 fallback; Freighter preferred **BLOCKED-honest** |
| End-to-end demo video                                      | T2      | **Delivered** — narrated cuts in [evidence/demo/](./demo/)            |
| Three walkthroughs (D3.1)                                  | T3      | **Delivered** on testnet; recordings **[BLOCKER]**                    |
| OZ review package and upstream proposals (D3.2)            | T3      | **Delivered** and posted; maintainer notes mapped; replies pending    |
| Release 1.0.0 (D3.3)                                       | T3      | **Delivered** 2026-12-10: npm, tag, release, docs PR                  |
| Mainnet demonstration (D3.4)                               | T3      | **Delivered** on mainnet 2026-12-10 (SCF answer pending)              |
| Threat model and coverage report (D3.5)                    | T3      | **Delivered** under the 2026-12-07 amendment (SCF answer pending)     |
| Audit of Policywright's code                               | T3      | Not planned (2026-12-07 amendment); never described as audited        |

---

## Secrets hygiene

No secret has ever been committed. Testnet secret keys are read from a
gitignored `.env` only.

```bash
git ls-files | grep -E '^\.env' ; echo "exit=$?"   # no output — nothing tracked
git ls-files out/                                   # empty — no generated output tracked
grep -E '^\.env|^out/' .gitignore                   # both ignored
```

The live RPC adapter takes an RPC URL, not a key; the demo, tests, and CI run
with no credentials at all.

---

## Changelog

| Date       | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-25 | D3.2: re-checked the posts. No maintainer reply; a third party (neweraXX) commented on #1016 on 2026-12-23 with an implementation of the proposed guard, noted in `docs/oz-review/maintainer-notes.md`.                                                                                                                                                                                                                                                                    |
| 2026-12-21 | Policywright 1.1.0: FrequencyLimitPolicy error codes 3230–3234 → 3930–3934, wasm `e09619c6…` deployed to testnet as `CAY2EY4J…DU2Q` (new default; deployment log). D3.2: OpenZeppelin maintainer notes mapped in `docs/oz-review/maintainer-notes.md`; no replies to our posts. D3.3: Stellar Docs PR #3291 closed unmerged 2026-12-15 (scope). `examples/FrequencyLimitPolicy.rs` regenerated and checked by `test/rust-policy.test.ts`.                                  |
| 2026-12-10 | D3.3 delivered: `policywright@1.0.0` on npm (shasum equals the tagged dry run), tag `v1.0.0` on `6196b7f`, GitHub Release, Stellar Docs PR #3291 updated for npm.                                                                                                                                                                                                                                                                                                          |
| 2026-12-10 | D3.4 delivered on mainnet: account `CBWOI25D…`, install `a75c1be7…`, verify matched, over-cap refused with #3221 (captures in `examples/live/2026-12-10/mainnet/`). D3.3: Stellar Docs PR #3291 opened. Docs site live at nectarlabs.io/policywright/.                                                                                                                                                                                                                     |
| 2026-12-10 | Tranche 3 section added: D3.1–D3.5 with each criterion verbatim, the 2026-12-07 amendment (SCF answer pending), verification steps, and the human blockers (recordings, OZ notes, npm publish, tag after the mainnet run, Stellar Docs PR, mainnet run, docs-site deploy). Header and verify block point at NectarLabsio/policywright.                                                                                                                                     |
| 2026-08-03 | File created. Recorded D1–D8 with reproduction steps and artefact hashes. Added the "Not yet delivered" table after correcting the README's Tranche 2 completion claim.                                                                                                                                                                                                                                                                                                    |
| 2026-08-03 | D1.1 delivered: multi-hash recording of the real claim→swap sequence (committed output + reconciliation table above), simulated-path ingestion with a committed real `simulateTransaction` exchange, typed error taxonomy, capture-driven decoder tests (58 total). Superseded D1's "live path untested / simulated path not built" limits.                                                                                                                                |
| 2026-08-03 | D1.3 delivered: the generated policy as a compiled crate against the real OZ `Policy` trait (25 Rust tests; emitter byte-equality locked in CI), reproducible wasm build, and a hash-verified testnet deployment (`CDSVPSTS…2ZPP`); deploy script + deployment log added; FACTS §1.4–1.6 and §5 record the toolchain, CLI-surface, and deployment facts.                                                                                                                   |
| 2026-08-03 | D1.2 delivered: versioned `context-rule.json` (schema v1) with installable OZ rules and real stock `spending_limit` params, emitted and committed for the real recorded sequence; field-by-field install-signature cross-check kept as a CI test; 28 new network-free tests (86 total). Closed the §4.1/§4.2 divergences.                                                                                                                                                  |
| 2026-08-03 | D1.4 delivered: license switched Apache-2.0 → MIT per the funded plan; CI gains Rust caching and a pinned stellar-cli wasm build with hash reporting; README corrected (SCF #44 / "Record-to-Policy MCP + Agent skill" — the #43 / "OZ accounts policy builder" attribution was wrong — and the CI badge now points at this repo); completion criteria recorded per D1.x; demo script with really-executed expected outputs; `.env.example`, CONTRIBUTING.md, repo topics. |
| 2026-09-17 | T2 blockers clearance: MCP + skill sessions committed; docs site redeployed to production (`policywright.lemmalabs.space`); Freighter preferred path documented BLOCKED-honest; fresh sample-vault hashes; partial demo capture.                                                                                                                                                                                                                                           |
| 2026-09-16 | T2 D2.1–D2.5 evidence sections added (MCP four-tool stdio, Claude skill, dual argument-scope reports, compose+generate, testnet SA install + live verify). Human-recording blockers listed; reality-check + sample-vault S2 linked. Paste-ready form: [TRANCHE2-FORM.md](./TRANCHE2-FORM.md).                                                                                                                                                                              |

## Deployment log

Auto-appended by [scripts/deploy-testnet.sh](../scripts/deploy-testnet.sh);
every row is re-checkable against the testnet explorer links.

### 2026-08-03T05:39:05Z — frequency-limit-policy

| Item                                          | Value                                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract ID                                   | [`CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP`](https://stellar.expert/explorer/testnet/contract/CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP)           |
| Wasm hash (= local sha256, = on-chain sha256) | `42227f2b6150c95a7084bb7c5ff2e7a40793eae39bf0c5dc95bd752d18ee6eed`                                                                                                                |
| Upload tx                                     | (wasm already on-chain; no upload tx)                                                                                                                                             |
| Deploy tx                                     | [`35ddaeaa935af7233dbee577942edfcea2abda1ab12c1cd37d51b4c432236af0`](https://stellar.expert/explorer/testnet/tx/35ddaeaa935af7233dbee577942edfcea2abda1ab12c1cd37d51b4c432236af0) |
| Deployer                                      | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W`                                                                                                                        |

### D2.5 account:create (2026-09-16)

| Field                 | Value                                                                                                       |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| Smart account (C…)    | `CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT`                                                  |
| Delegated signer (G…) | `GAFE247TQEPDPTCE7RIHOEXFD5VEGCJIZGLIHPGAITG2BCZ7ATFY4ZLY`                                                  |
| Network               | testnet                                                                                                     |
| Deploy tx             | `8beb1d4cb94b40a318326c0b056509177ff7c4de33caf7ac28c2ed01c652ac32`                                          |
| Explorer (contract)   | https://stellar.expert/explorer/testnet/contract/CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT   |
| Explorer (deploy tx)  | https://stellar.expert/explorer/testnet/tx/8beb1d4cb94b40a318326c0b056509177ff7c4de33caf7ac28c2ed01c652ac32 |
| Wasm                  | `/workspace/contracts/target/wasm32v1-none/release/oz_smart_account.wasm`                                   |
| Wasm hash             | `413b22531042f9b2588c5cb211c1df2845615fc42a2bcee61190392318b7c578`                                          |
| Source                | `npm run cli -- account:create` (local-signer / stellar-cli)                                                |

Also see [demo-addresses.md](./demo-addresses.md) for the live C-address list.

### D2.5 install + live verify (2026-09-16)

| Field                    | Value                                                                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Smart account            | `CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT`                                                                                |
| Spending-limit wrapper   | `CC4KFQ7SIFVW45FDZ6NSKB4NETCE25CDLXIWK2GTQRT52KZUQESVTFTM` (deploy tx `b1770755c136c504c536d8d129c8504aec3c9ec03a29275d0341d0f488d5c872`) |
| FrequencyLimitPolicy     | `CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP` (pre-existing)                                                                 |
| Install `pw:swap`        | [`5907ecbf…e8da`](https://stellar.expert/explorer/testnet/tx/5907ecbf76be7738fc1468dbfb4023a4833fe63a011dbe73b85268ce9b6fe8da)            |
| Install `pw:harvest`     | [`589faaad…30aa`](https://stellar.expert/explorer/testnet/tx/589faaad0a4ff19fed88b5fe9714f21d930b4b541b9b24469d34868bb54b30aa)            |
| Install `pw:xfer:native` | [`36791fe4…4654`](https://stellar.expert/explorer/testnet/tx/36791fe400463f32654ed8b003c7d7c776e5fe9775bc3631ff835e1a41a44654)            |
| Live verify              | green — 3 CallContract rules                                                                                                              |
| Signing                  | local-signer fallback (OZ Delegated AuthPayload); Freighter preferred when available                                                      |
| Source                   | `examples/live/context-rule.json` emitter output unmodified (ScVal wire encoding only)                                                    |

### 2026-12-07T19:18:17Z — frequency-limit-policy

| Item                                          | Value                                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract ID                                   | [`CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH`](https://stellar.expert/explorer/testnet/contract/CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH)           |
| Wasm hash (= local sha256, = on-chain sha256) | `45c946eb29982fabb80b8f7e76a273f6ac8ce8edd1421e7bd295b0a5db7d6b7f`                                                                                                                |
| Upload tx                                     | [`ae4e7d590e35359e090adbb30e1a05bc9c75baca1f2c72fe015c7b4f0dc0e132`](https://stellar.expert/explorer/testnet/tx/ae4e7d590e35359e090adbb30e1a05bc9c75baca1f2c72fe015c7b4f0dc0e132) |
| Deploy tx                                     | [`4b3306d4995a0ae9a419036209cc1372a97e7d357fc5a39d678c2c411feaefe6`](https://stellar.expert/explorer/testnet/tx/4b3306d4995a0ae9a419036209cc1372a97e7d357fc5a39d678c2c411feaefe6) |
| Deployer                                      | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W`                                                                                                                        |

### 2026-12-07 — Tranche 3 on-chain enforcement proof (testnet)

Built with stellar-cli 27.1.0 against stellar-accounts 0.7.3. Full case table
and raw captures:
[examples/live/2026-12-08/prove/](../examples/live/2026-12-08/prove/README.md).
Facts: [FACTS.md §7.10](../docs/FACTS.md).

| Field                                                                     | Value                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Smart account (`npm run cli -- account:create`)                           | [`CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D`](https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D)                                                                                                                                                                                               |
| Smart account wasm sha256 (`oz_smart_account.wasm`)                       | `4bf6ab603124cc455c5908628ea04f0d59b57aad45209025e74e55a0b5c07737`                                                                                                                                                                                                                                                                                                    |
| Smart account deploy tx                                                   | [`f46395066af2d27592075e9f13f6e7ebad2f5a2912b414e9103821bad1a432be`](https://stellar.expert/explorer/testnet/tx/f46395066af2d27592075e9f13f6e7ebad2f5a2912b414e9103821bad1a432be)                                                                                                                                                                                     |
| Owner signer (rule 0, Default)                                            | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W`                                                                                                                                                                                                                                                                                                            |
| Stock `spending_limit` wrapper                                            | [`CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA`](https://stellar.expert/explorer/testnet/contract/CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA)                                                                                                                                                                                               |
| Wrapper wasm sha256 (`spending_limit_policy.wasm`; on-chain equals local) | `b8131a83135af9fa3dfab9b23a6ec8c53b46f0671e0bbd4177980dda8a7efd49`                                                                                                                                                                                                                                                                                                    |
| Wrapper upload / deploy tx                                                | [`1505844148d2a5886bc56618dd944d26b6967cf1d2eba64f79ca19defd5765d8`](https://stellar.expert/explorer/testnet/tx/1505844148d2a5886bc56618dd944d26b6967cf1d2eba64f79ca19defd5765d8) / [`168f0dec38074f8b425f7fa512c37b8f561856885f71e256a65ce76d824f5b3e`](https://stellar.expert/explorer/testnet/tx/168f0dec38074f8b425f7fa512c37b8f561856885f71e256a65ce76d824f5b3e) |
| Rule 1 `pw:transfer` install tx                                           | [`025b4d67df459e8d71d88517175a08a63c2f5c58fdb70ef8bd592472f67368b3`](https://stellar.expert/explorer/testnet/tx/025b4d67df459e8d71d88517175a08a63c2f5c58fdb70ef8bd592472f67368b3)                                                                                                                                                                                     |
| Delegate signer (rule 1 only)                                             | `GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ`                                                                                                                                                                                                                                                                                                            |
| PWT test-asset SAC (out-of-scope target)                                  | `CDAWH4G7EXIMH5D3INO3DBXYBAQCWW6NXQ3OFVLR66XMQRAR3TFI2S42` (deploy [`824f91c2…2a5f`](https://stellar.expert/explorer/testnet/tx/824f91c2f76d2bf26ac8efd4bd2b13562dcaf9e28f07ad82696d81e2ca972a5f))                                                                                                                                                                    |

### 2026-12-07T21:00:57Z — frequency-limit-policy

| Item                                          | Value                                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract ID                                   | [`CASHG63RQLMP436SKVSXSAKMRU2OQQN4ZBVYGSMFCKESOQKXMJBOVWLX`](https://stellar.expert/explorer/testnet/contract/CASHG63RQLMP436SKVSXSAKMRU2OQQN4ZBVYGSMFCKESOQKXMJBOVWLX)           |
| Wasm hash (= local sha256, = on-chain sha256) | `6d5e844e6612d76b0f9fec613d6ac692d6e47cdb8af2345b82ab2ae08927cfcf`                                                                                                                |
| Upload tx                                     | [`a8954c455b98f7b0f7afa522b8297b15061f9830f197cb231536d369ad21ad2a`](https://stellar.expert/explorer/testnet/tx/a8954c455b98f7b0f7afa522b8297b15061f9830f197cb231536d369ad21ad2a) |
| Deploy tx                                     | [`a6c1ad0b5c52a31d96a7860e8252f5696ebf6dc5b29e3a6051c7098d7cc5119b`](https://stellar.expert/explorer/testnet/tx/a6c1ad0b5c52a31d96a7860e8252f5696ebf6dc5b29e3a6051c7098d7cc5119b) |
| Deployer                                      | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W`                                                                                                                        |

### 2026-12-21T03:18:01Z — frequency-limit-policy

| Item                                          | Value                                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract ID                                   | [`CAY2EY4J6ZHWNFL5EBNROKBT4M2AQG2BMVYZBYWCOSYHOE47A2KMDU2Q`](https://stellar.expert/explorer/testnet/contract/CAY2EY4J6ZHWNFL5EBNROKBT4M2AQG2BMVYZBYWCOSYHOE47A2KMDU2Q)           |
| Wasm hash (= local sha256, = on-chain sha256) | `e09619c63ed8c2357b639b3bd942b2ffc1b2a0f588e8da7553b5ae5376788e8a`                                                                                                                |
| Upload tx                                     | [`833c028ab377a9e34a123a8ae66b68a3cb35b4244ec6709180e53e50f31051c9`](https://stellar.expert/explorer/testnet/tx/833c028ab377a9e34a123a8ae66b68a3cb35b4244ec6709180e53e50f31051c9) |
| Deploy tx                                     | [`27ab3cd4a6894dddccd4437ac201244626a5ab232dbe0c1c22ec519d46f54c97`](https://stellar.expert/explorer/testnet/tx/27ab3cd4a6894dddccd4437ac201244626a5ab232dbe0c1c22ec519d46f54c97) |
| Deployer                                      | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W`                                                                                                                        |
