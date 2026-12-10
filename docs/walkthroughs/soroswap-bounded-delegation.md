# Walkthrough: bounded Soroswap delegation

Executed on testnet on 2026-12-07 (UTC). A delegate key gets the rules
Policywright synthesizes from one Soroswap swap, and may then swap on the
account's behalf within a cap.

**Result.**

- The XLM cap and the call frequency held on-chain.
- The swap path and the minimum output did not. The delegate could route
  through a token the owner never used, and accept any price.
- The output cannot be redirected: the Soroswap router pays `to`, and `to`
  is also the address it charges.

Captures: [`examples/live/2026-12-08/soroswap/`](../../examples/live/2026-12-08/soroswap/).
[`test/walkthroughs.test.ts`](../../test/walkthroughs.test.ts) re-decodes every
outcome, rejection and transfer cited below.

## Setup

| Item                                                                                                                                                  | Value                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Smart account (stellar-accounts 0.7.3)                                                                                                                | `CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D` |
| Owner (signer on rule 0, `Default`)                                                                                                                   | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W` |
| Delegate (signer on rules 3 and 4)                                                                                                                    | `GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ` |
| Soroswap router ([soroswap/core `public/testnet.contracts.json`](https://raw.githubusercontent.com/soroswap/core/main/public/testnet.contracts.json)) | `CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD` |
| XLM:USDC pair (`factory.get_pair`; reserves 10,206.998 USDC / 99,523.210 XLM at the time of the run)                                                  | `CBR76WMT6J733CCVBP23M2EL5QGP5HXLPEFNFZGZ7IB6QHOJAHP7YM3V` |
| Native XLM SAC / Blend testnet USDC / Blend testnet BLND                                                                                              | `CDLZFC3S…CYSC` / `CAQCFVLO…RCJU` / `CB22KRA3…O7QF`        |
| FrequencyLimitPolicy / stock `spending_limit` wrapper                                                                                                 | `CAHJ2VL7…6FTH` / `CD7YKYHD…HHRA`                          |

## 1. Record the flow

The owner swapped 2 XLM for USDC from the account. A swap has two auth
contexts: the router call, and the XLM `transfer` from the account to the pair
nested under it. The owner cites rule 0 for both.

```sh
npm run cli -- prove --smart-account $SA --rule-ids 0,0 --id $ROUTER --expect success \
  --out 00-owner-swap.json -- swap_exact_tokens_for_tokens --amount_in 20000000 \
  --amount_out_min 190000 --path "[\"$XLM\",\"$USDC\"]" --to $SA --deadline $DEADLINE
