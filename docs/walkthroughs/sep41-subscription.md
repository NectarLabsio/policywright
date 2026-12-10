# Walkthrough: SEP-41 subscription

Executed on testnet on 2026-12-07 (UTC). A merchant key gets a rule,
synthesized from one recorded payment, that lets it pull a token from a smart
account at a fixed rate.

**Result.** The rule enforced the period, the amount cap and the token. It did
not enforce the payee. The merchant key could send its allowance to any
address.

Captures: [`examples/live/2026-12-08/subscription/`](../../examples/live/2026-12-08/subscription/).
[`test/walkthroughs.test.ts`](../../test/walkthroughs.test.ts) re-decodes every
outcome, rejection and transfer cited below.

## Setup

| Item                                                                 | Value                                                      |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| Smart account (stellar-accounts 0.7.3)                               | `CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D` |
| Owner (signer on rule 0, `Default`; also the PWT issuer)             | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W` |
| Merchant (signer on rule 2 only)                                     | `GB6MNCE6T2DR2AYKSBTEI53TKTAEU5XIJ2S3HYP35EDMVO4UVS6SUVJL` |
| Token: PWT, a test asset's Stellar Asset Contract (SEP-41 interface) | `CDAWH4G7EXIMH5D3INO3DBXYBAQCWW6NXQ3OFVLR66XMQRAR3TFI2S42` |
| FrequencyLimitPolicy (generated, wasm `45c946eb…6b7f`)               | `CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH` |
| Stock `spending_limit` wrapper (wasm `b8131a83…fd49`)                | `CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA` |

The merchant key was created for this run and added a PWT trustline from its
own key,
[`55f01fc3…a094`](https://stellar.expert/explorer/testnet/tx/55f01fc30e946a0f76a7c889f75fcfc1fd0d4192b0e417ef843f101665cba094).
The first payment attempt, before the trustline existed, failed in simulation
with SAC error #13 and was never submitted.

## 1. Record the flow

The owner paid the merchant 1 PWT from the account through rule 0:

```sh
npm run cli -- prove --smart-account $SA --rule-ids 0 --id $PWT --expect success \
  --out 00-owner-payment.json -- transfer --from $SA --to $MERCHANT --amount 10000000
npm run record -- 9700f4208e152f18b772d3c6307e20f3aa16a544d875df3e0840686163d4edb0 --account $SA > recorded.json
```

Tx [`9700f420…edb0`](https://stellar.expert/explorer/testnet/tx/9700f4208e152f18b772d3c6307e20f3aa16a544d875df3e0840686163d4edb0).

## 2. Synthesize and dry-run

```sh
npm run cli -- synth    --input recorded.json --frequency-max 1 --frequency-window 600
npm run cli -- simulate --input recorded.json --frequency-max 1 --frequency-window 600
```

Output: [`synth.txt`](../../examples/live/2026-12-08/subscription/synth.txt),
[`context-rule.json`](../../examples/live/2026-12-08/subscription/context-rule.json),
[`simulate.txt`](../../examples/live/2026-12-08/subscription/simulate.txt).

`pw:transfer` on `CallContract(PWT)` carries two policies:

- FrequencyLimitPolicy, ≤ 1 call per 600 s: the billing period;
- stock `spending_limit`, 1.1 PWT per 17280 ledgers (the 1 PWT observed × the
  default 1.1 multiplier, over about one day).

A 600 s period keeps the run short. A monthly plan would use
`--frequency-window 2592000` and a matching `--spend-window`.

The dry run permits the replay, and denies over-cap, unseen-function,
after-expiry and second-call scenarios.

## 3. Install and verify

The owner installed the rule as rule 2, with the merchant as its only signer:
[`8f7938b7…201b`](https://stellar.expert/explorer/testnet/tx/8f7938b73c3dcb93c6ae73057c0b8b0091f4d6c3f68651ebb92b60d5c6a1201b).

```sh
npm run cli -- install --smart-account $SA --context-rule context-rule.json --signer $MERCHANT \
  --frequency-policy $FREQUENCY_POLICY --spending-limit-policy $SPENDING_LIMIT_POLICY
npm run cli -- verify --context-rule context-rule.json --smart-account $SA \
  --frequency-policy $FREQUENCY_POLICY --spending-limit-policy $SPENDING_LIMIT_POLICY
