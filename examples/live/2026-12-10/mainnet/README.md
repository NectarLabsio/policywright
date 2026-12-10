# D3.4 mainnet run — 2026-12-10

Stellar mainnet, ledgers 65,921,033 to 65,921,302 (09:53–10:16 UTC). The
commands are steps 1–7 of [`docs/mainnet-demo.md`](../../../../docs/mainnet-demo.md),
under the path decision in [FACTS §7.13](../../../../docs/FACTS.md). No
Policywright-authored contract was deployed. The account is an instance of
OpenZeppelin's v0.7.3 account wasm (`203e2970…`). The policy is the Stellar
Smart Account Kit's deployment of OpenZeppelin's v0.8.0 `spending_limit`
(`CDB2CVES…`). Both were rebuilt byte for byte (FACTS §7.13).

`test/mainnet-run.test.ts` re-checks every capture offline.

| Step                                                                           | Capture                                              | Outcome                                 | Tx (stellar.expert)                                                                                                    | Fee estimated | Fee charged |
| ------------------------------------------------------------------------------ | ---------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------: | ----------: |
| 1. `account:create --wasm-hash 203e2970…` → `CBWOI25D…FIXU`                    | `01-account-create.json/.txt`                        | SUCCESS                                 | [`26eab980…63fd`](https://stellar.expert/explorer/public/tx/26eab980ef147615183b3cb9cee01f583709f18f1680e1ab23a04d4797ea63fd) |     1,676,872 |   1,455,121 |
| 2. `account:fund` 1 XLM                                                        | `02-fund.json/.txt`                                  | SUCCESS                                 | [`e050f63e…f76b`](https://stellar.expert/explorer/public/tx/e050f63ed4b909fe7c444bbca6b4da9fd4bc728c2a27dd8a0fb5712d39ebf76b) |       441,974 |     380,910 |
| 3. Owner pays 0.1 XLM through rule 0 (the flow that is recorded)               | `03-owner-payment.json/.txt`                         | SUCCESS                                 | [`5809617a…7747`](https://stellar.expert/explorer/public/tx/5809617a38d7fe9cf667f39419e633e5c410f7343a6a30285a07aee469627747) |        20,467 |      15,058 |
| 4. `record`, `synth --compose-only`, `simulate`                                | `recorded.json`, `synth.txt`, `context-rule.json`, `simulate.txt` | offline                        | —                                                                                                                      |             — |           — |
| 5. `install` `pw:transfer` for the delegate, `--spending-limit-policy CDB2CVES…` | `install.txt`                                      | SUCCESS                                 | [`a75c1be7…5cdd`](https://stellar.expert/explorer/public/tx/a75c1be70b7e3d35ce910bfae41a1a641ef09a88a7ef014e7cdafd63fed65cdd) |     2,687,038 |   2,335,058 |
| 6. `verify --spending-limit-policy CDB2CVES…`                                  | `verify.txt`                                         | 1 rule matches on-chain                 | —                                                                                                                      |             — |           — |
| 7a. Delegate pays 0.1 XLM through rule 1                                       | `04-delegate-in-scope.json/.txt`                     | SUCCESS                                 | [`d5619a76…b41c`](https://stellar.expert/explorer/public/tx/d5619a7607ab306b158f679526025a32eb94b50e0b13ff3264bc0a4f1f2ab41c) |       178,505 |     152,902 |
| 7b. Delegate pays 0.05 XLM through rule 1 (cap 0.11 per 17,280 ledgers, 0.1 spent) | `05-delegate-over-cap.json/.txt`                 | FAILED, `CDB2CVES…` contract error #3221 | [`ed163450…4094`](https://stellar.expert/explorer/public/tx/ed163450d58e7c3816bb81d8c7c14dd5383685d270a447e1ad78816ef1184094) |       593,358 |      17,773 |

Fees are in stroops (1 XLM = 10,000,000). Charged fees come from Horizon
(`fee_charged`); together they are 4,356,822 stroops (0.4356822 XLM).

The installed rule, decoded from the `add_context_rule` envelope in
`install.txt`: context `CallContract(CAS3J7GY…OWMA)` (the native XLM SAC),
name `pw:transfer`, `valid_until` ledger 66,439,676, signer
`Delegated(GDVMI7OG…KWP3)`, policy `CDB2CVES…` with `spending_limit`
1,100,000 stroops per `period_ledgers` 17,280.

## How it was run

- Keys: `POLICYWRIGHT_MAINNET_*` entries in the gitignored `.env`, created for
  this run. The owner key `GCTJ4C7G…COTZ` was funded with 8 XLM and the
  delegate `GDVMI7OG…KWP3` with 3 XLM.
- RPC: `POLICYWRIGHT_MAINNET_RPC_URL=https://soroban-rpc.mainnet.stellar.gateway.fm`.
  The default `mainnet.sorobanrpc.com` timed out during the first install
  attempt, and nothing was sent (FACTS §7.4).
- Confirmation: each send printed its summary and simulated fee and waited for
  `mainnet` at a TTY. The maintainer delegated typing it, on the condition that
  the fee was under 1 XLM. An `expect` script did this and logged each decision
  as `[driver] fee N stroops <= 10000000: confirming`.
- The `.txt` files are the terminal output passed through `tee`. Carriage
  returns and the prompt's cursor-control sequences were stripped, and nothing
  else was changed. The `.json` files are written by the CLI as-is.
- stellar-cli 27.1.0.