npm run record -- 7195befd3d786904f680f6514cf615973d44439cfd7765891ee087255ea3982d --account $SA > recorded.json
```

Tx [`7195befd…982d`](https://stellar.expert/explorer/testnet/tx/7195befd3d786904f680f6514cf615973d44439cfd7765891ee087255ea3982d):
2 XLM account → pair, 0.2044985 USDC pair → account.

## 2. Synthesize and dry-run

```sh
npm run cli -- synth    --input recorded.json --frequency-max 2 --frequency-window 3600
npm run cli -- simulate --input recorded.json --frequency-max 2 --frequency-window 3600
```

Output: [`synth.txt`](../../examples/live/2026-12-08/soroswap/synth.txt),
[`context-rule.json`](../../examples/live/2026-12-08/soroswap/context-rule.json),
[`simulate.txt`](../../examples/live/2026-12-08/soroswap/simulate.txt).
Two installable rules:

- `pw:swap` on `CallContract(router)`: FrequencyLimitPolicy ≤ 2 calls /
  3600 s. `synthesize` warns that it admits every router function.
- `pw:xfer:native` on `CallContract(XLM)`: stock `spending_limit`, 2.2 XLM
  per 17280 ledgers.

The path argument scope (`[XLM, USDC]`) is advisory. The dry run flags routes
through unobserved tokens, and says they are not enforced.

## 3. Install

The owner installed both rules with the delegate as signer: rule 3 `pw:swap`
[`7b5c00de…d799`](https://stellar.expert/explorer/testnet/tx/7b5c00de9707a1b7ba671e20e49fcbe6c25c9a7a88c05cf0678e82a04024d799)
and rule 4 `pw:xfer:native`
[`dd04de40…3a31`](https://stellar.expert/explorer/testnet/tx/dd04de408fb09ceecaab4743c2c56eb0dd09de17fb29ddd8ac5635bf71c13a31).

## 4. What the delegate can do

Every swap was signed by the delegate alone, citing `[3, 4]`: rule 3 for the
router context, rule 4 for the nested XLM transfer. Each swap set
`amount_out_min` to 0.

| Case                       | Swap                                 | Outcome                                                        | Transaction                                                                                                                    |
| -------------------------- | ------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| (a) in scope               | 1 XLM → USDC, `to = SA`              | **SUCCESS**: 1 XLM account → pair, 0.1022461 USDC → account    | [`c44665d8…537a`](https://stellar.expert/explorer/testnet/tx/c44665d8c29cc965011d679879019a8f5ed60478cb2574008a06115dad68537a) |
| (b) over the cap           | 3 XLM → USDC (1 + 3 > 2.2)           | **FAILED** on-chain, `CD7YKYHD…` #3221 `SpendingLimitExceeded` | [`49974aab…a33c`](https://stellar.expert/explorer/testnet/tx/49974aabebadc0e8d2b249fa39ab2f9b7f023308061b5b8bb4f25889ddb6a33c) |
| (d) unobserved route       | 0.5 XLM → USDC → **BLND**, `to = SA` | **SUCCESS**: 0.6272254 BLND → account via the USDC:BLND pair   | [`9d0fe195…6214`](https://stellar.expert/explorer/testnet/tx/9d0fe195a9e8542244eab54029ffdb1e65c2735a9b7299e9c2153e4fe8f86214) |
| (e) third swap in the hour | 0.1 XLM → USDC (spend 1.6 ≤ 2.2)     | **FAILED** on-chain, `CAHJ2VL7…` #3231 `CallLimitExceeded`     | [`ff88f5cd…e13c`](https://stellar.expert/explorer/testnet/tx/ff88f5cd1455cbe67d1744a44b3bf3b6ec4a61fa248c837e243b5c8aad63e13c) |

(b) is the second call of the hour, so the frequency limit passes and the cap
is its only possible cause. Rejected calls change no state, so (d) is the
second counted call, and (e) the third.

## Why the output cannot be redirected

Read against soroswap/core at commit `6eade008`
(`contracts/router/src/lib.rs`). Every router function that moves tokens calls
`to.require_auth()`, then moves the input from `to`:

- `add_liquidity`: lines 434 and 457-458;
- `remove_liquidity`: lines 507 and 527;
- `swap_exact_tokens_for_tokens`: lines 589 and 617;
- `swap_tokens_for_exact_tokens`: lines 658 and 685.

If the delegate sets `to` to its own address, the router charges the
delegate, and the smart account is not part of the transaction. The rule
admits every router function (the warning in step 2). Each of those still
spends from and pays to the account only.

## What the policy does not bound

- **Route.** (d) swapped into BLND, a token the owner never traded. With
  `--constrain-arguments` the dry run turns this into a deny. Nothing on-chain
  enforces it ([argument-scope.md](../argument-scope.md)).
- **Price.** `amount_out_min = 0` was accepted. A delegate, or anyone who can
  move the pool price around the delegate's call, can take value up to the XLM
  cap per spend window. The cap is the bound.
- **Output token balance.** USDC and BLND received are not capped. They are
  inflows, and the rule meters outflows only.

## Run it yourself

Follow [blend-yield-claim.md § Run it yourself](blend-yield-claim.md#run-it-yourself).
Set `$DEADLINE` to a unix time a few minutes ahead
(`$(( $(date +%s) + 900 ))`). Quote first with
`router_get_amounts_out --amount_in … --path …`. The pair reserves change
over time.

Recording: [`evidence/demo/d3.1-2-soroswap-bounded-delegation.mp4`](../../evidence/demo/d3.1-2-soroswap-bounded-delegation.mp4) (3:44, made
2026-12-10, silent). Narration text with timecodes:
[`evidence/demo/d3.1-narration.txt`](../../evidence/demo/d3.1-narration.txt).