```

`verify` ([`verify-after-install.txt`](../../examples/live/2026-12-08/subscription/verify-after-install.txt))
matched the new rule. It reported one diff: rule 1, the XLM rule from the
[enforcement proof](../../examples/live/2026-12-08/prove/README.md), is on the
account but not in this artifact. That is correct; verify compares the whole
account against one artifact.

## 4. What the merchant can do

Every call was signed by the merchant alone, citing rule 2:
`npm run cli -- prove --signer-key-env POLICYWRIGHT_MERCHANT_SECRET_KEY --rule-ids 2 --id $PWT …`.

| Case                           | Call                                                  | Outcome                                                        | Transaction                                                                                                                    |
| ------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| (a) first pull of the period   | `transfer(SA, merchant, 1 PWT)`                       | **SUCCESS**: 1 PWT account → merchant                          | [`009280c8…9789`](https://stellar.expert/explorer/testnet/tx/009280c8aea02577e77aab2fdbe35041c69882a3f415e27605232df6ce5c9789) |
| (b) second pull, same period   | `transfer(SA, merchant, 0.01 PWT)` (spend 1.01 ≤ 1.1) | **FAILED** on-chain, `CAHJ2VL7…` #3231 `CallLimitExceeded`     | [`32479382…c5b1`](https://stellar.expert/explorer/testnet/tx/32479382d8df87a31b85a60c773798ff919e9a7abf9bd438e5a80f99eee9c5b1) |
| (e) another token              | XLM `transfer(SA, merchant, 1 XLM)`                   | **FAILED** on-chain, smart account #3002 `UnvalidatedContext`  | [`5227b259…6e1d`](https://stellar.expert/explorer/testnet/tx/5227b2599f401d11cf1bd47f7c9fd7275a668d1dc7cdce1a821c4395e4c96e1d) |
| (c) next period, over the cap  | `transfer(SA, merchant, 0.2 PWT)` (spend 1.2 > 1.1)   | **FAILED** on-chain, `CD7YKYHD…` #3221 `SpendingLimitExceeded` | [`d330a0ac…774f`](https://stellar.expert/explorer/testnet/tx/d330a0ac67c96e9ca1cad0f932b71e8d8f0e5298d9c2b8c46d11666fadb2774f) |
| (d) next period, another payee | `transfer(SA, owner, 0.05 PWT)` (spend 1.05 ≤ 1.1)    | **SUCCESS**: 0.05 PWT left the account                         | [`946f5c67…2fee`](https://stellar.expert/explorer/testnet/tx/946f5c6751612db8080c2357c8bdc88954aee4e995aa5c5d2db90808b41f2fee) |

Ordering notes:

- (b) runs inside the period with an amount under the cap, so the frequency
  limit is its only possible cause.
- (c) and (d) run after the 600 s window, so the frequency limit is not in
  play.
- In (d), the payee is the owner key, which is also PWT's issuer, so the
  asset contract records the payment as a `burn`. To any other address it is
  an ordinary `transfer`; the policy checks neither.

The first attempt at (c) ran before the window had closed. It was rejected by
the frequency limit (#3231), not the cap, so it did not test (c). That capture
is kept in `discarded/c-early-frequency.json`
([`ebe68e76…7639`](https://stellar.expert/explorer/testnet/tx/ebe68e763e9637822caf83c979e93bccacf02a8cf10714532f2720f9ee8c7639)).

## What this means for a subscription

- The rate is enforced on-chain: one pull per period, a capped amount per
  spend window, and the subscribed token only.
- The payee is not. `spending_limit` meters the amount and ignores the
  `to` argument (`spending_limit.rs:240-292`). A leaked merchant key can send
  each period's allowance anywhere. The loss per period is still bounded by
  the cap.
- A policy that pins `to` to the merchant would close this. Stock
  `stellar-accounts` 0.7.3 has none, and Policywright does not generate one yet
  ([THREAT-MODEL](../THREAT-MODEL.md) TM-3).

## Run it yourself

Follow [blend-yield-claim.md § Run it yourself](blend-yield-claim.md#run-it-yourself),
with `POLICYWRIGHT_MERCHANT_SECRET_KEY` as the signer variable. The payee needs
a trustline for a classic-asset token.

Recording: [`evidence/demo/d3.1-1-sep41-subscription.mp4`](../../evidence/demo/d3.1-1-sep41-subscription.mp4) (3:49, made
2026-12-10, silent). Narration text with timecodes:
[`evidence/demo/d3.1-narration.txt`](../../evidence/demo/d3.1-narration.txt).
