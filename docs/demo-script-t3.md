# Demo script: Tranche 3 recorded demo (5:00 maximum)

The teleprompter for the T3 submission video. Five beats on one story: the
released package records a real payment, synthesizes a rule, the chain
enforces it, the same flow runs on mainnet, and the evidence is public.

Every **EXPECT** block below was captured on 2026-12-10 from the published
`policywright@1.0.0` in an empty directory, except where a beat cites a
committed capture by path. Re-run the commands the
morning of recording. If an output differs, film the new output and update
this file; do not read old text over new output.

Recorded cut: [`evidence/demo/t3-demo.mp4`](../evidence/demo/t3-demo.mp4)
(2:51, made 2026-12-10). Beat times below are from that cut.

## Gate summary (2026-12-10)

| Beat                              | Surface                             | Status                                                                        |
| --------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------- |
| 1. v1.0.0 via npx                 | CLI + MCP server from the package   | Ready. Published on npm 2026-12-10.                                           |
| 2. Record, synthesize, deny table | SEP-41 subscription walkthrough     | Ready. Re-recorded live on 2026-12-10; output equals the committed recording. |
| 3. Permit and deny on-chain       | Enforcement proof, testnet          | Ready from committed transactions.                                            |
| 4. Mainnet                        | D3.4                                | Ready. Run on mainnet 2026-12-10; EXPECT blocks are that run's captures.      |
| 5. Proof wall                     | tests, coverage, threat model, docs | Ready. The docs site is live at `https://nectarlabs.io/policywright/`.        |

## Recording notes

- One take per beat; cut between beats. Terminal at 16 pt or larger, dark
  theme, 1080p or higher.
- Never show `.env`, a secret key, or a seed phrase. The mainnet beat shows
  public keys only.
- Lower thirds: `D3.3 · Release`, `D3.1 · Walkthrough`, `Enforcement`,
  `D3.4 · Mainnet`, `D3.5 · Evidence`.
- The subscription payment `9700f420…edb0` was recorded from testnet RPC on
  2026-12-10. Testnet RPC keeps about seven days of transactions; if
  `record` returns `TX_NOT_FOUND`, use the committed recording
  `examples/live/2026-12-08/subscription/recorded.json` and say so on screen.
- Upload public or unlisted; open the link logged out before submitting.

Prep (a clean directory, no clone needed):

```sh
mkdir pw-demo && cd pw-demo
npm init -y && npm install policywright
```

---

## Beat 1: v1.0.0 from npm (0:00–0:31)

**SAY**

> Policywright turns a transaction you already made into the smallest
> OpenZeppelin smart-account permission that allows it, and shows you what
> that permission does and does not stop. Version 1.0.0 is on npm and runs
> with one command: a CLI, an MCP server with four tools, and an agent skill.

**DO**

```sh
npx policywright --help | head -3
```

**EXPECT**

```text
policywright — synthesize a least-privilege smart-account authorization

Usage:
```

**DO**

Start `policywright-mcp` from the same package and list its tools from any
MCP client.

**EXPECT** (captured with a stdio client against `npx policywright-mcp`)

```text
server {"name":"policywright","version":"1.0.0"}
tools record,synthesize,simulate,verify
```

**SAY**

> The four tools are record, synthesize, simulate and verify. There is no
> install tool. Installing a rule is a separate step that a person signs.

---

## Beat 2: record, synthesize, deny table (0:31–1:12)

**SAY**

> A merchant wants to pull a subscription payment from my smart account. I
> paid them once, by hand. Policywright records that payment.

**DO**

```sh
npx policywright record 9700f4208e152f18b772d3c6307e20f3aa16a544d875df3e0840686163d4edb0 \
  --account CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D > recorded.json
npx policywright synth --input recorded.json --frequency-max 1 --frequency-window 600
```

**EXPECT** (excerpt)

```text
Observed flow
-------------
  call transfer @ CDAWH4G7EXIMH5D3INO3DBXYBAQCWW6NXQ3OFVLR66XMQRAR3TFI2S42
  out  1 PWT

Policies (2)
--------
  - spending-limit: PWT <= 1.1 per 86400s (observed gross out 1)
  - frequency-limit: <= 1 call(s) per 600s
```

**SAY**

> One transfer, one token. The rule allows that call, at most once per
> billing period, capped at 1.1 times the amount I paid. The cap is a stock
> OpenZeppelin policy. Policywright generates code only for what the stock
> policies cannot express, here the once-per-period limit.

**DO**

```sh
npx policywright simulate --input recorded.json --frequency-max 1 --frequency-window 600
```

**EXPECT**

```text
| Scenario | Decision | Reason |
| --- | --- | --- |
| replay recorded flow | ✅ permit (permit) | within scope, lifetime, spend cap, and frequency limits |
| over the spend cap | ⛔ deny (spending-limit) | outflow of 1.1000001 PWT exceeds the 1.1 cap per 86400s |
| call to an unseen function | ⛔ deny (scope) | set_admin @ CDAWH4G7EXIMH5D3INO3DBXYBAQCWW6NXQ3OFVLR66XMQRAR3TFI2S42 is outside the recorded scope; on-chain, the stock spending_limit on this rule rejects every function but transfer |
| call after rule expiry | ⛔ deny (lifetime) | call at 1799267370 is after the rule expires at 1799267369 |
| over the frequency limit | ⛔ deny (frequency-limit) | this would be call 2 within 600s, over the cap of 1 |
```

