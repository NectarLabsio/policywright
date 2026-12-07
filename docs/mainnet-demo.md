# D3.4 mainnet demonstration — prepared, stopped at the path decision

Status (2026-12-07 UTC): **STOPPED.** `docs/FACTS.md` has no dated "D3.4 PATH
DECISION" entry, so nothing has run on mainnet. This page records what is
built, what blocks the run, and the choice that only the maintainer can make.

Built in response to the SCF 'OZ accounts policy builder' RFP (Q2 2026), funded
in round SCF #44 as the awarded submission 'Record-to-Policy MCP + Agent skill.'

## The criterion

> Mainnet demonstration. Generate → simulate → install a policy on a mainnet
> Soroban smart account via the integrated wallet. Completion: mainnet smart
> account with an installed generated policy (contract ID + transaction
> links).

Our proposed reading (7 Dec amendment to SCF, answer pending, FACTS §7.7 #1):
the mainnet policy is one that Policywright **composes** from OpenZeppelin's own
deployed contracts. No Policywright-authored contract is deployed to mainnet.
That excludes the generated `FrequencyLimitPolicy`,
`contracts/spending-limit-policy` and `contracts/oz-smart-account`.

## What blocks the run

| #   | Blocker                                                                                                                                                                                                                     | Source            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 1   | No "D3.4 PATH DECISION" in FACTS.md.                                                                                                                                                                                        | Tranche 3 rule 3a |
| 2   | **No OZ-deployed policy contract on mainnet.** OpenZeppelin publishes no deployed addresses and no release wasm. The Stellar Registry lists `unverified/sak-*` policies from an unidentified account.                       | FACTS §7.6        |
| 3   | **No OZ-published smart-account wasm on mainnet.** The only account wasm in the registry is `unverified/sak-account@0.1.0` (`1b5f4534…785a`), from the same unidentified account, with no verified build.                   | FACTS §7.6        |
| 4   | SCF has not answered the amendment.                                                                                                                                                                                         | FACTS §7.7 #1     |
| 5   | Mainnet cost not yet measured. Testnet fees are a lower bound: mainnet's minimum persistent TTL is about 17 times testnet's, so every new persistent entry (account instance, context rule, policy install) pays more rent. | FACTS §7.8        |

## What is built (testnet-verified, mainnet-gated)

`install` and `prepare-install` take `--network mainnet`:

- **Explicit network only.** Mainnet runs only with the flag.
  `STELLAR_NETWORK=mainnet` in `.env` is refused.
- **Separate key.** `POLICYWRIGHT_MAINNET_SECRET_KEY` /
  `POLICYWRIGHT_MAINNET_PUBLIC_KEY`. They must differ from the testnet key and
  match each other. The secret goes to stellar-cli through `STELLAR_ACCOUNT`,
  never argv, and is never printed.
- **Cost, then confirmation.** For each rule the CLI prints the fee of the
  enforcing simulation in XLM and stroops. It signs only after the operator
  types `mainnet` on an interactive terminal. A non-interactive run never
  submits.
- **Composed policies only.** A mainnet plan refuses `--frequency-policy` and
  gets no default. Rules that need the generated policy stay blocked. The
  spending-limit address must be passed explicitly with
  `--spending-limit-policy`.
- **Verified endpoints.** stellar-cli gets `--rpc-url
https://mainnet.sorobanrpc.com` and the passphrase `Public Global Stellar
Network ; September 2015` (checked with `getNetwork` on three listed RPCs and
  Horizon, FACTS §7.4). A check from the repository root showed the explicit
  flags win over `.env`'s `STELLAR_NETWORK=testnet` (mainnet ledger
  65,877,953).
- **Compose-only synthesis.** `synth` / `simulate --compose-only` (MCP
  `composeOnly: true`) emit stock OpenZeppelin policies only. A rule with no
  stock policy is signer-only, and the warnings say so.
- **Still testnet only:** `account:create`, which deploys the repository's
  account wasm, and `prove`.
- **Read-only on any network:** `record` and `verify` take
  `--network mainnet`.

Tests: `test/install-network.test.ts` (13 tests) and
`test/compose-only.test.ts` (5 tests). These cover the identity
rules, the network arguments, the fee formatting, and the refusals that fire
before simulation: no confirmation step, a plan/identity network mismatch, and
frequency rules blocked on mainnet.

## The planned flow, once a path is chosen

USDC is Circle's only: `USDC-GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`,
SAC `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75` (FACTS §7.5).

1. Record the path decision in FACTS.md, dated, with the option chosen.
2. Fund the mainnet key with a minimal XLM balance. Print the amount before
   sending it.
3. Smart account: per the chosen option (see below). There is no
   OZ-published account wasm to deploy.
4. From the account, make one small USDC payment to a second address. Record
   it:
   `npm run record -- <tx> --network mainnet --account <C…> > recorded.json`.
5. Synthesize in compose-only mode, then dry-run, and show the
   permit/deny/flag table. Save the `context-rule.json` section of the synth
   output as `context-rule.json`:
   `npm run cli -- synth --input recorded.json --compose-only`.
   `npm run cli -- simulate --input recorded.json --compose-only`.
   For a USDC payment this gives one rule on the USDC SAC carrying only the
   stock `spending_limit`. Without `--compose-only` every rule also carries the
   generated FrequencyLimitPolicy, and the mainnet install blocks it.
6. Install the composed rule for a delegate key:
   `npm run cli -- install --network mainnet --smart-account <C…> --context-rule context-rule.json --spending-limit-policy <C…> --signer <G…>`.
   The CLI prints the fee and waits for `mainnet`.
7. Check the installed rule against the artifact:
   `npm run cli -- verify --network mainnet --smart-account <C…> --context-rule context-rule.json --spending-limit-policy <C…>`.
8. Evidence: the account contract ID, the install transaction, and the verify
   output, with stellar.expert links (`/explorer/public/`).

Signing: the local-signer fallback above, the same path used for every
testnet install. A Freighter signing surface for smart accounts is not built
(FACTS §5.3).

## The choice (not made here)

Blocker 2 applies, so the Tranche 3 plan presents three options and picks
none:

| Option                                                         | What it gives                                                      | Consequence                                                                                                                                                                                                         |
| -------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (i) Deploy our thin `spending-limit-policy` wrapper to mainnet | An installed policy on mainnet this week                           | Contradicts rule 3b and the 7 Dec statement to SCF that no Policywright contract is deployed. SCF must be told first. The account wasm (blocker 3) still needs a separate decision.                                 |
| (ii) Ask OpenZeppelin or the registry for a deployment         | A policy deployed by OZ itself: the reading the amendment proposes | Depends on another party's timeline. A useful fact for this request: OZ could confirm or reject the `unverified/sak-*` hashes as builds of its code. A reproducible build from OZ source would show the same thing. |
| (iii) A smart account with a signer-only rule (no policy)      | A mainnet account and an installed context rule                    | Does **not** meet "installed generated policy". It would be reported as partial.                                                                                                                                    |

Whatever the option, the maintainer must also confirm the smart-account
source (blocker 3) and the SCF reading (blocker 4) before the run.

[BLOCKER: the maintainer picks an option and records a dated "D3.4 PATH
DECISION" in docs/FACTS.md. Until then this phase stays stopped.]
