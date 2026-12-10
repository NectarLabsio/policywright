# D3.4 mainnet demonstration

Status (2026-12-08 UTC): **path decided** (`docs/FACTS.md` §7.13, "D3.4 PATH
DECISION"), **rehearsed end to end on testnet**. The mainnet run is the
maintainer's step: fund the mainnet key, then run the commands below at an
interactive terminal, confirming each transaction.

Built in response to the SCF 'OZ accounts policy builder' RFP (Q2 2026), funded
in round SCF #44 as the awarded submission 'Record-to-Policy MCP + Agent skill.'

## The criterion

> Mainnet demonstration. Generate → simulate → install a policy on a mainnet
> Soroban smart account via the integrated wallet. Completion: mainnet smart
> account with an installed generated policy (contract ID + transaction
> links).

Our proposed reading (7 Dec amendment to SCF, answer pending, FACTS §7.7 #1):
the mainnet policy is one Policywright **composes** from OpenZeppelin
contracts that are already deployed. No Policywright-authored contract is
deployed to mainnet: not the generated `FrequencyLimitPolicy`, not
`contracts/spending-limit-policy`, not `contracts/oz-smart-account`.

## The path

OpenZeppelin deploys no contracts and publishes no release wasm (FACTS §7.6).
The Stellar organization's Smart Account Kit has deployed OpenZeppelin's own
example contracts to mainnet and documents the source commit, toolchain and
transactions. We rebuilt the two we use from a fresh clone of
`OpenZeppelin/stellar-contracts` and got the same bytes:

| Role                   | OZ source                                                                  | sha256 (rebuilt = on-chain) | Mainnet                                                    | Testnet twin (rehearsal)                                   |
| ---------------------- | -------------------------------------------------------------------------- | --------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| Smart account wasm     | `multisig-account-example` @ v0.7.3 (`252b35fe`), CLI 27.0.0               | `203e2970…6f`               | uploaded wasm; each demo account is a new instance         | same wasm                                                  |
| Stock `spending_limit` | `multisig-spending-limit-policy-example` @ v0.8.0 (`ddc327eb`), CLI 28.1.0 | `9bc17db0…89`               | `CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG` | `CC3CEYQAP6NPNFIYSWL5MVZRCPJZGWX4XO7WDEJOUVGO2FZX5OONYPA5` |

Why these two, and what was rejected, is in FACTS §7.13. In short: the
v0.7.3 account is the version our signer and verifier target and is patched
for GHSA-jpg9-m7w4-c7wc; the kit names the v0.8.0 policies for new wallets;
option (i) (our own wrapper on mainnet) breaks rule 3b; option (iii) (a
signer-only rule) does not meet the criterion.

The asset is native XLM through its Stellar Asset Contract
(`CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA` on mainnet). No
USDC is touched.

## What is built (testnet-verified, mainnet-gated)

| Command                                          | Mainnet behaviour                                                                                                                         |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `account:create --wasm-hash <hex>`               | Deploys an instance of an already-uploaded wasm; uploads nothing. Mainnet accepts only `MAINNET_ACCOUNT_WASMS` (today `203e2970…` alone). |
| `account:fund --smart-account <C…> --amount <n>` | Native XLM from the mainnet key into the account. Capped at 5 XLM.                                                                        |
| `prove --network mainnet`                        | One call through the account as a Delegated(G) signer. Keys only from `POLICYWRIGHT_MAINNET_*` entries; `--empty-signer-set` refused.     |
| `install --network mainnet`                      | Refuses `--frequency-policy`; the spending-limit address must be passed.                                                                  |
| `record`, `verify`                               | Read-only on any network.                                                                                                                 |

Every mainnet transaction needs `--network mainnet` on the command line
(`STELLAR_NETWORK=mainnet` in `.env` is refused), uses the
`POLICYWRIGHT_MAINNET_SECRET_KEY` / `_PUBLIC_KEY` entries (which must differ
from the testnet key), prints what it will do and its simulated fee, and
signs only after the operator types `mainnet` on an interactive terminal.
Secrets go to stellar-cli through `STELLAR_ACCOUNT`, never argv, and are never
printed. Tests: `test/account-mainnet.test.ts`, `test/install-network.test.ts`.

## Testnet rehearsal (2026-12-08 UTC)

The same commands and wasms, on testnet. Captures:
[`examples/live/2026-12-08/mainnet-rehearsal/`](../examples/live/2026-12-08/mainnet-rehearsal/),
re-decoded by `test/mainnet-rehearsal.test.ts`.

| Step                                                                                    | Outcome                   | Transaction                                                                                                                    |
| --------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Create account `CBFAS2ZR…E6Y7` from wasm `203e2970…`                                    | SUCCESS                   | [`08d53ec9…d4ed`](https://stellar.expert/explorer/testnet/tx/08d53ec9258d42bf09089161e49f8a91094e664481c27659acefb9dbf9dbd4ed) |
| Fund 5 XLM                                                                              | SUCCESS                   | [`ee3fe924…097f`](https://stellar.expert/explorer/testnet/tx/ee3fe92479e60e03ea7b1ccb6c005b7776cdec5265f56fb88fc908d85056097f) |
| Owner pays 0.1 XLM through rule 0 (recorded)                                            | SUCCESS                   | [`ab8620d8…d520`](https://stellar.expert/explorer/testnet/tx/ab8620d809d1a473a02a739176bc5dcb6b05138e21a7520b646e65cb285dd520) |
| Synthesize `--compose-only`: one rule, stock `spending_limit` 0.11 XLM / 17,280 ledgers | —                         | `synth.txt`, `simulate.txt`                                                                                                    |
| Install the rule for the delegate against `CC3CEYQA…`                                   | SUCCESS                   | [`19a2b976…6068`](https://stellar.expert/explorer/testnet/tx/19a2b9767e3709920c5b3f382ebf309cb4dc46855a5f9f8424071343bcce6068) |
| Verify                                                                                  | 1 rule matches on-chain   | `verify.txt`                                                                                                                   |
| Delegate pays 0.1 XLM                                                                   | SUCCESS                   | [`78ac3fc1…b512`](https://stellar.expert/explorer/testnet/tx/78ac3fc13e899bd0698033a3c3bc11aa6f9cff189e9e4bd39bb25b63d677b512) |
| Delegate pays 0.05 XLM (over the cap)                                                   | FAILED, `CC3CEYQA…` #3221 | [`a287f5da…ecc1`](https://stellar.expert/explorer/testnet/tx/a287f5daab31ae8c276bab1352ddaf39e290daff36d9345886648c69783cecc1) |

## Cost

- Testnet, all six transactions: 2,029,697 stroops (0.203 XLM) in fees.
- Mainnet, account deploy, measured by simulation: 1,676,772 stroops
  (0.168 XLM), about 8× its testnet fee (FACTS §7.8). Expect the rest to scale
  similarly: roughly 2 XLM in fees for the whole run. Each command prints its
  exact fee before you confirm.
- Suggested funding: **8 XLM** on the owner key (1 XLM minimum balance, 1 XLM
  moved into the smart account, the rest for fees). Optional step 7 needs
  **3 XLM** on the delegate key, which pays its own fees.

## Mainnet runbook

Prerequisites, in the gitignored `.env`:

- `POLICYWRIGHT_MAINNET_SECRET_KEY` / `POLICYWRIGHT_MAINNET_PUBLIC_KEY`: a new
  keypair used only for this demo (the owner). Fund it with 8 XLM.
- Optional, for step 7: `POLICYWRIGHT_MAINNET_DELEGATE_SECRET_KEY` /
  `POLICYWRIGHT_MAINNET_DELEGATE_PUBLIC_KEY`, funded with 3 XLM.

Run from the repository root. Each signing command stops at
`Type "mainnet" to sign and submit`. Output goes through `tee` so the prompt
stays visible.

If the default RPC (`mainnet.sorobanrpc.com`) is slow, export
`POLICYWRIGHT_MAINNET_RPC_URL` with another https endpoint from FACTS §7.4,
for example `https://soroban-rpc.mainnet.stellar.gateway.fm`. It applies to
every mainnet read and to the stellar-cli calls that install makes. Set it in
the shell; it is not read from `.env`.

```sh
stellar --version                                # 27.1.0, the version every testnet run used
pub() { grep "^$1=" .env | cut -d= -f2; }        # reads public keys only; never source .env
OWNER=$(pub POLICYWRIGHT_MAINNET_PUBLIC_KEY)
DELEGATE=$(pub POLICYWRIGHT_MAINNET_DELEGATE_PUBLIC_KEY)   # or any G… address you control
XLM=CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA
SL=CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG
D=examples/live/$(date -u +%F)/mainnet && mkdir -p $D

# 1. Smart account from the OZ v0.7.3 wasm (no upload)
npm run --silent cli -- account:create --network mainnet \
  --wasm-hash 203e2970d9fed24fb5fca2e0aeebb3c1e4648b76dd6601567178e6474c9fec6f \
  --out $D/01-account-create.json
SA=<the smartAccount it printed>

# 2. Move 1 XLM into it
npm run --silent cli -- account:fund --network mainnet --smart-account $SA \
  --amount 10000000 --out $D/02-fund.json

# 3. The flow to record: the owner pays 0.1 XLM through rule 0
npm run --silent cli -- prove --network mainnet --smart-account $SA --rule-ids 0 \
  --id $XLM --expect success --out $D/03-owner-payment.json \
  -- transfer --from $SA --to $OWNER --amount 1000000
TX=<the tx hash it printed>

# 4. Record, synthesize (compose-only), dry-run
npm run --silent record -- $TX --network mainnet --account $SA > $D/recorded.json
npm run --silent cli -- synth --input $D/recorded.json --compose-only > $D/synth.txt
awk 'f && /^--- /{exit} f{print} /^--- context-rule.json ---$/{f=1}' $D/synth.txt > $D/context-rule.json
npm run --silent cli -- simulate --input $D/recorded.json --compose-only > $D/simulate.txt

# 5. Install the generated rule for the delegate against OZ's spending_limit
npm run --silent cli -- install --network mainnet --smart-account $SA \
  --context-rule $D/context-rule.json --spending-limit-policy $SL --signer $DELEGATE \
  2>&1 | tee $D/install.txt

# 6. Check the installed rule against the artifact
npm run --silent cli -- verify --network mainnet --smart-account $SA \
  --context-rule $D/context-rule.json --spending-limit-policy $SL | tee $D/verify.txt

# 7. Optional: enforcement on mainnet, signed by the delegate (rule 1)
npm run --silent cli -- prove --network mainnet --smart-account $SA --rule-ids 1 --id $XLM \
  --signer-key-env POLICYWRIGHT_MAINNET_DELEGATE_SECRET_KEY --expect success \
  --out $D/04-delegate-in-scope.json -- transfer --from $SA --to $OWNER --amount 1000000
npm run --silent cli -- prove --network mainnet --smart-account $SA --rule-ids 1 --id $XLM \
  --signer-key-env POLICYWRIGHT_MAINNET_DELEGATE_SECRET_KEY --expect reject \
  --footprint-from $D/04-delegate-in-scope.json --out $D/05-delegate-over-cap.json \
  -- transfer --from $SA --to $OWNER --amount 500000
```

Steps 1–6 meet the criterion: a mainnet smart account, an installed generated
rule carrying a stock OpenZeppelin policy, and a verify that matches it.
Step 7 shows the policy enforcing on mainnet, as the rehearsal did on testnet.

Evidence to collect: the account C-address, the policy contract
`CDB2CVES…`, and every transaction from `$D` with a
`https://stellar.expert/explorer/public/tx/<hash>` link. Commit `$D`.

## Disclosures

- The account and policy code are OpenZeppelin's. The contracts were deployed
  by the Stellar Smart Account Kit, not by OpenZeppelin. The kit's README says
  they use source revisions later than OpenZeppelin's v0.7.0 audit scope, so
  nothing here is described as audited.
- The demo account holds minimal XLM and only `Delegated(G…)` signers.
- Signing is the CLI's local signer, the same path as every testnet install.
  A Freighter signing surface for smart accounts is not built (FACTS §5.3), so
  "via the integrated wallet" is met by the CLI, not a browser wallet.

## Blockers

1. [BLOCKER: the maintainer creates and funds the mainnet key(s), then runs
   steps 1–6 (and 7) above, confirming each transaction.]
2. [BLOCKER: SCF's answer to the 7 Dec amendment (FACTS §7.7 #1). The run
   proceeds under the stated reading and is disclosed as such.]
3. [BLOCKER: screen recording of the mainnet run (human).]
