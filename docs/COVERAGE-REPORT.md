# Coverage report

Measured 2026-12-08 at commit `72e5ba6` and later: 158 TypeScript tests in 13
files and 30 Rust tests, all passing. This report states what the tests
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

Totals: statements and lines **52.81%** (2628/4976), branches **67.73%**
(548/809), functions **82.84%** (140/169).

### Pure core (synthesis and dry-run)

These modules decide what a rule permits. Coverage floors are enforced in CI.

| File                     | Lines  | Branches | Functions | Floor (lines / branches) |
| ------------------------ | ------ | -------- | --------- | ------------------------ |
| `src/synthesizer.ts`     | 97.33% | 94.23%   | 100%      | 90 / 85                  |
| `src/simulate.ts`        | 97.38% | 92.68%   | 100%      | 90 / 85                  |
| `src/rust-policy.ts`     | 100%   | 100%     | 100%      | 100 / 100                |
| `src/emitter.ts`         | 87.05% | 60.52%   | 100%      | 85 / 58                  |
| `src/sources/decode.ts`  | 81.69% | 72.10%   | 100%      | 80 / 70                  |
| `src/install/args.ts`    | 75.86% | 42.42%   | 100%      | 75 / 40                  |
| `src/install/prepare.ts` | 84.93% | 47.82%   | 100%      | 84 / 45                  |
| `src/verify/diff.ts`     | 64.62% | 55.75%   | 83.33%    | 62 / 53                  |

### Recorder inputs

| File                        | Lines  | Branches |
| --------------------------- | ------ | -------- |
| `src/sources/recorded.ts`   | 70.76% | 51.85%   |
| `src/sources/simulation.ts` | 73.65% | 62.74%   |
| `src/sources/fixture.ts`    | 72.93% | 43.90%   |
| `src/sources/rpc.ts`        | 28.67% | 36.36%   |

### Exercised outside v8's view

These modules run in a subprocess or against the live chain, so v8 reports
little or no coverage for them. Each is exercised as follows.

| File                                             | v8 lines  | How it is exercised                                                                                                                              |
| ------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/mcp/server.ts`, `tools.ts`, `errors.ts`     | 0%        | `test/mcp-stdio.test.ts` spawns the server over stdio: four-tool listing, each tool, error envelopes                                             |
| `src/cli.ts`                                     | 0%        | `test/cli-simulate.test.ts` (subprocess, exit codes); `npm run demo` in CI; the live runs below                                                  |
| `src/install/sign-delegated.ts`                  | 20.99%    | Pure helpers unit-tested (`test/prove.test.ts`). The signing path ran live: the install `025b4d67…` and seven `prove` transactions (FACTS §7.10) |
| `src/install/prove.ts`                           | 29.41%    | Rejection decoder unit-tested against committed on-chain captures; command ran live                                                              |
| `src/verify/fetch.ts`                            | 49.36%    | Rule walk and keyless reads tested with a stubbed stellar-cli (`test/verify-fetch.test.ts`); live verify on `CA5PHZEK…WZ4D` returned `ok`        |
| `src/install/submit.ts`, `src/account/create.ts` | 0%        | Live testnet only: `account:create` deploy `f4639506…`, install `025b4d67…`                                                                      |
| `src/network.ts`, `src/cli-env.ts`               | 19% / 14% | Called by every live path above; stubbed in unit tests                                                                                           |

## Rust (cargo-llvm-cov, host target)

| Crate                                                            | Tests  | Lines                | Regions    | Functions  |
| ---------------------------------------------------------------- | ------ | -------------------- | ---------- | ---------- |
| `frequency-limit-policy` (generated, deployed to testnet)        | 26     | 96.94% (95/98)       | 97.01%     | 72.73%     |
| `spending-limit-policy` (wrapper over stock OZ `spending_limit`) | 3      | 97.56% (120/123)     | 96.65%     | 90.00%     |
| `oz-smart-account` (test account)                                | 1      | 73.53% (25/34)       | 87.30%     | 66.67%     |
| **Total**                                                        | **30** | **94.12%** (240/255) | **95.21%** | **79.17%** |

The three uncovered lines in `frequency-limit-policy` (86, 96, 129) are
`#[contracttype]` attribute lines, which is macro-generated code. Its 26 tests
(`tests/frequency_limit.rs`) cover:

- install, enforce and uninstall;
- window rollover and eviction of expired entries only;
- isolation per smart account and per context rule;
- the smart-account authorization requirement on all three entry points;
- events;
- each error code: #3230 not installed, #3231 over limit, #3232 invalid
  window or limit (zero values, and `max_calls` above `MAX_HISTORY_ENTRIES`)
  and #3233 already installed.

The line, region and function figures above were measured before the
history-cap test was added; that test only adds coverage.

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
