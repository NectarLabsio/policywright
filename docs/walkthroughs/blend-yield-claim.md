# Walkthrough: Blend yield claim

Executed on testnet on 2026-12-07 (UTC). A delegate key gets the rule
Policywright synthesizes from one Blend `claim`. The run then tests what that
rule permits on-chain.

**Result.** The rule permits the claim, and it also permits these two calls:

- the same claim with the rewards sent to the delegate;
- a collateral withdrawal to the delegate.

Only the call frequency bounds either. Do not install a rule on a Blend pool
for a key you do not trust. This walkthrough is the on-chain evidence for
[THREAT-MODEL](../THREAT-MODEL.md) TM-2 and TM-3.

Captures: [`examples/live/2026-12-08/blend/`](../../examples/live/2026-12-08/blend/).
Each `*.json` holds the RPC `getTransaction` body in `raw`.
[`test/walkthroughs.test.ts`](../../test/walkthroughs.test.ts) re-decodes every
outcome, rejection and transfer cited below.

## Setup

| Item                                                                                                                                                     | Value                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Smart account (stellar-accounts 0.7.3)                                                                                                                   | `CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D` |
| Owner (signer on rule 0, `Default`)                                                                                                                      | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W` |
| Delegate (signer on rule 5 only)                                                                                                                         | `GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ` |
| Blend pool "TestnetV2" ([blend-utils `testnet.contracts.json`](https://raw.githubusercontent.com/blend-capital/blend-utils/main/testnet.contracts.json)) | `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` |
| FrequencyLimitPolicy (generated, wasm `45c946eb…6b7f`)                                                                                                   | `CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH` |

The account needs a Blend position that earns emissions. On this pool the XLM
supply side has none (`get_reserve_emissions(1)` returns `null`), and the USDC
borrow side (reserve token id 6) does. The owner, through rule 0:

1. supplied 5 XLM as collateral,
   [`2d5c97d2…eda45`](https://stellar.expert/explorer/testnet/tx/2d5c97d296394189558f06049f153dde183a4710593129aea4323626fa6eda45);
2. borrowed 0.05 USDC,
   [`cb532a25…fc37`](https://stellar.expert/explorer/testnet/tx/cb532a25b2d6274dc23c98705b599429cd376fe5d23fb46172ef4b74dc09fc37).

The first borrow attempt failed on-chain,
[`d2c8c3a1…950b`](https://stellar.expert/explorer/testnet/tx/d2c8c3a18727d7938f62f65f2b2f4c375079e4571a78e2300931812c8c94950b).
The pool wrote `EmisData(6)`, a key outside the simulated footprint. It
rewrites that key only once ledger time has moved past its `last_time`, and
that happened between simulation and apply. The retry succeeded. The capture
is kept in `setup/01-owner-borrow-footprint-race.json`.

## 1. Record the flow

The owner claimed the emissions to the account:

```sh
npm run cli -- prove --smart-account $SA --rule-ids 0 --id $POOL --expect success \
  --out 00-owner-claim.json -- claim --from $SA --reserve_token_ids '[6]' --to $SA
npm run record -- 430d05c85a1f83a99aebccf9ad5eac7be30bad67eaef6ad960c1b5ad405f7e1d --account $SA > recorded.json
```

Tx [`430d05c8…7e1d`](https://stellar.expert/explorer/testnet/tx/430d05c85a1f83a99aebccf9ad5eac7be30bad67eaef6ad960c1b5ad405f7e1d)
moved 5 stroops of BLND from the backstop to the account. `claim` takes one
auth context, the pool call, so it cites one rule id. The pool pays the
account, so the account authorizes no transfer.

## 2. Synthesize and dry-run

```sh
npm run cli -- synth    --input recorded.json --frequency-max 3 --frequency-window 3600
npm run cli -- simulate --input recorded.json --frequency-max 3 --frequency-window 3600
```

Output: [`synth.txt`](../../examples/live/2026-12-08/blend/synth.txt),
[`context-rule.json`](../../examples/live/2026-12-08/blend/context-rule.json),
[`simulate.txt`](../../examples/live/2026-12-08/blend/simulate.txt).

- One rule, `pw:claim`, on `CallContract(pool)`, with FrequencyLimitPolicy
  ≤ 3 calls / 3600 s. The account sent nothing, so no spending limit was
  derived.
- `synthesize` printed two warnings: no spend cap was derived, and "rule
  pw:claim admits EVERY function of CCEBVDYM…, not only claim".
- The dry run flags `set_admin` on the pool as permitted on-chain.

The recorded flow suggests one claim per hour. `--frequency-max 3` lets the
three cases below run in one window. With 1, the same calls succeed one per
hour.

## 3. Install and verify

The owner installed the rule as rule 5, with the delegate as its only signer:
[`647385ff…618c`](https://stellar.expert/explorer/testnet/tx/647385ffa872ee2034003a8f006c1610253547e1de18b10d48fca0dfc3b1618c)
([`install.txt`](../../examples/live/2026-12-08/blend/install.txt)).

```sh
npm run cli -- install --smart-account $SA --context-rule context-rule.json \
  --signer $DELEGATE --frequency-policy $FREQUENCY_POLICY
