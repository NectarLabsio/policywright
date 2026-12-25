# policywright

[![CI](https://github.com/NectarLabsio/policywright/actions/workflows/ci.yml/badge.svg)](https://github.com/NectarLabsio/policywright/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Policywright turns a transaction a user already performed (or simulated) into the
least-privilege [OpenZeppelin smart-account](https://docs.openzeppelin.com/stellar-contracts/accounts/smart-account)
authorization that permits exactly that flow — a context rule plus the minimum set of
policies — and lets them verify it with a dry-run before installing.

The worked example throughout is a Stellar/Soroban flow: a **Blend** pool emissions claim
(BLND in) followed by a **Soroswap** exact-input swap of that BLND into **USDC** (BLND
out, USDC in).

## How it works

```
RecordedTx ─▶ synthesize ─▶ SmartAccountSpec ─▶ emit ─┬─▶ spec.json
 (fixture or                (context rules +          ├─▶ context-rule.json
  live RPC)                  minimal policies)         ├─▶ summary.txt
                                  │                    └─▶ FrequencyLimitPolicy.rs
                                  └─▶ dry-run simulator ─▶ permit / deny / flag report
```

1. **Record** — capture a transaction as a normalised `RecordedTx` (scoped contract
   calls + token in/out flows). Sourced from the baked-in offline fixture or, on demand,
   from a live Soroban RPC node.
2. **Synthesize** — derive a least-privilege `SmartAccountSpec`:
   - a context rule scoped to the exact `(contract, function)` pairs observed;
   - a **gross-outflow** spending-limit policy per asset that left the account (an asset
     received and then sent — like BLND here — nets to ~zero but is still capped on the
     gross amount it moved out);
   - **no cap** for assets that only flowed in (e.g. the USDC received) — the
     minimal-permission case;
   - an always-on frequency-limit policy.
3. **Emit** — render the spec as JSON, a human-readable summary, an _illustrative_
   custom Rust policy, and **`context-rule.json`**: the installable OpenZeppelin
   context rules (one `CallContract` rule per contract, plus a rule per token whose
   `transfer` the subject authorized — where the **stock `spending_limit`** attaches
   with its real install params, `{ spending_limit: i128, period_ledgers: u32 }`).
   Units are converted to the on-chain ledger basis, every param shape carries its OZ
   source citation, and anything the stock policies cannot express is recorded as a
   delta note rather than emitted in a shape the real contract would reject. Schema:
   [docs/context-rule-schema.md](docs/context-rule-schema.md).
4. **Simulate** — dry-run candidate calls against the spec and report whether each would
   be permitted or denied (and why), before anything is installed on-chain.

## Quickstart

```bash
npm ci
npm run demo
```

`npm run demo` records the fixture, synthesizes the spec, emits the artefacts to `out/`,
and runs the dry-run scenarios — asserting each behaves as expected. It exits non-zero if
any scenario deviates, so it doubles as a smoke test. It needs no network access.

### Install the package

Version 1.0.0 is on npm as [`policywright`](https://www.npmjs.com/package/policywright)
(published 2026-12-10, release
[v1.0.0](https://github.com/NectarLabsio/policywright/releases/tag/v1.0.0)):

```bash
npm install policywright
npx policywright synth --input node_modules/policywright/examples/live/recorded-claim-swap.json
npx policywright simulate --input node_modules/policywright/examples/live/recorded-claim-swap.json
```

### Agent quickstart

In the project your agent works in, after the install above:

1. Register the MCP server in `.mcp.json` (Claude Code) or your client's
   equivalent:

   ```json
   {
     "mcpServers": {
       "policywright": { "command": "npx", "args": ["policywright-mcp"] }
     }
   }
   ```

   The server exposes four tools, `record`, `synthesize`, `simulate` and
   `verify`, and no install tool. Network and RPC endpoint come from tool
   arguments or `STELLAR_NETWORK` / `STELLAR_RPC_URL`. The server holds no
   keys and never signs.

2. Add the skill:

   ```bash
   mkdir -p .claude/skills
   cp -R node_modules/policywright/skills/policywright .claude/skills/
   ```

Installing a rule on a smart account stays a separate CLI step that a person
signs ([docs/smart-account-install.md](docs/smart-account-install.md)).

The published `bin` entries are the compiled CLI (`dist/cli.js`) and the MCP
server (`dist/mcp/server.js`). The golden live sequence
artefact the Commands table refers to is
[`examples/live/recorded-claim-swap.json`](examples/live/recorded-claim-swap.json)
(committed recording — not the offline fixture). Dev scripts (`npm run cli`, etc.)
still use `tsx` against `src/` and require a full clone + `npm ci`.

## Commands

| Command                                                                                                      | What it does                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run demo`                                                                                               | End-to-end pipeline + dry-run self-check (offline).                                                                                                       |
| `npm run cli -- synth [--input <recorded.json>]`                                                             | Synthesize from the fixture (or a saved record output, e.g. `examples/live/recorded-claim-swap.json`) and print the summary, spec, and context-rule JSON. |
| `npm run cli -- simulate`                                                                                    | Run the dry-run scenarios against the fixture's spec.                                                                                                     |
| `npm run record -- <txHash>... [--account <G\|C>] [--network testnet\|mainnet\|futurenet] [--rpc-url <url>]` | Fetch live transaction(s) by hash and print one merged recording. `record --from-simulation <file>` ingests a saved simulation instead.                   |

The live `record` path is optional: the network fetch itself is not exercised by the demo
or tests, but its decoders and multi-hash merge logic run network-free in
[test/recorder.test.ts](test/recorder.test.ts) against the committed raw captures of real
testnet transactions in [examples/live/](examples/live/). Given valid transaction hashes
within the RPC node's retention window, it decodes the `InvokeContract` calls and
CAP-67/SEP-41 token events into one merged `RecordedTx`, resolving each token's symbol/
decimals from its SAC metadata (with an explicit `resolved: false` fallback when that is
not possible). `--account <G…|C…>` names the subject whose authorizations are scoped;
`--from-simulation <file>` ingests a saved `simulateTransaction` exchange instead.
Not-found, failed, and decode failures return clear, actionable typed errors.
A hash that exists only on another network surfaces as `TX_NOT_FOUND` with an
explicit “check the hash is on the right network” hint (not a separate code).

## Configuration

`synth` and `simulate` accept overrides for the synthesis knobs; anything omitted keeps
its default.

| Flag                        | Default         | Meaning                                           |
| --------------------------- | --------------- | ------------------------------------------------- |
| `--lifetime <secs>`         | `2592000` (30d) | Context-rule lifetime (sets `valid_until`).       |
| `--spend-window <secs>`     | `86400` (1d)    | Rolling window the spend cap is measured over.    |
| `--cap-multiplier <number>` | `1.1`           | Cap = observed gross outflow × this (rounded up). |
| `--frequency-window <secs>` | `86400` (1d)    | Rolling window for the frequency limit.           |
| `--frequency-max <count>`   | `5`             | Max calls allowed within the frequency window.    |
| `--constrain-arguments`     | off             | Enforce the swap-path token set (see below).      |

```bash
npm run cli -- synth --lifetime 604800 --cap-multiplier 1.25
npm run cli -- simulate --constrain-arguments
```

## Argument-level scope (`--constrain-arguments`)

> Argument-level scope is **Tranche 2** scope that landed early. It is off by default and
> the Tranche 1 pipeline does not depend on it. See [docs/T2-NOTES.md](docs/T2-NOTES.md).

The synthesizer always records the set of token addresses a swap `path` touched (surfaced
as `argumentScopes` in the spec). What that observation does depends on the flag:

- **Off (default):** the prior behaviour is preserved — a candidate swap routing through a
  token never observed is **flagged** (advisory), not denied.
- **On:** the observation becomes an enforced policy — the same swap is **denied** (the
  route-through-an-unobserved-token scenario in the demo).

**Limits.** This constrains the _set of tokens the path may touch_, not the ordering,
intermediate-hop count, or amounts. A multi-hop route through only-observed tokens is
allowed; amount bounds are the spending-limit policy's job. It currently covers the swap
`path` argument only. Full derivation rules, limits, and commands to reproduce the
committed dual reports on the live claim→swap sequence are in
[docs/argument-scope.md](docs/argument-scope.md).

## The generated Rust policy is illustrative

The emitted `FrequencyLimitPolicy.rs` implements OpenZeppelin's real `Policy` trait
(`install` / `enforce` / `uninstall`, with `enforce` rejecting by panicking) and is
byte-identical to the compiled-and-tested crate at
[contracts/frequency-limit-policy](contracts/frequency-limit-policy) (25 Rust tests
against `stellar-accounts` v0.7.2; equality locked by
[test/rust-policy.test.ts](test/rust-policy.test.ts)). **It is not audited; deployment is
TESTNET-only and it must never be deployed to mainnet or used to guard real value** —
every generated Rust file is stamped with that warning, and the emitted summary carries
the same note.

## Development

| Script                                    | Purpose                                                      |
| ----------------------------------------- | ------------------------------------------------------------ |
| `npm test`                                | Run the Vitest suite.                                        |
| `npm run test:coverage`                   | Run tests with coverage (synthesizer + simulator held ≥90%). |
| `npm run lint`                            | ESLint (typescript-eslint, type-checked rules).              |
| `npm run format:check` / `npm run format` | Check / apply Prettier.                                      |
| `npm run typecheck`                       | `tsc --noEmit`.                                              |
| `npm run build`                           | Emit `dist/` (`tsconfig.build.json`).                        |

CI ([ci.yml](.github/workflows/ci.yml)) is configured for pushes to `main` and pull
requests, with three jobs: **build** (npm ci → lint → format:check → typecheck → test →
demo), **site** (docs-site build), and **contracts** (pinned Rust 1.97.1: `cargo fmt
--check` → `clippy -D warnings` → `cargo test`, then a `stellar contract build` of the
policy crate with the same pinned stellar-cli 27.1.0 used for the testnet deploy). Both
toolchains are cached. Because this repository is a GitHub fork, runs are currently
dispatched manually and cited per deliverable in
[evidence/EVIDENCE.md](evidence/EVIDENCE.md) (see the CI-trigger note there).

## Project layout

| Path                                   | Purpose                                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `src/types.ts`                         | Core domain types (single source of truth).                                                                      |
| `src/sources/fixture.ts`               | Loads the baked-in offline recording.                                                                            |
| `src/sources/rpc.ts`                   | Optional live Soroban RPC adapter.                                                                               |
| `src/synthesizer.ts`                   | `RecordedTx` → `SmartAccountSpec`.                                                                               |
| `src/emitter.ts`, `src/rust-policy.ts` | Render spec JSON, context-rule JSON, summary, and Rust.                                                          |
| `src/simulate.ts`                      | Dry-run evaluator + scenarios + report.                                                                          |
| `src/demo.ts`, `src/cli.ts`            | Demo orchestration and CLI.                                                                                      |
| `fixtures/recorded-tx.json`            | The committed offline recording.                                                                                 |
| `contracts/`                           | Rust workspace: the compiled-and-tested frequency-limit-policy crate (source of truth for the emitted template). |
| `scripts/deploy-testnet.sh`            | Testnet-only build + upload + deploy + hash-verify; appends the deployment log to evidence/EVIDENCE.md.          |

See [docs/architecture.md](docs/architecture.md) for the design in depth, and
[docs/compose-vs-generate.md](docs/compose-vs-generate.md) for when the
synthesizer composes stock OZ policies vs generates `FrequencyLimitPolicy`.

## Documentation site

[`site/`](site/) contains the public documentation site
(<https://nectarlabs.io/policywright/>), built with Astro + Starlight. It is
fully static — no backend, no analytics — with built-in Pagefind search. The
build uses `base: '/policywright'`, so every page and asset is served under
`/policywright/`.

```bash
cd site
npm ci
npm run dev     # local dev server, at http://localhost:4321/policywright/
npm run build   # static build to site/dist/
```

CI builds the site on every push and pull request (the `site` job in
[ci.yml](.github/workflows/ci.yml)).

### Deploying to nectarlabs.io/policywright/

Live at <https://nectarlabs.io/policywright/> since 2026-12-10.

1. **The docs project** (`policywright-docs` on Vercel). Deploy from `site/`
   with `vercel deploy --prod`. [site/vercel.json](site/vercel.json) builds
   the site, places the output under `policywright/` (the Astro `base`), and
   redirects every other path there. The pages are then served at
   `https://policywright-docs.vercel.app/policywright/`.
2. **nectarlabs.io** (Vercel project `nectar-app`). A project routing rule,
   set in the Vercel dashboard (Routing), rewrites
   `^/policywright(/.*)?$` on host `nectarlabs.io` to
   `https://policywright-docs.vercel.app/policywright$1`. It needs no change
   to the `nectar-app` code or a redeploy of it.

## Deliverables

Built in response to the SCF 'OZ accounts policy builder' RFP (Q2 2026), funded
in round SCF #44 as the awarded submission
["Record-to-Policy MCP + Agent skill"](https://communityfund.stellar.org/project/policywright-j8x).
All dates are targets. The table tracks the funded deliverables and what is
actually verifiable in this repository today — see
[the roadmap](https://nectarlabs.io/policywright/roadmap/) for the full plan
and [evidence/EVIDENCE.md](evidence/EVIDENCE.md) for reviewer steps.

| Tranche                | Target      | Deliverables                                                                                                                                        | Status (2026-12-21)                                                                                                                                                                                                                                                                           |
| ---------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1 — MVP (testnet)     | 31 Aug 2026 | Recording layer (live + simulated); least-privilege synthesizer; generated-policy compile + testnet deploy; open-source CLI + CI                    | Delivered and approved (D1.1–D1.4)                                                                                                                                                                                                                                                            |
| T2 — Testnet expansion | 15 Oct 2026 | MCP server; Claude skill; dry-run harness + argument-level scope; net-new policy codegen with storage segregation; wallet integration               | Delivered and approved (D2.1–D2.5)                                                                                                                                                                                                                                                            |
| T3 — Mainnet launch    | 30 Nov 2026 | Three end-to-end walkthroughs; OpenZeppelin validation; production release; mainnet demonstration; audit readiness (threat model + coverage report) | D3.1, D3.2 and D3.5 delivered; D3.4 delivered on mainnet ([run](examples/live/2026-12-10/mainnet/README.md)); D3.3 delivered (npm `policywright@1.0.0`, tag `v1.0.0`, Stellar Docs PR opened, closed unmerged 2026-12-15). Human steps: [EVIDENCE.md](evidence/EVIDENCE.md#tranche-3--d31d35) |

**Verifiable today.** The recording layer (fixture, live RPC, simulation), the
synthesizer and emitter, the dry-run harness, the four-tool MCP server, the
skill, the CLI (`account:create`, `account:fund`, `install`, `verify`,
`prove`), and Vitest + Rust tests in CI. On testnet: the enforcement proof
([examples/live/2026-12-08/prove/](examples/live/2026-12-08/prove/README.md)),
the three [walkthroughs](docs/walkthroughs/README.md) and the
[mainnet rehearsal](examples/live/2026-12-08/mainnet-rehearsal/). On mainnet:
the [D3.4 run](examples/live/2026-12-10/mainnet/README.md), smart account
[`CBWOI25D…`](https://stellar.expert/explorer/public/contract/CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU). The rules
installed on the Tranche 2 account `CAXBVHXP…` have since expired; that
evidence stands as history. Paste-ready forms:
[TRANCHE2-FORM.md](evidence/TRANCHE2-FORM.md),
[TRANCHE3-FORM.md](evidence/TRANCHE3-FORM.md).

## Acknowledgements

policywright extends the prior art of **[kalepail/pollywallet](https://github.com/kalepail/pollywallet)**
by Tyler van der Hoeven — a passkey-secured smart-wallet demo on Stellar that deploys
OpenZeppelin smart-account contracts on Soroban and submits through an OZ Channels relayer
(in the lineage of [`passkey-kit`](https://github.com/kalepail/passkey-kit) and the
WebAuthn smart-wallet work).

Stated plainly:

- **Adopts** — OpenZeppelin's Stellar smart-account model (context rules + policies) and
  Soroban's account-abstraction primitives that pollywallet demonstrates.
- **Extends** — pollywallet shows how to _create and operate_ a smart wallet; policywright
  adds the missing step of _deriving the least-privilege authorization from a transaction
  the user already performed_, plus an offline dry-run to verify it before installing.
- **Replaces** — nothing in pollywallet. This is a complementary authoring/verification
  tool, not a wallet. It relays nothing and holds no key of its own. Every on-chain action
  is a CLI step signed with the user's own key: deploying the generated policy contract
  ([scripts/deploy-testnet.sh](scripts/deploy-testnet.sh), testnet only), and
  `account:create`, `account:fund`, `install` and `prove`. These run on testnet by
  default; mainnet needs `--network mainnet`, a separate key and a typed confirmation, and
  no Policywright-authored contract goes to mainnet. The MCP server signs and submits
  nothing.
