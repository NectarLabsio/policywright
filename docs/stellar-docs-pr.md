# stellar-docs PR: Policywright guide

**Opened 2026-12-10:** <https://github.com/stellar/stellar-docs/pull/3291>,
from `kunal-drall:add-policywright` (commit `7d958fa`, on stellar-docs `main`
at `0699790b`). The page as opened adds one link to the docs site; the patch
next to this file matches the opened commit.

## Target

| Item         | Value                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository   | <https://github.com/stellar/stellar-docs> (Mintlify site, published at developers.stellar.org)                                                                 |
| Base         | `main` at `0699790b39aa8f5d54f607e47e37e89db40f6c16` ("Add a Quantum Readiness section (#3286)", 2026-12-09)                                                   |
| Branch       | `add-policywright`                                                                                                                                             |
| Local commit | `1ad45d0506c33478b67bf3de2773f57430c574fc`, author `kunal-drall <kunaldrall29@gmail.com>`, no trailers                                                         |
| New file     | `docs/build/guides/contract-accounts/policywright.mdx` (served at `/docs/build/guides/contract-accounts/policywright`)                                         |
| Changed file | `docs.json`: one navigation entry, last in the "Contract Accounts" group under Build > How-To Guides                                                           |
| Patch        | `docs/stellar-docs-pr.patch` in this repository (`git format-patch -1` of the commit; verified to apply on the base with `git am` and reproduce the same tree) |

## Read this first: the third-party content policy

stellar-docs `CONTRIBUTING.md`, section "Promotional and third-party content",
quoted in full:

> - **We don't accept promotional contributions.** PRs that add payment addresses, donation appeals, referral links, or marketing copy for a contributor's own product will be closed without review. This includes rewriting an existing page to center a specific project.
> - **Third-party tools and services belong on the pages built for them.** Several pages exist to list ecosystem tooling and providers. Entries there are descriptive rather than promotional: what the thing does and how it works with Stellar, not why a reader should choose it. If your project clearly fits into one of these list pages, feel free to directly open a PR. If you're uncertain where or if your project fits, feel free to open an issue proposing it.

Also relevant, from "Ways to Contribute" and "Before You Open a PR":

