# Coverage report

Measured 2026-12-08 after the TM-10 fix, the mainnet rails and the D3.4
rehearsal tooling: 223 TypeScript tests in 18 files and 34 Rust tests, all
passing. This report states what the tests
exercise, what they do not, and which threats in
[THREAT-MODEL.md](THREAT-MODEL.md) each gap touches.

## Reproduce

```sh
npm ci
npm run test:coverage                     # Vitest + v8; enforces the floors in vitest.config.ts
cd contracts && cargo llvm-cov --locked --summary-only   # Rust (cargo-llvm-cov 0.9.2)
```

On macOS external volumes, delete AppleDouble `._*` files under
`contracts/target/llvm-cov-target/` before `cargo llvm-cov report`, or the
profile merge fails.

## TypeScript (Vitest, v8)

Totals: statements and lines **54.57%** (3036/5563), branches **69.34%**
(683/985), functions **80.30%** (159/198).

### Pure core (synthesis and dry-run)

These modules decide what a rule permits. Coverage floors are enforced in CI.

| File                     | Lines  | Branches | Functions | Floor (lines / branches) |
| ------------------------ | ------ | -------- | --------- | ------------------------ |
| `src/synthesizer.ts`     | 97.50% | 94.48%   | 100%      | 90 / 85                  |
| `src/simulate.ts`        | 97.61% | 94.59%   | 100%      | 90 / 85                  |
| `src/rust-policy.ts`     | 100%   | 100%     | 100%      | 100 / 100                |
| `src/emitter.ts`         | 90.86% | 74.46%   | 100%      | 85 / 58                  |
| `src/sources/decode.ts`  | 81.69% | 72.10%   | 100%      | 80 / 70                  |
| `src/install/args.ts`    | 75.86% | 42.42%   | 100%      | 75 / 40                  |
| `src/install/prepare.ts` | 84.93% | 50.00%   | 100%      | 84 / 45                  |
| `src/verify/diff.ts`     | 64.62% | 55.75%   | 83.33%    | 62 / 53                  |

### Recorder inputs

| File                        | Lines  | Branches |
| --------------------------- | ------ | -------- |
| `src/sources/recorded.ts`   | 70.76% | 51.85%   |
| `src/sources/simulation.ts` | 73.65% | 62.74%   |
| `src/sources/fixture.ts`    | 71.42% | 45.00%   |
| `src/sources/rpc.ts`        | 28.67% | 36.36%   |

### Exercised outside v8's view

These modules run in a subprocess or against the live chain, so v8 reports
little or no coverage for them. Each is exercised as follows.

| File                                                  | v8 lines  | How it is exercised                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/mcp/server.ts`, `tools.ts`, `errors.ts`          | 0%        | `test/mcp-stdio.test.ts` spawns the server over stdio: four-tool listing, each tool, error envelopes                                                                                                                                                                                                               |
| `src/cli.ts`                                          | 0%        | `test/cli-simulate.test.ts` (subprocess, exit codes); `npm run demo` in CI; the live runs below                                                                                                                                                                                                                    |
| `src/install/sign-delegated.ts`                       | 22.16%    | Pure helpers unit-tested (`test/prove.test.ts`), including the empty signer set. The signing path ran live: installs and every `prove` transaction (FACTS §7.10–§7.13)                                                                                                                                             |
| `src/install/prove.ts`                                | 65.87%    | Rejection decoder and mainnet key rules unit-tested; every committed capture re-decoded (`test/prove.test.ts`, `test/walkthroughs.test.ts`, `test/mainnet-rehearsal.test.ts`); command ran live                                                                                                                    |
| `src/install/submit-source.ts`, `src/account/fund.ts` | 45% / 65% | Mainnet refusals and the source-only auth check unit-tested (`test/account-mainnet.test.ts`); ran live in the D3.4 rehearsal (FACTS §7.13)                                                                                                                                                                         |
| `src/verify/fetch.ts`                                 | 49.36%    | Rule walk and keyless reads tested with a stubbed stellar-cli (`test/verify-fetch.test.ts`); live verify on `CA5PHZEK…WZ4D` returned `ok`                                                                                                                                                                          |
| `src/install/submit.ts`, `src/account/create.ts`      | 11% / 42% | Mainnet guards, the account-wasm allowlist, the deploy encoding and contract-ID derivation (checked against the Smart Account Kit's published salts) unit-tested (`test/install-network.test.ts`, `test/account-mainnet.test.ts`); live: deploys `f4639506…` and `08d53ec9…`, installs `025b4d67…` and `19a2b976…` |
| `src/network.ts`, `src/cli-env.ts`                    | 19% / 47% | Identity rules, network arguments and fee formatting unit-tested (`test/install-network.test.ts`); RPC calls run on every live path above                                                                                                                                                                          |

## Rust (cargo-llvm-cov, host target)

| Crate                                                            | Tests  | Lines                | Regions    | Functions  |
| ---------------------------------------------------------------- | ------ | -------------------- | ---------- | ---------- |
| `frequency-limit-policy` (generated, deployed to testnet)        | 28     | 97.03% (98/101)      | 97.86%     | 72.73%     |
| `spending-limit-policy` (wrapper over stock OZ `spending_limit`) | 3      | 97.56% (120/123)     | 96.65%     | 90.00%     |
| `oz-smart-account` (test account)                                | 3      | 97.06% (33/34)       | 98.41%     | 100.00%    |
| **Total**                                                        | **34** | **97.29%** (251/258) | **97.38%** | **83.33%** |

The three uncovered lines in `frequency-limit-policy` are `#[contracttype]`
attribute lines, which is macro-generated code. Its 28 tests
(`tests/frequency_limit.rs`) cover:

- install, enforce and uninstall;
- window rollover and eviction of expired entries only;
- isolation per smart account and per context rule;
- the smart-account authorization requirement on all three entry points;
- events;
- each error code: #3930 not installed, #3931 over limit, #3932 invalid
  window or limit (zero values, and `max_calls` above `MAX_HISTORY_ENTRIES`),
  #3933 already installed and #3934 no authenticated signer (3230–3234 before
  Policywright 1.1.0, FACTS §7.15);
- a refused unsigned call records nothing.

The two tests in `oz-smart-account/tests/policy_only_rule.rs` run the
account's real `__check_auth` on a rule whose only policy is the
FrequencyLimitPolicy. A signed call is admitted, and an unsigned call is
refused with #3934. With the signer check removed, the unsigned test fails:
that is how the TM-10 defect was confirmed.

## Gaps that matter, by threat

| Gap                              | Threat     | Why it is acceptable now, or what closes it                                                                                                                           |
| -------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verify/diff.ts` at 64.62% lines | TM-5, TM-7 | Covered: rule set, expiry, validUntil drift, policy params. Uncovered: rarer snapshot shapes (signers field variants, malformed params). More fixture cases close it. |
| No argument-policy tests         | TM-3       | Argument constraints exist only for swap paths. The recipient-pinning policy is an open item, so there is nothing to test yet.                                        |
| No function-allow-list tests     | TM-2       | Same: the policy does not exist yet. The current behaviour is proven on-chain (case e).                                                                               |
| `sources/rpc.ts` at 28.67%       | TM-1       | The RPC fetch is thin; decoding (`decode.ts`, 81.69%) is where inputs are interpreted. Committed live captures re-decode in tests.                                    |
| Wallet page (`wallet/`) untested | TM-14      | A browser surface, not in the Vitest program. Recommendation in TM-14.                                                                                                |

## Not claimed

Coverage percentages show which code ran under test, not that it is correct.
Policywright has not been independently reviewed or audited.
