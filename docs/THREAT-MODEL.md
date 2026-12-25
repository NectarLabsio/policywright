# Threat model

Status: 2026-12-08, at commit `72e5ba6` and later. This document covers
Policywright's own code and the authorizations it produces. Policywright has
**not** been independently reviewed or audited. Generated contracts are
illustrative and unaudited — not for production deployment until independently
reviewed.

Read with:

- [COVERAGE-REPORT.md](COVERAGE-REPORT.md): what the tests exercise.
- [FACTS.md §7.10](FACTS.md): the on-chain enforcement results this model
  cites.
- [examples/live/2026-12-08/prove/](../examples/live/2026-12-08/prove/README.md):
  the raw captures.

## 1. What Policywright does, and where it can go wrong

Policywright turns a transaction a user already performed into an
OpenZeppelin smart-account _context rule_ with policies attached. A delegate
key, such as an agent's, can then repeat that flow and nothing broader. The
pipeline is:

```mermaid
flowchart TB
  RPC["Soroban RPC (public or --rpc-url)"] -->|transactions by hash| REC[record]
  REC -->|RecordedTx| SYN["synthesize (pure)"]
  SYN -->|"spec + context-rule.json + generated Rust"| SIM["simulate (pure, offline)"]
  SIM -->|permit / deny / flag table| HUMAN{{"human review"}}
  HUMAN -->|"install (owner key signs, testnet only)"| SA["OZ smart account on-chain"]
  SA -->|"get_context_rule*, read-only"| VER[verify]
  DEL["delegate key (agent)"] -->|"calls through the account"| SA
  AGENT["agent via MCP"] -.->|"record / synthesize / simulate / verify only"| REC
```

Trust boundaries:

1. **Chain data entering the recorder** (RPC responses).
2. **Artifacts crossing to a human** (spec, notes, simulation table).
3. **The install signature**, the one step that changes on-chain
   authority.
4. **The smart account's `__check_auth` and policies**, which enforce the
   rule on every later call.
5. **The MCP boundary**, where an agent can propose but cannot sign.

## 2. Assets