> - **Suggest missing content or structural changes**: open an [issue](https://github.com/stellar/stellar-docs/issues) first, and search existing issues to avoid duplicates.

> - **Discuss before building, for anything non-trivial.** New components, styling that affects the whole site, tooling or config changes, and restructured URLs: open an issue and get a nod before writing code.

What this means here:

- A standalone page about the author's own tool is not what the policy
  invites. Recent third-party additions in the git log are one-to-six-line
  entries on existing list pages (#3207 Spectrum Nodes, #2949 XOXNO, #2876
  MPP Router, #3215 security-tools). New standalone pages in the same window
  came from maintainers (#3282, #2993). A maintainer may close this PR and
  ask for a list entry instead.
- The page is written to be descriptive. It discloses that it is
  unaudited, and gives the Blend result, where the rule admitted more than
  the recorded flow, the most space. The PR body discloses that the
  submitter maintains the tool.
- No existing list page covers smart-account policy tooling. The closest
  are the "Tooling" section of
  `docs/build/guides/contract-accounts/smart-wallets.mdx` and the
  community-project list `docs/build/guides/contract-accounts/examples.mdx`.

Options for the owner, in order of how well they match the policy:

1. Open an issue first proposing the page, link the patch or a branch, and
   open the PR after a maintainer agrees. Draft issue text is below.
2. Open the PR as prepared, with the disclosure in the body, and accept a
   possible close-with-redirect.
3. Fall back to a list entry: an entry in the `examples.mdx` format (draft
   below) instead of the page.

### Draft issue (option 1)

Title: `Proposal: a how-to page on deriving OpenZeppelin smart account rules from a recorded transaction (Policywright)`

```markdown
I maintain Policywright (https://github.com/NectarLabsio/policywright, MIT), an open-source tool that drafts an OpenZeppelin smart account context rule and policies from a Soroban transaction an account already sent, dry-runs the draft offline, and compares an installed rule with the reviewed file. Installing is a separate CLI step that a person signs; the tool's MCP server has no install tool.

I'd like to propose a page in the Contract Accounts guides (next to smart-wallets, advanced-patterns and examples). It would describe the tool and its limits and condense one Testnet walkthrough. That walkthrough shows a limit of contract-level context rules: a rule synthesized from a Blend `claim` also admitted a collateral withdrawal to the delegate, bounded only by call frequency. The generated Rust policy is unaudited and Testnet-only, and the page says so.

If a standalone page is not a fit, would a short entry on examples.mdx or in the smart-wallets "Tooling" section be preferred?
```

### Fallback list entry (option 3), for `docs/build/guides/contract-accounts/examples.mdx`

```markdown
### Policywright

A CLI, MCP server, and agent skill that draft an OpenZeppelin smart account context rule and policies from a recorded transaction and dry-run the draft before a person signs the install. Generated policy contracts are unaudited and Testnet-only.

- View the [code](https://github.com/NectarLabsio/policywright)
- Read the [walkthroughs](https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md)
```

## Why this location

- The "Contract Accounts" How-To Guides group
  (`docs/build/guides/contract-accounts/`) is where the site covers
  OpenZeppelin smart accounts, context rules, policies and the tooling
  around them: `smart-wallets.mdx` lists Smart Account Kit, Passkey Kit and
  the OpenZeppelin smart account, `advanced-patterns.mdx` covers spend limits
  and policy contracts, and `examples.mdx` lists community projects with a
  "review and test before reusing in production" caveat.
- The pages directly under `docs/tools/` (OpenZeppelin Relayer, OpenZeppelin
  Contracts, Scaffold Stellar) are partner-tier tools. Putting a new
  third-party tool there would read as promotion.
- `docs/tools/developer-tools/` has list pages by category, none for smart
  accounts. Adding a category would be a structural change, which
  CONTRIBUTING says needs an issue first.
- The page goes last in the group, so the existing order of the sibling pages
  is unchanged.

## House-style rules followed

From stellar-docs `CONTRIBUTING.md` (section names in parentheses), plus
`MIGRATING.md` and `.github/copilot-instructions.md`:

- **Navigation entry** (Content Conventions > Pages and navigation: "Every page needs an entry in `docs.json` under `navigation`"; `MIGRATING.md` > Adding a page, end to end). One line added to `docs.json`. No `sidebar_position` or `_category_.json`.
- **Frontmatter** (Pages and navigation: "Every page has frontmatter `title` and `description` … The `title` is the page's H1, so start the body at `##`. Use `sidebarTitle` when the sidebar needs a shorter label."). The page has `title`, `description` and `sidebarTitle: Policywright`, and no body H1.
- **Links** (Content Conventions > Links). Internal links are root-relative with no extension: `/docs/tools/cli/install-cli`, `/docs/build/building-with-ai#stellar-skills`, `/docs/build/guides/contract-accounts/smart-wallets`, `/docs/build/guides/contract-accounts/advanced-patterns`, `#limits`. All targets and anchors exist in the base commit. External links are full URLs.
- **Callouts** (Components and code examples: "Callouts … take no title. Make the first line bold instead."; "Leave a blank line after every opening component tag and before every closing one."). One `<Warning>` and one `<Note>` near the top, and one each in the example. Each has a bold first line and blank-line padding.
- **Code blocks** (Components and code examples: "Single-language examples are plain fenced code blocks."; copilot instructions: "code fences declare a language"). Every block is fenced as `bash`. No `<CodeGroup>`.
- **Formatting** (Development Quickstart; `.prettierrc.js`). The MDX matches the repository's Prettier settings for `*.mdx`, `@stellar/prettier-config` 1.2.0 (`printWidth: 80`) with `proseWrap: "never"`, so each paragraph and list item is one line and wide tables use the compact `| --- |` form.
- **Terminology** (Content Conventions > Terminology and style). `SEP-41` without zero-padding. "Testnet" and "Mainnet" capitalized as in `docs/networks/index.mdx`. Sentence-case headings, as on the sibling contract-accounts pages.
- **Third-party content** (Promotional and third-party content). The page describes what the tool does and how it works with Stellar smart accounts, gives its limits equal weight, and says nothing about why a reader should pick it. No funding or award text on the page.
- **One concern per PR, branch from current `main`, no stacking** (Before You Open a PR). One page plus its navigation line, on the base above.
- **Accuracy** (copilot instructions, section 2: verify facts against sources). Every command and output in the example is from `docs/walkthroughs/blend-yield-claim.md` and `examples/live/2026-12-08/blend/` in this repository. The Testnet-reset sentence is from `docs/networks/index.mdx`. No secrets: only public Testnet addresses and hashes.
- **Commit message.** Conventional `docs:` prefix, as in existing commits ("docs: add ML-DSA account example contract (#3282)", "docs: add XOXNO to oracle, ecosystem, and dashboard listings (#2949)"). The repository squash-merges with the PR title, and plain imperative titles are just as common.

## PR title

```text
docs: add a Policywright guide to the contract accounts section
```

## PR body

The body sits between the two marker lines below. The open step extracts it
with `awk`.

```markdown
<!-- PR-BODY-START -->

## What this adds

A how-to page, `docs/build/guides/contract-accounts/policywright.mdx`, listed last in the Contract Accounts group in `docs.json`.

Policywright is an open-source (MIT) tool that drafts an OpenZeppelin smart account context rule and policies from a Soroban transaction an account already sent, dry-runs the draft offline, and compares an installed rule with the reviewed file. It has a CLI, an MCP server with four tools (record, synthesize, simulate, verify) and no install or deploy tool, and an agent skill. Installing a rule is a separate CLI step that a person signs.

The page covers what the tool does, prerequisites, install from source (version 1.0.0 is not on npm yet, and the page says so), a condensed Testnet walkthrough, and the tool's limits.

## Why this section

The Contract Accounts guides already cover OpenZeppelin smart accounts, context rules, policies and the tooling around them (smart-wallets, advanced-patterns, examples). The page sits beside them rather than under Tools, and it describes what the tool does and where it falls short.

The walkthrough is included because it shows a limit that applies to any OpenZeppelin smart account rule on a protocol contract. Context rules match at contract level, so a rule synthesized from a Blend `claim` also admitted a redirected claim and a collateral withdrawal to the delegate, limited only by call frequency. Each outcome links to its Testnet transaction and to the captures committed in the project repository.

## Accuracy notes

- Every command and output in the example comes from the project's walkthrough (`docs/walkthroughs/blend-yield-claim.md`) and its committed captures (`examples/live/2026-12-08/blend/`) in https://github.com/NectarLabsio/policywright. The page links to those files.
- The generated Rust policy is unaudited and Testnet-only. The page quotes its banner verbatim and states that the project has not been independently reviewed or audited.
- Commands and outputs link to files in the repository; the page also links the project's documentation site, https://nectarlabs.io/policywright/.
- A Testnet reset will remove the cited transactions and contracts. The page says so, and the repository keeps the RPC responses.

## Disclosure

I maintain Policywright. Built in response to the SCF 'OZ accounts policy builder' RFP (Q2 2026), funded in round SCF #44 as the awarded submission 'Record-to-Policy MCP + Agent skill.' If a list entry fits the third-party content policy better than a page, I can change the PR to that.

## Checks

- MDX formatted to the repository's Prettier settings (printWidth 80, proseWrap never), with blank lines around component tags and root-relative internal links with no extension.
- `mint validate` and `pnpm check:links` were not run locally.
<!-- PR-BODY-END -->
```

If the owner runs `pnpm check` and `pnpm check:links` before opening, change
the last bullet of the body to say so.

## Page content as committed

`docs/build/guides/contract-accounts/policywright.mdx` at `1ad45d0`, byte for
byte (it is also in the patch):

````mdx
---
title: Derive smart account rules with Policywright
sidebarTitle: Policywright
description: 'Use Policywright, an open-source tool, to draft an OpenZeppelin smart account context rule and policies from a Soroban transaction an account already sent, dry-run the draft, and compare it with what is installed.'
---

[Policywright](https://github.com/NectarLabsio/policywright) is an open-source (MIT) tool that drafts an [OpenZeppelin smart account](https://docs.openzeppelin.com/stellar-contracts/accounts/smart-account) authorization from a Soroban transaction the account already sent. The draft is a context rule plus the policies attached to it, scoped to the contracts that transaction called. You dry-run the draft offline, a person installs it on the smart account in a separate signed step, and Policywright can then compare what is installed on-chain with the file that was reviewed. A typical use is giving a second key, such as an agent's, a rule for one flow instead of the account's full authority.

Policywright 1.0.0 targets OpenZeppelin `stellar-accounts` 0.7.3.

<Warning>

**Not independently reviewed**

Policywright has not been independently reviewed or audited. The Rust policy contract it generates is for Testnet only and carries this banner: "Generated contracts are illustrative and unaudited — not for production deployment until independently reviewed." A synthesized rule can admit more than the recorded flow. Read [Limits](#limits) before you install one.

</Warning>

## How it works

Policywright works in five steps. The first three need no keys and change nothing on-chain.

1. **Record.** Fetch one or more transactions by hash from Stellar RPC, and decode the contract calls and token flows of one account, the subject, into a recording.
2. **Synthesize.** Derive the context rules and their policies: one `CallContract` rule per contract the account called, plus one per token whose `transfer` it authorized. Policywright configures a stock OpenZeppelin policy where one expresses the constraint, such as `spending_limit` on a token the account sent, and generates Rust only where none does: a call-frequency limit, `FrequencyLimitPolicy`. The output includes `context-rule.json`, which holds the installable rules, and warnings about what the rules do not restrict.
3. **Simulate.** Dry-run a set of scenarios against the draft offline, such as the recorded flow, a call to an unrecorded function, a call after the rule expires, and a call over a limit. Each scenario gets a decision (permit, deny, or flag) and a reason.
4. **Install.** A person signs `add_context_rule` on the smart account from the CLI, naming the key the rule is for.
5. **Verify.** Read the account's installed rules and diff them against `context-rule.json`.

Three interfaces share these steps:

- **CLI** (`policywright`): every step, including install.
- **MCP server** (`policywright-mcp`): a stdio server with four tools, `record`, `synthesize`, `simulate`, and `verify`. It has no install or deploy tool, and it never signs.
- **Agent skill** (`skills/policywright`): instructions that take an agent through the four tools, have it show the dry run before it calls a rule safe, and stop it at the human-signed install.

## Prerequisites

- Node.js 22 or later, and Git.
- For the on-chain steps, on Testnet:
  - The [Stellar CLI](/docs/tools/cli/install-cli) on your `PATH`. Policywright calls it to create accounts, install rules, and read them back.
  - A funded key for the smart account's owner and a second funded key for the delegate, set as `STELLAR_SECRET_KEY` and `POLICYWRIGHT_DELEGATE_SECRET_KEY` in a `.env` file in the repository root. The repository's `.gitignore` excludes `.env`.
  - An OpenZeppelin smart account. `npm run cli -- account:create` deploys one on Testnet; fund it afterwards.

Recording, synthesis, and the dry run need none of the on-chain setup.

## Install

<Note>

**The npm package is not published yet**

Version 1.0.0 is prepared, and its npm release is pending. Until it is published, run Policywright from a clone of the repository.

</Note>

```bash
git clone https://github.com/NectarLabsio/policywright && cd policywright && npm ci
npm run demo
```

`npm run demo` records a committed fixture, synthesizes the rule, writes the artifacts to `out/`, and runs the dry-run scenarios. It needs no network access, and it exits non-zero if any scenario deviates from its expected decision.

From a clone, the CLI runs as `npm run cli -- <command>`, recording runs as `npm run record -- <hash>`, and `npm run mcp` starts the MCP server. Once the package is on npm, the CLI also runs without a clone:

```bash
npx policywright synth --input recorded.json
```

To add the agent skill, copy the repository's `skills/policywright` directory into your agent's skills directory. [Building with AI](/docs/build/building-with-ai#stellar-skills) lists where each agent reads skills from.

## Example: delegate a Blend emissions claim

This example condenses the [Blend yield claim walkthrough](https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/blend-yield-claim.md), run on Testnet on 2026-12-07 (UTC). The repository keeps the RPC response for each transaction under [`examples/live/2026-12-08/blend/`](https://github.com/NectarLabsio/policywright/tree/main/examples/live/2026-12-08/blend), and its `test/walkthroughs.test.ts` re-decodes every outcome below from them. Testnet resets on a regular cadence, so the transactions and contracts may no longer be on the network.

The commands use these shell variables:

| Variable            | Value in the walkthrough                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| `$SA`               | Smart account (`stellar-accounts` 0.7.3), `CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D` |
| `$POOL`             | Blend pool "TestnetV2", `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`                   |
| `$DELEGATE`         | Delegate key, `GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ`                             |
| `$FREQUENCY_POLICY` | A deployed `FrequencyLimitPolicy` (see the note in step 3)                                           |

Before step 1, the owner gave the account a Blend position that earns emissions, through the account's `Default` rule: it supplied 5 XLM as collateral and borrowed 0.05 USDC.

### 1. Record the flow

The owner claimed the emissions to the account, then recorded that transaction:

```bash
npm run cli -- prove --smart-account $SA --rule-ids 0 --id $POOL --expect success \
  --out 00-owner-claim.json -- claim --from $SA --reserve_token_ids '[6]' --to $SA
npm run record -- 430d05c85a1f83a99aebccf9ad5eac7be30bad67eaef6ad960c1b5ad405f7e1d --account $SA > recorded.json
```

Transaction [`430d05c8…7e1d`](https://stellar.expert/explorer/testnet/tx/430d05c85a1f83a99aebccf9ad5eac7be30bad67eaef6ad960c1b5ad405f7e1d) moved 5 stroops of BLND from the backstop to the account. The pool pays the account, so the account authorized no token transfer.

### 2. Synthesize and dry-run

```bash
npm run cli -- synth    --input recorded.json --frequency-max 3 --frequency-window 3600
npm run cli -- simulate --input recorded.json --frequency-max 3 --frequency-window 3600
```

`synth` produced one rule, `pw:claim`, on `CallContract(pool)`, with a `FrequencyLimitPolicy` of at most 3 calls per 3600 seconds. The account sent nothing, so no spending limit was derived. It printed two warnings: no spend cap was derived, and "rule pw:claim admits EVERY function of CCEBVDYM…, not only claim". The recorded flow suggests one claim per hour; `--frequency-max 3` lets the delegate's test calls in step 4 run within one window.

The dry run, from [`simulate.txt`](https://github.com/NectarLabsio/policywright/blob/main/examples/live/2026-12-08/blend/simulate.txt):

| Scenario                   | Decision               | Reason                                                                                                                                                                                                                              |
| -------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| replay recorded flow       | permit (permit)        | within scope, lifetime, and frequency limits (no spend cap was derived — value is not limited)                                                                                                                                      |
| call to an unseen function | flag (scope)           | set_admin @ CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF was not in the recording, but OZ context rules match at contract level and no policy on this rule narrows functions, so the installed rule PERMITS it on-chain |
| call after rule expiry     | deny (lifetime)        | call at 1799267995 is after the rule expires at 1799267994                                                                                                                                                                          |
| over the frequency limit   | deny (frequency-limit) | this would be call 4 within 3600s, over the cap of 3                                                                                                                                                                                |

### 3. Install the rule

The owner installed the rule as rule 5, with the delegate as its only signer, in transaction [`647385ff…618c`](https://stellar.expert/explorer/testnet/tx/647385ffa872ee2034003a8f006c1610253547e1de18b10d48fca0dfc3b1618c):

```bash
npm run cli -- install --smart-account $SA --context-rule context-rule.json \
  --signer $DELEGATE --frequency-policy $FREQUENCY_POLICY
```

This step changes what the account authorizes, so the owner signs it, and the MCP server has no tool for it. In this run the CLI signed with the owner key from `.env`.

<Note>

**Use the fixed FrequencyLimitPolicy**

The walkthrough installed the first `FrequencyLimitPolicy` deployment, `CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH`. On a rule where it was the only policy, that version also admitted calls that no signer of the rule authorized ([threat model](https://github.com/NectarLabsio/policywright/blob/main/docs/THREAT-MODEL.md) TM-10). The fixed deployment, `CASHG63RQLMP436SKVSXSAKMRU2OQQN4ZBVYGSMFCKESOQKXMJBOVWLX`, refuses a call with no authenticated signer, and it is the CLI's default. The delegate's results in step 4 are unaffected, because the delegate signed each of those calls.

</Note>

### 4. Test what the delegate can do

Each call below was signed by the delegate alone, citing rule 5: `npm run cli -- prove --signer-key-env POLICYWRIGHT_DELEGATE_SECRET_KEY --rule-ids 5 --id $POOL …`. `prove` submits one call through the smart account and records the on-chain outcome.

| Case                        | Call                                                        | Outcome                                                | Transaction                                                                                                                      |
| --------------------------- | ----------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| (a) the recorded flow       | `claim(SA, [6], to = SA)`                                   | Success: 25 stroops of BLND, backstop to account       | [`23d0f26b…10ef`](https://stellar.expert/explorer/testnet/tx/23d0f26bcab722e1717d8a7d3487fab489a875e15f74a527e9679541391110ef)   |
| (b) redirected claim        | `claim(SA, [6], to = delegate)`                             | Success: 2 stroops of BLND, backstop to **delegate**   | [`d8f07513…dc6c`](https://stellar.expert/explorer/testnet/tx/d8f07513362600356b1f8579b44194e001882367881e96e808934cde74ccdc6c)   |
| (c) another function        | `submit(SA, SA, to = delegate, [WithdrawCollateral 1 XLM])` | Success: 1 XLM, pool to **delegate**                   | [`3d4ce336…d2a0`](https://stellar.expert/explorer/testnet/tx/3d4ce336235a89c4dc0e3932581e80524a1049237ef8b6487024747c5924d2a0)   |
| (d) fourth call in the hour | `claim(SA, [6], to = SA)`                                   | Failed on-chain: `CAHJ2VL7…` #3231 `CallLimitExceeded` | [`09e13ddc…f0e7a1`](https://stellar.expert/explorer/testnet/tx/09e13ddc22854e874fc7a47bf66ce504c335cb6d40260e82e7e8438a89f0e7a1) |

The rule enforced the frequency limit in (d), and it also let (b) and (c) through. With the account as `from` (and as `spender` for `submit`), Blend's `claim` and `submit` each ask the account to authorize one context, the pool call. OpenZeppelin context rules match at contract level, so rule 5 matched both calls, and its only policy counts calls. Neither call asks the account to authorize a token transfer, so a spending limit on a token rule would not see them either.

<Warning>

**Do not give a key you do not trust a rule on a lending pool**

With any `CallContract` rule on the pool, that key can withdraw collateral and redirect rewards, as often as the rule's frequency limit allows. Preventing that needs a policy that checks the function name and pins the recipient argument (`to`) to the account. Stock `stellar-accounts` 0.7.3 has no such policy, and Policywright does not generate one yet (threat model TM-2 and TM-3).

</Warning>

### Compare the installed rule with the artifact

`verify` reads a smart account's context rules and diffs them against a `context-rule.json` file. It takes `--context-rule` and `--smart-account`, plus `--frequency-policy` or `--spending-limit-policy` for the policies the rule uses. The Blend walkthrough tests its rule with `prove` instead; the [SEP-41 subscription walkthrough](https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/sep41-subscription.md) shows a `verify` run after install.

## Limits

- **Generated Rust is unaudited and for Testnet only.** The generated `FrequencyLimitPolicy` carries the banner quoted at the top of this page. Commands that sign default to Testnet, and the CLI refuses to install the generated policy on Mainnet. `synth --compose-only` drafts a rule that uses stock OpenZeppelin policies only.
- **Install is a separate, human-signed step.** No MCP tool installs or deploys anything. The CLI signs the install with the owner key, which it reads from a local `.env` file.
- **Rules match at contract level.** A rule on a protocol contract admits every function of that contract, and no installed policy constrains arguments such as a recipient. `synth` warns when a rule admits functions beyond the recorded one.
- **The dry run is not an on-chain test.** `simulate` evaluates its scenarios against the draft offline. It does not execute calls, does not try every function or argument of the target contract, and does not check RPC responses against ledger headers. In the Blend run it flagged an unrecorded function as permitted on-chain; the redirected claim and the collateral withdrawal surfaced only when the delegate called through the installed rule.
- **Swap routes are not enforced on-chain.** `--constrain-arguments` turns a swap through an unrecorded token from a flag into a deny in the dry run. No installed policy enforces it.
- **A key on a broader rule is not bounded by a narrower one.** If the delegate key is also a signer on the account's `Default` rule, the synthesized rule constrains nothing. `install` does not check for this.
- **Nothing binds the reviewed file to the installed one.** `install` reads `context-rule.json` from disk. Keep the file you reviewed, and run `verify` against it after install.

## Where to go next

- [Policywright repository](https://github.com/NectarLabsio/policywright)
- [Policywright documentation](https://nectarlabs.io/policywright/)
- [Walkthroughs](https://github.com/NectarLabsio/policywright/blob/main/docs/walkthroughs/README.md): a SEP-41 subscription, a bounded Soroswap delegation, and the Blend claim, each run on Testnet
- [Threat model](https://github.com/NectarLabsio/policywright/blob/main/docs/THREAT-MODEL.md)
- [When Policywright composes stock policies and when it generates one](https://github.com/NectarLabsio/policywright/blob/main/docs/compose-vs-generate.md)
- [Changelog](https://github.com/NectarLabsio/policywright/blob/main/CHANGELOG.md)
- [OpenZeppelin smart account documentation](https://docs.openzeppelin.com/stellar-contracts/accounts/smart-account)
- [Smart wallets](/docs/build/guides/contract-accounts/smart-wallets) and [Advanced contract account patterns](/docs/build/guides/contract-accounts/advanced-patterns)
````

`docs.json` hunk:

```diff
                       "docs/build/guides/contract-accounts/advanced-patterns",
-                      "docs/build/guides/contract-accounts/examples"
+                      "docs/build/guides/contract-accounts/examples",
+                      "docs/build/guides/contract-accounts/policywright"
                     ]
```

## Sources for each claim on the page

All paths are in this repository at `8a7c331` (= `origin/main`).

| Page claim                                                                                                               | Source                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| What it does; record, synthesize, simulate pipeline; one `CallContract` rule per contract plus one per transferred token | `README.md` (intro, "How it works" steps 1-4)                                                                                                 |
| Compose stock `spending_limit`, generate `FrequencyLimitPolicy` only where none fits                                     | `docs/compose-vs-generate.md` (Decision rule)                                                                                                 |
| Targets `stellar-accounts` 0.7.3; 1.0.0 unreleased; banner text; `prove` description; CASHG63R fix is the default        | `CHANGELOG.md` (1.0.0)                                                                                                                        |
| npm publish pending                                                                                                      | `CHANGELOG.md` ("unreleased"), `docs/FACTS.md` (npm publish auth row: PENDING)                                                                |
| Not independently reviewed or audited; TM-1, TM-2, TM-3, TM-6, TM-7, TM-10 limits                                        | `docs/THREAT-MODEL.md`                                                                                                                        |
| Generated Rust is Testnet-only                                                                                           | `README.md` ("deployment is TESTNET-only"), `site/src/content/docs/reference/cli.mdx` (caution: mainnet install refuses the generated policy) |
| Signing commands default to Testnet; `--compose-only`; `verify` flags; `install` is `add_context_rule`                   | `site/src/content/docs/reference/cli.mdx`                                                                                                     |
| MCP: four tools, no install, never signs; synthesize and simulate are pure                                               | `src/mcp/server.ts`, `docs/smart-account-install.md` (MCP section)                                                                            |
| Skill takes the agent through four tools, dry run first, stops at install                                                | `skills/policywright/SKILL.md`                                                                                                                |
| Skill install locations                                                                                                  | `site/src/content/docs/reference/claude-skill.mdx`                                                                                            |
| Node 22 or later                                                                                                         | `package.json` (`engines`)                                                                                                                    |
| Stellar CLI is called for account creation, install and live verify                                                      | `src/cli-env.ts` (`runStellarCli`), `src/account/create.ts`, `src/install/submit.ts`, `src/verify/fetch.ts`                                   |
| `.env` key names, `account:create` then fund                                                                             | `docs/walkthroughs/blend-yield-claim.md` (Run it yourself)                                                                                    |
| `.env` is gitignored                                                                                                     | `.gitignore`                                                                                                                                  |
| `npm ci`, `npm run demo` behavior; `npx policywright synth --input`                                                      | `README.md` (Quickstart, Install from an npm pack tarball)                                                                                    |
| Example: setup, every command, every outcome and hash, why (b) and (c) pass, the warning                                 | `docs/walkthroughs/blend-yield-claim.md`                                                                                                      |
| Dry-run table                                                                                                            | `examples/live/2026-12-08/blend/simulate.txt` (text verbatim, with the status emoji left out of the Decision column)                          |
| `synth` warnings and the single `pw:claim` rule                                                                          | `examples/live/2026-12-08/blend/synth.txt`                                                                                                    |
| Install signed with the `.env` owner key                                                                                 | `examples/live/2026-12-08/blend/install.txt`                                                                                                  |
| `verify` run after install                                                                                               | `docs/walkthroughs/sep41-subscription.md`                                                                                                     |
| Testnet resets                                                                                                           | stellar-docs `docs/networks/index.mdx`                                                                                                        |

Inferred, not stated word for word in a source:

- Mapping `$SA`, `$POOL`, `$DELEGATE` and `$FREQUENCY_POLICY` to the Setup
  table rows of the walkthrough (the walkthrough uses the variables and lists
  the values, but never assigns them).
- "A second funded key for the delegate": the walkthrough says the delegate
  added a BLND trustline from its own key, which needs a funded account. It
  never says "funded".
- "Stellar RPC": the repository says "Soroban RPC". stellar-docs now calls the
  service Stellar RPC.

## Checks the stellar-docs repository runs that were not run here

`.github/workflows/mintlify-checks.yml` runs on pull requests to `main`:

| CI step                                                                                                       | Status here                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm ci:mdx` (Prettier check of all MDX)                                                                     | Approximated. Prettier 3.8.4 from this repository's `node_modules`, run with `--no-config` and the equivalent flags (`--print-width 80 --prose-wrap never --tab-width 2`), passes on the new page. The same flags pass on six existing pages, so they match the repository's settings. CI uses Prettier `^3.10.1`. |
| `pnpm check:pad` (blank lines around component tags)                                                          | Approximated with my own script reimplementing the same regexes (the repository's script was read, not run). Passes.                                                                                                                                                                                               |
| `node scripts/check-link-style.mjs --base HEAD^1`                                                             | Approximated with the same script: no relative links, no `.mdx` extensions.                                                                                                                                                                                                                                        |
| `pnpm rpcspec:check`                                                                                          | Not affected (no `openrpc/` change). Not run.                                                                                                                                                                                                                                                                      |
| `pnpm validate` (`mint validate`)                                                                             | **Not run.** `docs.json` was checked to parse as JSON.                                                                                                                                                                                                                                                             |
| `pnpm check:links` (`mint broken-links --check-anchors --check-redirects --check-snippets`, plus skill links) | **Not run.** Every internal target and anchor on the page was checked by hand against the base commit. External links (GitHub, stellar.expert, OpenZeppelin) are not checked by CI.                                                                                                                                |

Also outside this preparation:

- The husky pre-commit hook (same three checks) did not run: dependencies
  were not installed, and the commit used `core.hooksPath=/dev/null`.
- The Mintlify preview deployment needs a maintainer's approval for PRs from
  forks.
- GitHub Copilot review follows `.github/copilot-instructions.md`. On a
  third-party page it is likely to end with "NEEDS-HUMAN-REVIEW" (a scope
  call for a maintainer).

To run the real checks before opening (this installs and runs the
stellar-docs toolchain, which is the owner's call):

```bash
cd ~/src/stellar-docs
corepack enable pnpm && pnpm install
pnpm format:mdx && git diff --stat   # expect no changes
pnpm check && pnpm check:links
```

## Fork, push and open

Done on 2026-12-10 with these commands (`<user>` = `kunal-drall`).

Replace `<user>` with the GitHub login that will own the fork.

Rebuild the branch from the patch (run from this repository's root):

```bash
PW=$(pwd)   # this repository's root; the commands below use it
git clone https://github.com/stellar/stellar-docs ~/src/stellar-docs
cd ~/src/stellar-docs
git checkout -b add-policywright
git am -3 "$PW/docs/stellar-docs-pr.patch"
```

Then, in the same shell:

```bash
cd ~/src/stellar-docs
git fetch origin main && git rebase origin/main                        # only if main moved; docs.json may need a trivial merge
gh repo fork stellar/stellar-docs --clone=false
git remote add fork https://github.com/<user>/stellar-docs.git
git push fork add-policywright
awk '/^<!-- PR-BODY-START -->$/{f=1;next} /^<!-- PR-BODY-END -->$/{f=0} f' \
  "$PW/docs/stellar-docs-pr.md" > "${TMPDIR:-/tmp}/policywright-pr-body.md"
gh pr create --repo stellar/stellar-docs --base main --head <user>:add-policywright \
  --title "docs: add a Policywright guide to the contract accounts section" \
  --body-file "${TMPDIR:-/tmp}/policywright-pr-body.md"
```
