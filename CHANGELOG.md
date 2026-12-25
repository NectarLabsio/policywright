# Changelog

All notable changes to this project. Versions follow
[Semantic Versioning](https://semver.org/). Built in response to the SCF 'OZ
accounts policy builder' RFP (Q2 2026), funded in round SCF #44 as the awarded
submission 'Record-to-Policy MCP + Agent skill.'

## [1.1.0] — 2026-12-21

### Changed

- The generated FrequencyLimitPolicy's error codes move from 3230–3234 to
  3930–3934 (`SmartAccountNotInstalled` 3930, `CallLimitExceeded` 3931,
  `InvalidWindowOrLimit` 3932, `AlreadyInstalled` 3933,
  `NoSignerAuthenticated` 3934). OpenZeppelin reserves 3900–3999 for
  third-party smart-account policies (`Architecture.md`, from v0.8.0), and
  from v0.9.0-rc.1 3230–3239 is its `SocialRecoveryError`. Nothing else in
  the contract changed. New wasm `e09619c6…8e8a`, deployed on testnet as
  `CAY2EY4J…DU2Q`, which is now the default (`DEFAULT_FREQUENCY_POLICY`).
  Instances deployed earlier, including `CASHG63R…VWLX`, keep returning
  3230–3234. FACTS §7.15.
- Live `verify` recognises the frequency policy by its address, which
  defaults to the new instance. To verify a rule installed against the
  1.0.0 default, pass `--frequency-policy CASHG63R…VWLX` (MCP:
  `frequencyPolicyAddress`); otherwise its parameters are reported as
  unverifiable.

### Fixed

- `examples/FrequencyLimitPolicy.rs` had not been regenerated since the
  signer check (1.0.0): it still ignored `authenticated_signers`. It now
  equals the emitter output and the crate, and `test/rust-policy.test.ts`
  checks it.
- The install guide's example commands used the Tranche 1 instance
  `CDSVPSTS…`, which has no signer check, and named it as the default. They
  now use the 1.1.0 default.

### Documentation

- `docs/oz-review/maintainer-notes.md` maps the OpenZeppelin maintainer notes
  that bear on Policywright to what was done about each. None of them is a
  reply to our posts. The review package and THREAT-MODEL TM-10 now list
  three known issues those notes raise: the policy event is not proof that
  the call ran, it embeds the full call context, and the whole history is
  rewritten on every call.
- Corrected statements in the review package: the design guidance on
  OpenZeppelin #1003 was not a review of Policywright, and proposal B (#1016)
  does not cover a swap route or a minimum output.
- The Stellar Docs PR (stellar/stellar-docs#3291) is recorded as closed
  unmerged on 2026-12-15.

## [1.0.0] — 2026-12-10

First versioned release: the CLI (`policywright`), the MCP server
(`policywright-mcp`), the library entry point and the agent skill, all at
1.0.0. Targets OpenZeppelin `stellar-accounts` 0.7.3 and `soroban-sdk` 26.1.0.

### Added

- `prove`: runs one call through a smart account as a Delegated(G) signer and
  captures the on-chain outcome. A rejection names the contract and error
  code, decoded from diagnostic events. CLI only; testnet by default, mainnet
  gated as below.
- On-chain enforcement proof on testnet. A synthesized rule permitted the
  in-scope transfer and rejected an over-cap, an out-of-scope, a
  non-`transfer` and an over-frequency call
  (`examples/live/2026-12-08/prove/`).
- Three walkthroughs executed on testnet, each with captures re-decoded by
  `test/walkthroughs.test.ts` (`docs/walkthroughs/`): a SEP-41 subscription,
  a bounded Soroswap delegation and a Blend yield claim. They show what the
  synthesized rules enforce on-chain and what they do not. A rule on the
  Blend pool, synthesized from a `claim`, admitted a collateral withdrawal to
  the delegate (THREAT-MODEL TM-2).
- Library entry point (`import … from 'policywright'`) exposing the same
  record, synthesize, simulate and verify functions the CLI and MCP server
  use.
- `prove --empty-signer-set` authorizes with no signer in the AuthPayload, to
  test whether a rule's policies refuse unsigned calls.
- OpenZeppelin review package (`docs/oz-review/`), with draft texts for an
  upstream comment and issue.
- `install --network mainnet`, gated: an explicit flag (`STELLAR_NETWORK` in
  `.env` is refused), separate `POLICYWRIGHT_MAINNET_*` keys, and each rule's
  simulated fee shown before a typed `mainnet` confirmation on an interactive
  terminal. `--frequency-policy` is refused on mainnet.
- D3.4 run on mainnet on 2026-12-10 (FACTS §7.14,
  `examples/live/2026-12-10/mainnet/`, re-checked by
  `test/mainnet-run.test.ts`). An owner payment was recorded from mainnet and
  synthesized compose-only. The rule was installed for a delegate on account
  `CBWOI25D…` against the stock v0.8.0 `spending_limit` `CDB2CVES…`
  (`a75c1be7…`) and verified. The delegate's in-scope payment succeeded, and
  the over-cap payment was refused on-chain with #3221. No Policywright-authored
  contract is on mainnet.
- `POLICYWRIGHT_MAINNET_RPC_URL` (https only) replaces the default mainnet RPC
  for every read and for the stellar-cli calls.
- `account:create --wasm-hash` deploys an instance of an already-uploaded
  account wasm and uploads nothing. On mainnet it accepts only allow-listed
  OpenZeppelin builds (today the v0.7.3 `multisig-account-example`,
  `203e2970…`, rebuilt byte for byte). `account:fund` moves native XLM into a
  smart account (mainnet cap 5 XLM). `prove --network mainnet` signs only
  with `POLICYWRIGHT_MAINNET_*` keys. All three show the fee and wait for a
  typed `mainnet`.
- D3.4 path decided (FACTS §7.13) and rehearsed on testnet with the same
  OpenZeppelin wasms as the mainnet run: account created, rule synthesized in
  compose-only mode, installed against the stock v0.8.0 `spending_limit`,
  verified, in-scope payment accepted and over-cap payment refused on-chain
  with #3221 (`examples/live/2026-12-08/mainnet-rehearsal/`).
- `synth` / `simulate --compose-only` (MCP `composeOnly`): stock OpenZeppelin
  policies only, no generated FrequencyLimitPolicy. A rule left with no stock
  policy is signer-only, with a warning.
- `docs/THREAT-MODEL.md` and `docs/COVERAGE-REPORT.md`, plus CI coverage
  floors and a secret-seed scan over every tracked file.
- `simulate` lists deviations: scenarios that missed their expected decision.
  It exits 2 when there are any, and the MCP tool returns them as
  `deviations`.

### Security

- The generated FrequencyLimitPolicy ignored `authenticated_signers`. On a
  rule where it was the only policy, a call with no signer passed, up to the
  frequency limit. `enforce` now refuses an empty signer set (#3234
  `NoSignerAuthenticated`), as stock `spending_limit` does. New wasm
  `6d5e844e…cfcf`, deployed on testnet as `CASHG63R…VWLX`, which is now the
  default. THREAT-MODEL TM-10, FACTS §7.12.

### Changed

- In compose-only mode the `synth` summary no longer mentions generated Rust;
  it says every policy is a stock OpenZeppelin policy.

- `stellar-accounts` 0.7.2 → 0.7.3 for GHSA-jpg9-m7w4-c7wc. The generated
  FrequencyLimitPolicy rebuilt reproducibly to wasm `45c946eb…6b7f`,
  deployed on testnet as `CAHJ2VL7…6FTH`, then to `6d5e844e…` with the fix
  under Security.
- The Delegated(G) signer authorizes any host function with per-context rule
  ids, not only `add_context_rule`. The account sequence comes from RPC, not
  Horizon.
- Live `verify` needs no key. It reads with a random public source account.
- The generated-code banner reads "Generated contracts are illustrative and
  unaudited — not for production deployment until independently reviewed."
- The MCP server reports the package version.
- The documentation site moved to <https://nectarlabs.io/policywright/>
  (Astro `base: '/policywright'`) and links to the canonical repository,
  github.com/NectarLabsio/policywright. It was policywright.lemmalabs.space,
  linking to kunal-drall/policywright.
- The dry-run report header says that no installed policy enforces swap
  routes on-chain, with `constrainArguments` on or off.

### Fixed

- `verify --network mainnet` passed stellar-cli a `--network mainnet` alias
  that does not exist, so every read failed. Mainnet reads now name the RPC
  and passphrase.
- `install --network mainnet` printed `STELLAR_SECRET_KEY` as its signing key;
  it signs with `POLICYWRIGHT_MAINNET_SECRET_KEY` and now says so.
- `context-rule.json` named stellar-accounts v0.7.2 as its install target
  after the upgrade. It now names v0.7.3 (commit `252b35fe`).
- THREAT-MODEL TM-3 said a swap recipient could be redirected with the
  account's input pulled under the cap. The Soroswap router charges `to`
  itself, so that path does not touch the account.
- `verify` reports rules whose `valid_until` ledger has passed. Before, an
  expired rule compared as a match.
- `verify` finds rules after removed ones. OZ rule ids have gaps; the old walk
  read ids 0..count-1.
- `record` warns when the subject appears in a transaction but moved nothing.
- `synthesize` notes when no argument constraints or no spend cap were
  derived. The `simulate` permit reason no longer names checks that do not
  exist.

## [0.1.0] — 2026-09-16

Pre-release, never tagged. Tranches 1 and 2 of the funded plan:

- recording layer (fixture, live RPC, simulation);
- least-privilege synthesizer emitting installable OZ context rules;
- dry-run harness with optional argument constraints;
- generated FrequencyLimitPolicy (compiled against the OZ `Policy` trait,
  reproducible build, testnet deployment);
- four-tool MCP stdio server;
- agent skill;
- testnet `account:create`, `install` and live `verify`.

History: <https://github.com/NectarLabsio/policywright/commits/main>.