| Asset                                                 | Where it lives                                         | Why it matters                                                  |
| ----------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------- |
| Funds and claimable rewards held by the smart account | On-chain                                               | The rule decides what a delegate can move or redirect           |
| Owner key (signer on the account's `Default` rule)    | User's wallet or `.env` (testnet)                      | Full authority over the account, including installing rules     |
| Delegate key (signer on the synthesized rule only)    | Agent's environment                                    | Bounded authority: only what the rule and its policies admit    |
| The reviewed artifact (`context-rule.json`)           | User's disk                                            | What the human approved; install reads it                       |
| Generated `FrequencyLimitPolicy`                      | `contracts/frequency-limit-policy`, testnet deployment | Enforces call frequency; a defect widens or blocks the delegate |

## 3. Actors and assumptions

- **Owner (trusted).** Reviews the simulation, signs the install, holds the
  key on the `Default` rule.
- **Delegate (semi-trusted).** May be an automated agent, and may be
  compromised or manipulated. Policywright's purpose is to bound what it can
  do.
- **Agent through MCP (untrusted input source).** May be steered by prompt
  injection. It can only read chain data and run pure functions.
- **RPC provider (trusted for integrity, not authority).** Policywright does
  not verify RPC responses against ledger headers. A lying RPC changes what
  gets recorded, but cannot install anything.
- **OpenZeppelin `stellar-accounts` 0.7.3 and the Soroban host (trusted).**
  Enforcement is theirs. Policywright composes their stock policies and adds
  one generated policy.
- **Dependencies (trusted, pinned).** `@stellar/stellar-sdk` exactly
  `15.1.0`, `@modelcontextprotocol/sdk` `^1.30.0`; Rust crates locked by
  `Cargo.lock` and built `--locked` in CI.

## 4. What the chain is shown to enforce

On testnet, a rule synthesized from a recorded 2 XLM outflow was installed
with a separate delegate signer. The delegate's calls then gave these results
(FACTS §7.10). Every rejection is decoded from the transaction's own
diagnostic events and re-asserted by `test/prove.test.ts`.

| Property                                          | Result                                           |
| ------------------------------------------------- | ------------------------------------------------ |
| In-scope call within limits succeeds              | SUCCESS (`127af230…`)                            |
| Amount above the spend cap is refused             | FAILED, `spending_limit` #3221 (`a32eeb7b…`)     |
| A different contract is refused                   | FAILED, smart account #3002 (`2e67f4f5…`)        |
| A non-`transfer` function on the token is refused | FAILED, `spending_limit` #3223 (`f6e4f6d0…`)     |
| A call beyond the frequency limit is refused      | FAILED, FrequencyLimitPolicy #3231 (`cc9dbecf…`) |
| The delegate cannot borrow the owner's rule       | rejected in simulation, #3002                    |

These results hold for a **token rule with `spending_limit` attached**.
TM-2 and TM-3 describe the rules that lack it. The FrequencyLimitPolicy code
is from an instance deployed before Policywright 1.1.0; from 1.1.0 the same
refusal is #3931 (TM-10).

The three [walkthroughs](walkthroughs/README.md) (2026-12-07, same account,
`test/walkthroughs.test.ts`) also show what the chain does **not** enforce:

| Property                                                                                           | Result                                             |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| A subscription merchant key pays an address other than the merchant                                | SUCCESS (`946f5c67…`), TM-3                        |
| A delegate swaps through a token the owner never used, with `amount_out_min = 0`                   | SUCCESS (`9d0fe195…`), TM-3                        |
| A delegate with a Blend `claim` rule sends the rewards to itself                                   | SUCCESS (`d8f07513…`), TM-3                        |
| A delegate with a Blend `claim` rule withdraws the account's collateral to itself through `submit` | SUCCESS, 1 XLM pool → delegate (`3d4ce336…`), TM-2 |

## 5. Threats

Severity is judged for a mainnet user who installs a synthesized rule as
emitted:

- **High:** a delegate can move or redirect value beyond what the recording
  showed.
- **Medium:** this needs operator error or a second failure.
- **Low:** defence in depth, or testnet-only.

### TM-1 Hostile or wrong recording source — Medium

**Threat.** The RPC returns fabricated transactions, or the user records the
wrong hash or the wrong subject. The synthesized rule then authorizes the
wrong flow.

**In place.**

- The recorder decodes only what the transaction carries (`src/sources/`).
- `--account` must appear in the transaction, or the recorder refuses with
  `BAD_INPUT` (REALITY-CHECK F4).
- It warns when the subject appears but moved nothing (`1143868`).
- Every input hash is echoed in the artifact's `source`.
- The simulation table and notes go to the human before install.

**Residual.** RPC responses are not checked against ledger headers. A user
who records through a malicious `--rpc-url` and approves without reading gets
a malicious rule. Cross-check hashes on an explorer before installing.

### TM-2 Rules on protocol contracts admit every function — Critical on lending pools, High elsewhere

**Threat.** OZ context rules match at contract level:
`CallContract(address)` admits any function on that contract
(`storage.rs:289-304`). The synthesizer records the observed functions as
`observedFns`, but that field is advisory and nothing on-chain enforces it.

**In place.**

- On **token** rules, the stock `spending_limit` rejects every function
  except `transfer` (`spending_limit.rs:240-292`). The on-chain proof shows
  `approve` refused (#3223).
- The synthesizer binds `spending_limit` only to rules whose observed
  function is `transfer` (`test/oz-context-rules.test.ts`).
- Each rule's notes say that function names are not enforced.
- For every rule no policy narrows, `synthesize` warns that the rule admits
  every function of its contract.
- `simulate` models this. An unrecorded function on such a rule is a
  **flag** ("the installed rule PERMITS it on-chain"), not a deny. It is a
  deny only where a stock `spending_limit` narrows the rule.

**Residual.** Rules on **protocol** contracts carry only the
FrequencyLimitPolicy, for example the Blend pool (`claim`) or the Soroswap
router (`swap_exact_tokens_for_tokens`). On those rules a delegate can call
any function of the contract, up to the frequency limit. Any token the call
pulls from the account still needs a token rule, so it is capped there
(TM-4). Functions that move value without pulling from the account are not
capped. What that means depends on the contract:

- **Blend pool: shown on-chain.** A delegate holding only the rule
  synthesized from a `claim` called
  `submit(SA, SA, to = delegate, [WithdrawCollateral])`. The pool paid 1 XLM
  of the account's collateral to the delegate (`3d4ce336…`,
  [walkthrough](walkthroughs/blend-yield-claim.md)). `submit` asks only
  `from` and `spender` to authorize (blend-contracts-v2 `0bf9b74d`
  pool/src/contract.rs:452-466), and pays withdrawals from the pool to `to`
  (submit.rs:229-230). The account authorizes no token transfer, so no
  spending limit sees it. Only the frequency limit and the pool's health
  check bound it.
- **Soroswap router: bounded by the token rule.** Every router function that
  moves tokens charges and pays the same address, `to`, and asks `to` to
  authorize (soroswap/core `6eade008` router lib.rs:434/457, 507/527,
  589/617, 658/685). A call that touches the account's funds therefore pulls
  them through the account's token rule, under its cap.

**Recommendation.** Narrow protocol rules by function. Two routes exist and
Policywright ships neither yet: a function-allow-list policy generated by
Policywright, or OpenZeppelin's call guard if our proposal
[#1016](https://github.com/OpenZeppelin/stellar-contracts/issues/1016) is
accepted (no maintainer reply as of 2026-12-25). On 2026-12-23 a third party
[posted](https://github.com/OpenZeppelin/stellar-contracts/issues/1016#issuecomment-7994653083)
an unaudited, testnet-only implementation of that guard, with transactions
in which it refuses the `claim` and `submit` calls that pay the delegate. We
have not reviewed its code. Until a reviewed guard is in place, do not install
a rule on a lending pool for a key you do not trust. For any other protocol contract, review the
contract's full interface before installing.

### TM-3 Arguments are unconstrained; recipient redirection is uncapped — High

**Threat.** The synthesizer does not constrain arguments, except the swap
path when `--constrain-arguments` is on (`docs/argument-scope.md`). In the
recorded flow, `swap_exact_tokens_for_tokens(…, to, …)` and `harvest(to)` both
take a recipient.

- **Swap recipient: not exploitable on Soroswap.** The router charges `to`
  and asks `to` to authorize (TM-2), so `to = delegate` spends the
  delegate's own tokens. An earlier version of this entry said the account's
  input would be pulled under the cap. That was wrong.
- **Swap route and price: shown on-chain.** A delegate swapped through a
  token the owner never traded, with `amount_out_min = 0` (`9d0fe195…`,
  [walkthrough](walkthroughs/soroswap-bounded-delegation.md)). The route
  check (`--constrain-arguments`) runs in the dry run only. A bad route or
  price can lose value up to the XLM cap per spend window.
- **Claim recipient: shown on-chain.** For Blend's
  `claim(from, reserve_token_ids, to)` (FACTS §3.4), rewards go to `to`
  without any transfer authorized by the account. A delegate sent the
  rewards to itself (`d8f07513…`,
  [walkthrough](walkthroughs/blend-yield-claim.md)). No spending limit meters
  this. Only the frequency limit bounds it.
- **Token payee: shown on-chain.** On a token rule, `spending_limit` meters
  the amount and ignores `to`. A subscription merchant key paid an address
  other than the merchant (`946f5c67…`,
  [walkthrough](walkthroughs/sep41-subscription.md)). The cap still bounds
  the loss per spend window.

**In place.**

- A DELTA note in every artifact says the arguments are UNCONSTRAINED
  (`449e3ce`).
- The `--constrain-arguments` swap-path check (D2.3).
- The frequency limit.

**Residual.** Real. Each case above was executed on testnet.

**Recommendation.** Pin recipient arguments to the account in a generated
argument policy, for claims and swaps that should pay the account itself.
That does not fit a payment to a third party, such as a subscription
merchant. There, OpenZeppelin's `recipient_guard` (#1008, admits `transfer`
only to an allowlist) is the planned route once Policywright moves to the
0.9.0 line; today it exists only in the `v0.9.0-rc.1` prerelease. #1016 does
not cover a swap route or a minimum output. Until then, do not delegate
reward-claiming functions to an untrusted key.

### TM-4 Cap sizing and time basis — Medium

**Threat.** The cap is the observed gross outflow × 1.1, per window. The
window is measured in ledgers, and seconds are converted at an estimated 5 s
per ledger (`spending_limit.rs:88-94`; OZ `DAY_IN_LEDGERS`). If ledgers close
faster, the window is shorter in wall time; if slower, longer. A delegate
spends up to the cap every window.

**In place.**

- The conversion is stated in the notes.
- Gross (not net) outflow is capped, so claim-in plus swap-out cannot net to
  zero (`test/oz-context-rules.test.ts`).
- Inflow-only assets get no rule.

**Residual.** The cap is per window, not per lifetime, so total exposure is
cap × windows in the rule's lifetime. Choose `--lifetime` and
`--cap-multiplier` accordingly.

### TM-5 Lifetime and expiry drift — Low

**Threat.** `valid_until` is a ledger sequence computed from the recording
ledger plus an estimated lifetime. Rules expire silently, and an expired rule
stops authorizing without any error to the owner.

**In place.**

- `prepare-install` recomputes `valid_until` from the live ledger head.
- `verify` reports expired rules against the ledger it read at (`8fb35f7`).

**Residual.** Expiry is fail-closed: the delegate loses authority, not the
owner.

### TM-6 Signers on the `Default` rule bypass every synthesized limit — Medium

**Threat.** A signer on the account's `Default` rule (id 0) satisfies any
context with that rule's policies, which are usually none. If the delegate
key is also on `Default`, the synthesized rule constrains nothing. Also,
`install` defaults `--signer` to the operator's own key, so omitting
`--signer` puts the owner key on the new rule and gives the delegate nothing.

**In place.**

- The on-chain proof shows a delegate not on rule 0 cannot cite it (#3002).
- The install guide uses an explicit `--signer`.

**Residual.** `install` does not check that the delegate key is absent from
other rules.

**Recommendation.** Have `prepare-install` read the account's rules and
refuse a signer already present on a broader rule.

### TM-7 The installed artifact may differ from the reviewed one — Medium

**Threat.** `install` reads `context-rule.json` from disk. Nothing binds the
file to the simulation the human reviewed. An edit between review and
install, by a person, a tool or an agent with file access, goes unnoticed.

**In place.**

- `verify` after install compares the chain with a given artifact file.
- Install prints the rule set and submits only what the plan contains.

**Residual.** If both the installed file and the verified file are the edited
one, verify passes.

**Recommendation.** Have `simulate` print a sha256 of the artifact and
`install` require it (`--expect-sha256`).

### TM-8 Agent manipulation through MCP — Medium

**Threat.** An agent steered by injected content proposes a policy wider than
the user wants, or proposes recording a hash the user did not make.

**In place.**

- The MCP server exposes exactly four tools: `record`, `synthesize`,
  `simulate` and `verify`. It has no install, deploy or sign tool
  (`test/mcp-stdio.test.ts`: "lists exactly the four tools and never
  install/deploy/prepare_install").
- It holds no secrets. Live `verify` reads with a random public source and no
  key (`72e5ba6`).
- Tool descriptions and the skill require the agent to show notes, warnings
  and the simulation, and to ask before widening caps or lifetimes.
- Installation is a separate CLI step a human runs.

**Residual.** A human who approves without reading.

### TM-9 Key handling on the operator's machine — Medium

**Threat.** Testnet keys sit in a plaintext, gitignored `.env`. A process
running as the same user can read them. The CLI passes a secret to
stellar-cli through the `STELLAR_ACCOUNT` environment variable, never through
argv.

**In place.**

- Secrets are never printed or written to artifacts.
  `test/secret-scan.test.ts` fails CI if any tracked file contains a valid
  Stellar secret seed.
- `prove` names its key by variable (`--signer-key-env`), not by value.
- Install, prove and `account:create` refuse every network except testnet.
- The preferred signing path is a wallet (Freighter `signAuthEntry`). The
  local signer is labelled as a fallback.

**Residual.** Local-machine compromise is out of scope. Do not put mainnet
keys in `.env`.

### TM-10 Defects in the generated FrequencyLimitPolicy — Medium (testnet only)

**Threat.** A bug in the generated contract could admit more calls than
configured, admit callers it should not, or block the delegate. Storage is
keyed `(smart_account, context_rule_id)`. History is bounded by
`MAX_HISTORY_ENTRIES`. The window uses the ledger timestamp.

**Found and fixed (2026-12-07): unsigned calls admitted — Critical.**

- In stellar-accounts 0.7.3, a rule with policies matches even when none of
  its signers authenticated; the policies must check (`storage.rs:315-325`).
- The generated policy ignored `authenticated_signers`. On a rule where it
  was the only policy, which is every protocol rule Policywright emits, an
  AuthPayload with an empty signer set passed. Anyone could act through the
  rule up to the frequency limit, not only the delegate.
- `enforce` now refuses an empty signer set (#3234 in that build; #3934 from
  1.1.0), as stock `spending_limit` does. Wasm `6d5e844e…`, deployed as
  `CASHG63R…VWLX`.
- Shown on testnet both ways. Through rule 5 (pre-fix policy only), an
  outside key with no signer role withdrew 0.5 XLM of collateral to itself
  (`07304451…`). Through rule 6 (fixed policy) the same call failed with
  #3234 (`e6985045…`).
- Rules 3 and 5, the two whose only policy was the earlier instance
  `CAHJ2VL7…` (wasm `45c946eb…`), were removed (`a6196a8a…`, `90e1554a…`).
  Rules 1 and 2 keep it next to `spending_limit`, which refuses the empty
  signer set (FACTS §7.12). OZ documents the hazard on `Policy::enforce`
  from `v0.9.0-rc.1` (#975, #998).

**Error codes moved (Policywright 1.1.0, 2026-12-21).** The errors are now
3930–3934, in the block OpenZeppelin reserves for third-party policies
(#928). The old 3230–3234 share numbers with stock `SocialRecoveryError` from
`v0.9.0-rc.1`. `NoSignerAuthenticated` is now #3934. Instances deployed
before 1.1.0 keep the old numbers: `CASHG63R…` returns 3230–3234, and
`CAHJ2VL7…` and `CDSVPSTS…`, which lack the signer check, return
3230–3233. On `CA5PHZEK…`, rules 1 and 2 use `CAHJ2VL7…` and rule 6 uses
`CASHG63R…`. The results above are quoted as they were recorded (FACTS
§7.15).

**Known, not yet changed** (from OpenZeppelin maintainer notes on their own
policies; [`oz-review/maintainer-notes.md`](oz-review/maintainer-notes.md)):

- A `FrequencyLimitEnforced` event is not proof that the guarded call ran.
  Nothing in `enforce` ties the context it is given to a call that runs:
  besides `smart_account.require_auth()` and a non-empty signer set, it needs
  only an installed entry for the `context_rule.id` passed in and a window
  that is not full. Any rule that admits a direct call to the policy
  contract (the owner's `Default` rule, for example) can therefore emit the
  event with a made-up context and use up one of the delegate's slots.
  Policywright emits rules only for contracts a recorded transaction called,
  and no recorded flow calls a policy contract, but the synthesizer does not
  refuse one. Indexers should not count these events as payments or calls.
- The event embeds the full authorization `Context`, call arguments
  included. OpenZeppelin replaced this with a bounded `EnforcedContext` in
  `v0.9.0-rc.1` (#852, #896) because large arguments can exceed the
  per-transaction event-size limit.
- Every `enforce` reads, filters and rewrites the whole history, up to
  `max_calls` timestamps (at most 1000). OpenZeppelin moved its own
  `spending_limit` to a fixed ring of time buckets (#974, #1006).

**In place.**

- 28 Rust tests against the real OZ `Policy` trait, including the empty
  signer set.
- 2 tests through the account's real `__check_auth`
  (`contracts/oz-smart-account/tests/policy_only_rule.rs`).
- The generator output equals the committed crate source
  (`test/rust-policy.test.ts`).
- Reproducible build: wasm `e09619c6…` (1.1.0), asserted in CI and equal to
  the deployed `CAY2EY4J…`, the default since 2026-12-21. The 1.0.0 build
  `6d5e844e…` equals the deployed `CASHG63R…`.
- The banner in every generated file.
- No Policywright-authored contract is deployed to mainnet (FACTS mainnet
  rules).

**Residual.** Not independently reviewed. The OpenZeppelin review package
(D3.2) asks for exactly this.

### TM-11 Authorization digest and library-version coupling — Low

**Threat.** The Delegated(G) signer computes the 0.7.x digest
`sha256(signature_payload ‖ XDR(context_rule_ids))`. OZ 0.8.0 changes the
preimage. Separately, OZ advisory GHSA-jpg9-m7w4-c7wc let a Delegated signer
authorize without a signature when it was the context contract or looped back
to the account.

**In place.**

- Pinned to `stellar-accounts = "=0.7.3"`, which fixes the advisory
  (FACTS §7.2).
- Policywright's signers are G-addresses, which are never the context
  contract or the account.
- A digest mismatch fails closed: the account rejects the signature.
- `test/prove.test.ts` locks the digest construction.

**Residual.** None known at 0.7.3.

### TM-12 Replay of an authorization — Low

**Threat.** A captured signed authorization is resubmitted, or re-pointed at
other rules.

**In place.**

- Soroban nonces are single-use.
- Each signature expires 1000 ledgers after the simulation's ledger
  (`sign-delegated.ts`).
- The digest includes the context rule ids, so a signature cannot be reused
  for different rule ids.

**Residual.** None beyond the host's guarantees.

### TM-13 Network confusion — Low

**Threat.** A command meant for testnet acts on mainnet, or the reverse.

**In place.**

- Every command that signs (`install`, `account:create --wasm-hash`,
  `account:fund`, `prove`) defaults to testnet and acts on mainnet only with
  an explicit `--network mainnet`; `STELLAR_NETWORK=mainnet` in `.env` is
  refused.
- Mainnet uses separate `POLICYWRIGHT_MAINNET_*` keys, which must differ from
  the testnet key, shows each transaction's summary and fee, and signs only
  after `mainnet` is typed on an interactive terminal.
- `account:create` without `--wasm-hash` (it uploads the repository's wasm)
  stays testnet only.
- `record` and `verify` read mainnet only with an explicit `--network
mainnet`.

**Residual.** A transaction looked up on the wrong network reports
`TX_NOT_FOUND` rather than "wrong network". This is a usability gap, not an
authority gap.

### TM-14 Supply chain — Medium (wallet page), Low (CLI)

**Threat.** A compromised dependency alters what gets signed.

**In place.**

- The core SDK is pinned exactly; `npm ci` runs from the lockfile.
- Rust crates are locked, and CI builds `--locked`.
- The wasm hash is asserted in CI.

**Residual.** The browser wallet page (`wallet/main.js`) imports
`@stellar/freighter-api@3.0.0` and `@stellar/stellar-sdk@13.1.0` from
`esm.sh` without subresource integrity. A compromised CDN response could
change the transaction shown for signing.

**Recommendation.** Vendor or SRI-pin these imports.

### TM-15 Deliberately submitted failing transactions (`prove --footprint-from`) — Low

**Threat.** `prove` can submit a call the account rejects, so the rejection
is recorded on-chain.

**In place.**

- Testnet by default; on mainnet only behind `--network mainnet` and the
  typed confirmation.
- The transaction fails inside `__check_auth` and changes no state except the
  fee.
- The command is never exposed through MCP.

**Residual.** Fee cost only. On mainnet the same option exists behind the
mainnet confirmation, so a deliberate failure there also costs only its fee.

### TM-16 Mainnet contracts deployed by a third party — Low

**Threat.** The D3.4 mainnet run uses an account wasm and a `spending_limit`
policy instance that the Stellar Smart Account Kit deployed, not OpenZeppelin
and not us. If either differed from OpenZeppelin source, or could be changed
after the rule is installed, the demo would not show what it claims.

**In place.**

- Both rebuilt byte for byte from OpenZeppelin release tags with the kit's
  documented toolchain: account `203e2970…` from v0.7.3, policy `9bc17db0…`
  from v0.8.0 (FACTS §7.13). The policy instance's on-chain executable hash
  was read and matches.
- A mainnet `account:create` accepts only allow-listed wasm hashes and uploads
  nothing.
- The policy contract has no upgrade entry point. The account's `upgrade`
  requires the account's own authorization, which only the owner's `Default`
  rule can give; a delegate rule scoped to the XLM contract cannot.
- `verify --network mainnet` reads the installed rule back and compares it
  with the artifact.

**Residual.** These builds are outside OpenZeppelin's v0.7.0 audit scope (the
kit's README). The policy instance is shared with other wallets. Its storage
is keyed per smart account and rule, as in every stock policy.

## 6. Out of scope

- The correctness of OpenZeppelin `stellar-accounts`, the Soroban host, RPC
  software and wallets.
- Compromise of the owner's machine or wallet.
- Economic attacks on the protocols a rule targets (Blend, Soroswap).

## 7. Open items, by severity

| Item                                                        | Severity | Tracked as                           |
| ----------------------------------------------------------- | -------- | ------------------------------------ |
| Lending-pool rule admits collateral withdrawal to any `to`  | Critical | TM-2: function-allow-list policy     |
| Protocol rules admit every function                         | High     | TM-2: function-allow-list policy     |
| Rewards and payments redirected through `to`                | High     | TM-3: argument policy for recipients |
| Swap route and minimum output not enforced on-chain         | Medium   | TM-3: argument policy                |
| No artifact integrity binding between review and install    | Medium   | TM-7: `--expect-sha256`              |
| No check that the delegate key is absent from broader rules | Medium   | TM-6: install-time refusal           |
| Wallet page CDN imports lack SRI                            | Medium   | TM-14                                |
| Generated policy not independently reviewed                 | Medium   | TM-10, D3.2 review package           |
| Policy event is not proof the call ran                      | Low      | TM-10                                |
| Policy event embeds the full call context                   | Low      | TM-10                                |
| Policy history rewritten in full on every call              | Low      | TM-10                                |
| Generated policy admitted unsigned calls (fixed 2026-12-07) | Critical | TM-10: fixed in `6d5e844e…`          |

Reporting a security issue: private vulnerability reporting is enabled on
NectarLabsio/policywright (2026-12-10). Report privately at
<https://github.com/NectarLabsio/policywright/security/advisories/new>.