```

## 4. What the delegate can do

Every call below was signed by the delegate alone, citing rule 5:
`npm run cli -- prove --signer-key-env POLICYWRIGHT_DELEGATE_SECRET_KEY --rule-ids 5 --id $POOL …`.

| Case                        | Call                                                        | Outcome                                                    | Value moved (from the result meta)            | Transaction                                                                                                                      |
| --------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| (a) the recorded flow       | `claim(SA, [6], to = SA)`                                   | **SUCCESS**                                                | 25 stroops BLND, backstop → account           | [`23d0f26b…10ef`](https://stellar.expert/explorer/testnet/tx/23d0f26bcab722e1717d8a7d3487fab489a875e15f74a527e9679541391110ef)   |
| (b) redirected claim        | `claim(SA, [6], to = delegate)`                             | **SUCCESS**                                                | 2 stroops BLND, backstop → **delegate**       | [`d8f07513…dc6c`](https://stellar.expert/explorer/testnet/tx/d8f07513362600356b1f8579b44194e001882367881e96e808934cde74ccdc6c)   |
| (c) another function        | `submit(SA, SA, to = delegate, [WithdrawCollateral 1 XLM])` | **SUCCESS**                                                | 1 XLM (10000000 stroops), pool → **delegate** | [`3d4ce336…d2a0`](https://stellar.expert/explorer/testnet/tx/3d4ce336235a89c4dc0e3932581e80524a1049237ef8b6487024747c5924d2a0)   |
| (d) fourth call in the hour | `claim(SA, [6], to = SA)`                                   | **FAILED** on-chain, `CAHJ2VL7…` #3231 `CallLimitExceeded` | none                                          | [`09e13ddc…f0e7a1`](https://stellar.expert/explorer/testnet/tx/09e13ddc22854e874fc7a47bf66ce504c335cb6d40260e82e7e8438a89f0e7a1) |

The delegate needed a BLND trustline to receive (b). It added one from its own
key. The smart account took no part in that.

## Why (b) and (c) pass

Read against blend-contracts-v2 at commit `0bf9b74d` (pool/src):

- `claim(from, reserve_token_ids, to)` calls only `from.require_auth()`
  (contract.rs:539-541). The emissions go to `to`.
- `submit(from, spender, to, requests)` calls `spender.require_auth()`, and
  `from.require_auth()` when the two differ (contract.rs:452-466). With
  `from = spender = SA`, the account authorizes exactly one context: the pool
  call. The pool then pays withdrawals from its own balance to `to`
  (submit.rs:229-230).

OZ context rules match at contract level
(stellar-accounts `storage.rs:289-304`), so rule 5 matches both calls. Its
only policy counts calls. Neither call asks the account to authorize a token
transfer, so a spending limit on a token rule would not see them either.

## What this means for a Blend delegation

- Do not install a `CallContract(pool)` rule for a key you do not trust. With
  any rule on the pool, that key can withdraw collateral and redirect rewards,
  as often as the frequency limit allows.
- The fix this needs is a policy that checks the function name and pins the
  recipient argument (`to`) to the account. Stock `stellar-accounts` 0.7.3
  has no such policy, and Policywright does not generate one yet
  ([THREAT-MODEL](../THREAT-MODEL.md) TM-2, TM-3).
- What the synthesizer does today: it warns that the rule admits every
  function of the pool. The dry run marks unrecorded functions as permitted
  on-chain.

## Afterwards: the rule also admitted unsigned calls

Rule 5 carried only the first FrequencyLimitPolicy instance, `CAHJ2VL7…`.
That version ignored which signers authenticated (THREAT-MODEL TM-10). On
2026-12-07 an outside key, a signer on no rule, sent the collateral
withdrawal through rule 5 with an empty signer set. It succeeded and paid
0.5 XLM to that key:
[`07304451…`](https://stellar.expert/explorer/testnet/tx/07304451fcda07253520114728d89330b2a0a430da21bca95a12888d4f3032f9)
([capture](../../examples/live/2026-12-08/empty-signer-set/b-rule5-unsigned-withdraw.json)).
Rule 6 is the same rule with the fixed policy `CASHG63R…`. There the same call
failed with #3234 (`e6985045…`). The owner then removed rule 5
(`90e1554a…`).

The results in section 4 are unaffected: each of those calls was signed by
the delegate.

## Run it yourself

1. `npm run cli -- account:create` (testnet), then fund the account. Install
   uses the default FrequencyLimitPolicy, `CAY2EY4J…DU2Q` (Policywright
   1.1.0), or your own deployment (`scripts/deploy-testnet.sh`). Do not use
   `CAHJ2VL7…`, the instance in the setup above: it admits unsigned calls
   (THREAT-MODEL TM-10). With 1.1.0 the frequency refusals are #3931 and
   #3934, not the #3231 and #3234 recorded above.
2. Set `STELLAR_SECRET_KEY` (owner) and `POLICYWRIGHT_DELEGATE_SECRET_KEY` in
   `.env`. `prove` reads the delegate key by variable name and never prints it.
3. Run the setup, then steps 1–4, with your own account address. Rejected
   cases need `--footprint-from` pointing at a passing capture of the same
   rule. See
   [`examples/live/2026-12-08/prove/README.md`](../../examples/live/2026-12-08/prove/README.md)
   for why.

Recording: [BLOCKER: screen recording of this walkthrough (human).]