**SAY**

> That is the dry run, offline, before anything is installed. The full
> walkthrough, including what the rule does not check, is in the repository.

Show `docs/walkthroughs/sep41-subscription.md` for two seconds, scrolled to
"4. What the merchant can do": in case (d) the merchant key paid an address
other than the merchant, and nothing on-chain checked the payee.

---

## Beat 3: the chain enforces it (1:12–1:36)

**SAY**

> A dry run is a prediction. This is the chain. I installed a rule
> synthesized the same way for a delegate key, then had that key try six
> calls.

**SHOW** `examples/live/2026-12-08/prove/README.md`, the Cases table, then
open two explorer links:

- (a) in scope, SUCCESS:
  <https://stellar.expert/explorer/testnet/tx/127af230a52bc2f6bb925fbfb57882d4bdf920d3bc7f5f31fa24bab27e9a3178>
- (b) over the cap, FAILED, `CD7YKYHD…` error #3221 `SpendingLimitExceeded`:
  <https://stellar.expert/explorer/testnet/tx/a32eeb7ba896ff945d1956f7d7842e0c266dc97fb67f13391ac4706846ab55b0>

**EXPECT** (the table rows, from the committed README)

```text
(a) in scope         SUCCESS
(b) over the cap     FAILED on-chain   CD7YKYHD… #3221 SpendingLimitExceeded
(c) out of scope     FAILED on-chain   smart account #3002 UnvalidatedContext
(e) unseen function  FAILED on-chain   CD7YKYHD… #3223 NotAllowed
(d1) second call     SUCCESS
(d2) over frequency  FAILED on-chain   CAHJ2VL7… #3231 CallLimitExceeded
```

**SAY**

> The in-scope payment succeeded. The over-cap payment failed. Each failure
> is a real transaction, and the diagnostic events name the contract and the
> error code that refused it.

---

## Beat 4: mainnet (1:36–2:22)

The mainnet run took place on 2026-12-10 (FACTS §7.14). Every block below is
from `examples/live/2026-12-10/mainnet/`. Film the captures and the explorer.
Do not re-run mainnet commands on camera.

**SAY**

> On mainnet, Policywright deploys nothing of its own. The account and the
> spending limit policy are OpenZeppelin source, already deployed by the
> Stellar Smart Account Kit, and I rebuilt both byte for byte.

**SHOW** `examples/live/2026-12-10/mainnet/install.txt`, the confirmation:

**EXPECT**

```text
MAINNET submit: add_context_rule "pw:transfer"
  estimated fee: 0.2687038 XLM (2687038 stroops; resource 2686938)
Type "mainnet" to sign and submit, anything else to skip:
```

**SAY**

> Every mainnet send needs an explicit flag and its own key. It shows its fee
> and waits for the word "mainnet". The rule I recorded from a real mainnet
> payment is installed for a delegate key, capped at 0.11 XLM per day.

**SHOW** the account and the install transaction:

- <https://stellar.expert/explorer/public/contract/CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU>
- <https://stellar.expert/explorer/public/tx/a75c1be70b7e3d35ce910bfae41a1a641ef09a88a7ef014e7cdafd63fed65cdd>

**SAY**

> Verify reads the account back and matches the artifact.

**SHOW** `verify.txt`, then `05-delegate-over-cap.txt`:

**EXPECT**

```text
verify ok — 1 context rule(s) match on-chain snapshot (live CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU).
```

```text
status: FAILED
expected: reject → as expected
tx: https://stellar.expert/explorer/public/tx/ed163450d58e7c3816bb81d8c7c14dd5383685d270a447e1ad78816ef1184094
rejected on-chain by: CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG contract error #3221
```

**SAY**

> The delegate paid 0.1 XLM in scope. The next 0.05 went over the cap, and
> OpenZeppelin's spending limit refused it on mainnet, with error 3221.

---

## Beat 5: proof wall (2:22–2:51)

**SHOW**, two to four seconds each:

1. CI on `main`: <https://github.com/NectarLabsio/policywright/actions>.
2. `docs/COVERAGE-REPORT.md` (measured 2026-12-08): 223 TypeScript tests in
   18 files, 34 Rust tests; TypeScript statements 54.57%, branches 69.34%,
   functions 80.30%. The suite is 234 tests in 19 files after the mainnet run.
3. `docs/THREAT-MODEL.md`: TM-1 to TM-16, with TM-2 and TM-3 open (no stock
   policy checks recipients or function names).
4. `docs/oz-review/README.md`: the posted OpenZeppelin comment and issue.
5. The release: <https://github.com/NectarLabsio/policywright/releases/tag/v1.0.0>
   and <https://www.npmjs.com/package/policywright>.
6. The Stellar Docs PR: <https://github.com/stellar/stellar-docs/pull/3291>.
7. The docs site: <https://nectarlabs.io/policywright/>.

**SAY**

> Every result in this video has a transaction or a test behind it, and the
> limits are written down next to the results. The threat model lists what no
> stock policy checks. The release is tagged and published, and a guide is
> proposed to the Stellar developer docs. Generated contracts are
> illustrative and unaudited — not for production deployment until
> independently reviewed.
