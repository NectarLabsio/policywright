# On-chain enforcement proof (testnet, 2026-12-07 UTC)

A policy Policywright synthesized from a recorded transaction was installed
on an OpenZeppelin smart account. The account's own `__check_auth` and the
installed policies then permitted the in-scope call and rejected the others.
Every transaction below is on testnet, and each rejection names the contract
and error code that refused it. Times are UTC: 19:46–19:53Z on 2026-12-07,
which was 2026-12-08 local time, the date this directory is named after.

## Setup

| Item | Value |
| --- | --- |
| Smart account (stellar-accounts 0.7.3, wasm `4bf6ab60…7737`) | [`CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D`](https://stellar.expert/explorer/testnet/contract/CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D) |
| Owner key (signer on rule 0, `Default`) | `GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W` |
| Delegate key (signer on rule 1 only) | `GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ` |
| FrequencyLimitPolicy (generated, 0.7.3, wasm `45c946eb…6b7f`) | [`CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH`](https://stellar.expert/explorer/testnet/contract/CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH) |
| Stock `spending_limit` wrapper (0.7.3, wasm `b8131a83…fd49`) | [`CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA`](https://stellar.expert/explorer/testnet/contract/CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA) |
| Native XLM SAC (in scope) | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |
| PWT test-asset SAC (out of scope; issued by the owner key) | `CDAWH4G7EXIMH5D3INO3DBXYBAQCWW6NXQ3OFVLR66XMQRAR3TFI2S42` |

## Flow

1. **Recorded flow.** The owner moved 2 XLM out of the smart account through
   rule 0 (`00-owner-outflow.json`, tx
   [`3024e157…9e8d`](https://stellar.expert/explorer/testnet/tx/3024e157308914b710f3aba66391c9ef59342c7b0c39a4f8b1f54a8ee5a09e8d)).
   This used the same `prove` command as the cases below.
2. **Record** that hash with `--account CA5PHZEK…WZ4D` → `recorded.json`
   (one `transfer` call, outflow 2 native).
3. **Synthesize** with `--frequency-max 2 --frequency-window 3600` →
   `synth.txt`, `context-rule.json`: rule `pw:transfer`, CallContract(XLM SAC),
   FrequencyLimitPolicy ≤ 2 calls / 3600 s and stock `spending_limit`
   22000000 stroops (2.2 XLM) per 17280 ledgers.
4. **Simulate** offline → `simulate.txt`. The table shows a permit for the
   replay and denies for over-cap, unseen function, after-expiry and
   over-frequency.
5. **Install** as rule 1 with the delegate as its only signer. The owner
   authorized the install through rule 0 (`install.txt`, tx
   [`025b4d67…68b3`](https://stellar.expert/explorer/testnet/tx/025b4d67df459e8d71d88517175a08a63c2f5c58fdb70ef8bd592472f67368b3)).
6. **Verify** live → `verify-after-install.txt`: `verify ok`.
7. **Prove.** The delegate signed each case below with
   `npm run cli -- prove --signer-key-env POLICYWRIGHT_DELEGATE_SECRET_KEY …`.

## Cases

The order matters. FrequencyLimitPolicy runs before `spending_limit` on rule
1, and rejected transactions do not change state. Running (b), (c) and (e)
before (d1) means each rejection has exactly one possible cause.

| Case | Call (by the delegate) | Rule ids | Outcome | Rejected by | Transaction |
| --- | --- | --- | --- | --- | --- |
| (a) in scope | XLM `transfer` SA→owner, 1 XLM | `[1]` | **SUCCESS** | — | [`127af230…3178`](https://stellar.expert/explorer/testnet/tx/127af230a52bc2f6bb925fbfb57882d4bdf920d3bc7f5f31fa24bab27e9a3178) |
| (b) over the cap | XLM `transfer`, 3 XLM (> 2.2) | `[1]` | **FAILED** on-chain | `CD7YKYHD…` #3221 `SpendingLimitExceeded` | [`a32eeb7b…55b0`](https://stellar.expert/explorer/testnet/tx/a32eeb7ba896ff945d1956f7d7842e0c266dc97fb67f13391ac4706846ab55b0) |
| (c) out of scope | PWT `transfer` (a different contract), 1 PWT | `[1]` | **FAILED** on-chain | smart account #3002 `UnvalidatedContext` | [`2e67f4f5…83b8`](https://stellar.expert/explorer/testnet/tx/2e67f4f588a85cda0b2121f96144b463a3155825d72b8e1b348fc5296b4e83b8) |
| (e) unseen function | XLM `approve` (in-scope contract, not `transfer`) | `[1]` | **FAILED** on-chain | `CD7YKYHD…` #3223 `NotAllowed` | [`f6e4f6d0…1150`](https://stellar.expert/explorer/testnet/tx/f6e4f6d07684d38de37964247df2800b692e683e0f05b94e1ee0e9e1cde31150) |
| (d1) second call | XLM `transfer`, 1 XLM (total 2.0 ≤ 2.2) | `[1]` | **SUCCESS** | — | [`fa75848f…c1fb`](https://stellar.expert/explorer/testnet/tx/fa75848fe82b223009f3eefa4b6f7c8cbf80f56c8e2464964fd3db084dc2c1fb) |
| (d2) over frequency | XLM `transfer`, 0.1 XLM (total 2.1 ≤ 2.2; third call in 3600 s) | `[1]` | **FAILED** on-chain | `CAHJ2VL7…` #3231 `CallLimitExceeded` | [`cc9dbecf…8be1`](https://stellar.expert/explorer/testnet/tx/cc9dbecf879e230576ff6d5794c68e360ce66f7bdf32dc6bc8bdd106dc498be1) |
| (c2) wrong rule | XLM `transfer`, 1 XLM, citing the owner's rule 0 | `[0]` | rejected in simulation (not submitted) | smart account #3002 `UnvalidatedContext` | — |

Error codes:

- stellar-accounts 0.7.3: `smart_account/mod.rs:541-551` and
  `policies/spending_limit.rs:126-134`.
- FrequencyLimitPolicy: `contracts/frequency-limit-policy/src/lib.rs:117-119`
  at commit `f192509`, the source of the instance used here (`CAHJ2VL7…`).
  From Policywright 1.1.0 the same errors are 3930–3934.

Case (e) shows that the function scoping in `context-rule.json` (`observed
fns: transfer`) is enforced on-chain by the stock policy, not by the rule.
Rules match at contract level, as the composition notes say. `spending_limit`
rejects every function other than `transfer`
(`spending_limit.rs:240-292`).

## How rejected calls reach the chain

A call the account rejects fails its authorized simulation, so simulation
gives no transaction data to submit with. With `--footprint-from
<passing capture>`, `prove` submits anyway. It uses a footprint merged from:

- the passing template (the account's rule and policy storage);
- the unauthorized recording simulation of the call itself;
- both nonce keys.

`src/install/sign-delegated.ts` `mergeTransactionData` does the merge. The
transaction then fails inside the account's `__check_auth`. `prove` reads the
first contract error from the transaction's on-chain diagnostic events into
`rejection`.

## Verifying without trusting this README

- Each `*.json` capture holds the RPC's `getTransaction` body in `raw`,
  including `envelopeXdr`, `resultMetaXdr` and `diagnosticEventsXdr`. These
  outlive the RPC's ~7-day retention.
- `test/prove.test.ts` re-decodes those events and asserts the contract and
  code of each rejection.
- While retention lasts, each hash also resolves through stellar.expert or
  any testnet RPC `getTransaction`.

## Capture notes

- `00-owner-outflow.json` and `a-in-scope.json` were written before `prove`
  gained the `rejection` field. Both are SUCCESS, so the field would be
  `null`.
- `first-run/` holds the first submissions of (b) and (c). They have the same
  calls and outcomes as the table (`6b6b86cf…0dc0`, `527cb06a…29fc`), but were
  taken before `rejection` existed. The cases were resubmitted so the cited
  captures name their rejecting contract. The first-run events are still in
  the files' `raw`.
- Setup transactions:
  - G→SA funding: [`ffb65d01…d8bc`](https://stellar.expert/explorer/testnet/tx/ffb65d010410b356890c790b7ad1f100944d1301d592ed8a9c3eba81d0d6d8bc)
    (2 XLM) and [`7bf8ce0e…d73c`](https://stellar.expert/explorer/testnet/tx/7bf8ce0e0d84857ced20ab285f307a56a7c8dbb06742b1023748533f1069d73c)
    (20 XLM).
  - PWT SAC deploy: [`824f91c2…2a5f`](https://stellar.expert/explorer/testnet/tx/824f91c2f76d2bf26ac8efd4bd2b13562dcaf9e28f07ad82696d81e2ca972a5f).
  - PWT mint (100 PWT to the account): [`256d68bf…1ef1`](https://stellar.expert/explorer/testnet/tx/256d68bff48a02ff07e31978e9b24fcf291111ca799f288776047951357a1ef1).
- `setup/` holds the raw `getTransaction` bodies of the setup transactions and
  the install transaction.
- No secret appears in any file here. Signatures in `envelopeXdr` are public
  by construction. Keys came from the gitignored `.env`.
