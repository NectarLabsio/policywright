# FACTS

The single source of truth for verified external facts: dependency versions,
contract IDs, and decoded on-chain/protocol shapes.

**Rules of this file.** Nothing here is asserted from memory. Every entry cites
a source that can be re-checked (a pinned file + line, a command, or a URL) and
the date it was verified. If you need a fact that is not here, verify it first,
then add it. If a fact here turns out to be wrong, correct it and note the
change — do not silently delete.

Dates are ISO (UTC). "Verified by" is the exact command or URL used.
Divergences between this repository's assumptions and these facts are tracked
in [RECONCILIATION.md](RECONCILIATION.md).

---

## GATE 1 — Toolchain

### 1.1 Versions

| Fact                                    | Value                                                                                   | Verified by                                                                     | Date       |
| --------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------- |
| Node.js (dev machine)                   | `v22.20.0`                                                                              | `node --version`                                                                | 2026-08-03 |
| npm                                     | `11.6.2`                                                                                | `npm --version`                                                                 | 2026-08-03 |
| stellar-cli latest stable release       | `v27.1.0` (published 2026-07-31, not prerelease)                                        | `GET /repos/stellar/stellar-cli/releases/latest`                                | 2026-08-03 |
| stellar-cli installed                   | `27.1.0 (8e402ea28202950b272fbabc34caad4d2f64fe87)` — upgraded from 26.0.0 this session | `brew upgrade stellar-cli && stellar --version`                                 | 2026-08-03 |
| stellar-cli install method              | Homebrew (`/opt/homebrew/Cellar/stellar-cli`)                                           | `which -a stellar; brew list --versions stellar-cli`                            | 2026-08-03 |
| `soroban-sdk` latest stable (crates.io) | `27.0.4` (2026-07-31)                                                                   | `GET https://crates.io/api/v1/crates/soroban-sdk`                               | 2026-08-03 |
| `@stellar/stellar-sdk` latest (npm)     | `16.2.0` (2026-07-29)                                                                   | `npm view @stellar/stellar-sdk version`                                         | 2026-08-03 |
| `@stellar/stellar-sdk` installed here   | `15.1.0` (package.json pins exact `15.1.0` since D1.1; was `^15.1.0`)                   | `node -p "require('./node_modules/@stellar/stellar-sdk/package.json').version"` | 2026-08-03 |
| rustc / cargo                           | `1.90.0` / `1.90.0` (Homebrew)                                                          | `rustc --version; cargo --version`                                              | 2026-08-03 |
| rustup targets installed                | `aarch64-apple-darwin`, `wasm32-unknown-unknown`, `wasm32v1-none`                       | `rustup target list --installed`                                                | 2026-08-03 |

**Version pins to use for generated/compiled Rust:** `soroban-sdk` must match
what OpenZeppelin's contracts pin — OZ v0.7.2 pins **`soroban-sdk = "26.1.0"`**
(workspace `Cargo.toml:55` in the OZ repo), NOT the crates.io latest 27.0.4.
Compiling against OZ v0.7.2 therefore means soroban-sdk 26.1.0.

### 1.2 `stellar contract build --verifiable`: does NOT exist

**No.** Verified three ways, 2026-08-03:

1. `stellar contract build --help` on installed 26.0.0 — no such flag.
2. `stellar contract build --help` on installed 27.1.0 (after upgrade) —
   `grep -ic verifiable` = 0.
3. The complete v27.1.0 help reference
   ([FULL_HELP_DOCS.md](https://raw.githubusercontent.com/stellar/stellar-cli/v27.1.0/FULL_HELP_DOCS.md),
   290,555 bytes) contains zero occurrences of "verifiable".

There is consequently no digest-pinned build image to record. What the CLI
_does_ provide toward reproducibility (v27.1.0
`cmd/soroban-cli/src/commands/contract/build.rs:615-684`): it remaps dependency
paths via `CARGO_BUILD_RUSTFLAGS=--remap-path-prefix=<cargo-home>/registry/src=`
and warns when `RUSTFLAGS`/`CARGO_ENCODED_RUSTFLAGS` would break remapping
("builds may not be reproducible").

### 1.3 Wasm build target: `wasm32v1-none`, selected by rustc version

Empirical, not assumed — `stellar contract build --print-commands-only` against
a minimal cdylib crate on both installed CLI versions emits:

```
cargo rustc … --crate-type=cdylib --target=wasm32v1-none --release
```

Selection logic, verified in v27.1.0 `build.rs:209-210, 718-740`:

| rustc version       | Target                                    |
| ------------------- | ----------------------------------------- |
| `< 1.82.0`          | `wasm32-unknown-unknown` (the old target) |
| `1.82.0 – <1.84.0`  | **rejected** (`Error::RustVersion`)       |
| `>= 1.84.0`         | `wasm32v1-none`                           |
| `== 1.91.0` exactly | **rejected** (`Error::RustVersion`)       |

Local rustc is 1.90.0 → `wasm32v1-none` (target already installed).

### 1.4 Compiling against soroban-sdk 26.1.0 — rustc and dependency pins (D1.3, verified 2026-08-03)

All empirical, from building `contracts/` on this machine:

- **`soroban-sdk` 26.1.0 declares `rust-version` 1.91.0** — cargo refuses to
  build it on the Homebrew rustc 1.90.0 (`error: rustc 1.90.0 is not supported
by ... soroban-sdk@26.1.0 requires rustc 1.91.0`). Combined with stellar-cli
  rejecting exactly 1.91.0 (§1.3), the working range is **rustc ≥ 1.92**.
  [contracts/rust-toolchain.toml](../contracts/rust-toolchain.toml) pins
  **1.97.1** (latest stable at verification) with the `wasm32v1-none` target.
  The pin is honored by rustup's shims (`~/.cargo/bin`), NOT by the Homebrew
  cargo — builds must run with `PATH="$HOME/.cargo/bin:$PATH"` (the deploy
  script does this).
- **Fresh lockfile resolution is broken upstream**: `soroban-env-host` 26.1.3
  declares `ed25519-dalek = ">=2.0.0"` (unbounded), which now resolves to
  3.0.0 — and its changed `rand_core`/`CryptoRng` API fails to compile
  env-host's own testutils (`SigningKey::generate(chacha)`, E0277). Fixed by
  `cargo update ed25519-dalek@3.0.0 --precise 2.2.0`; the pin lives in the
  committed [contracts/Cargo.lock](../contracts/Cargo.lock).
- **`stellar-accounts` IS published on crates.io**: versions 0.5.0 (2025-10-28),
  0.6.0, 0.7.0, 0.7.1, 0.7.2 (2026-06-09); `max_stable_version` 0.7.2, none
  yanked. `contracts/` depends on `stellar-accounts = "=0.7.2"` +
  `soroban-sdk = "=26.1.0"`. The `experimental_spec_shaking_v2` sdk feature OZ
  enables arrives transitively via stellar-accounts' own dependency, and
  stellar-cli exports `SOROBAN_SDK_BUILD_SYSTEM_SUPPORTS_SPEC_SHAKING_V2=1`
  during builds regardless.

### 1.5 The D1.3 build command and its reproducibility (verified 2026-08-03)

`stellar contract build --package frequency-limit-policy` (cwd `contracts/`,
stellar-cli 27.1.0) executes exactly (per `--print-commands-only`):

```
CARGO_BUILD_RUSTFLAGS=--remap-path-prefix=/Users/kunal/.cargo/registry/src= \
SOROBAN_SDK_BUILD_SYSTEM_SUPPORTS_SPEC_SHAKING_V2=1 \
cargo rustc --manifest-path=frequency-limit-policy/Cargo.toml \
  --crate-type=cdylib --target=wasm32v1-none --release
```

Output: `contracts/target/wasm32v1-none/release/frequency_limit_policy.wasm`,
12,639 bytes, exports `enforce` / `get_frequency_limit_data` / `install` /
`uninstall`. **Reproducibility check: two builds from clean (`rm -rf target`)
produced the identical SHA-256**
`42227f2b6150c95a7084bb7c5ff2e7a40793eae39bf0c5dc95bd752d18ee6eed`.
(An earlier pre-review build hashed `ae7f960a…9547`; the adversarial-review
fixes — install-time `max_calls` cap, removal of the then-unreachable
`HistoryCapacityExceeded` runtime check — changed the wasm.)
(No `--verifiable` flag exists — §1.2; reproducibility rests on the path
remapping above. macOS note: `cargo clean` can fail on this volume's
AppleDouble `._*` sidecar files — `rm -rf target` instead.)

**Cross-platform reproducibility (verified 2026-08-03, D1.4):** the CI
`contracts` job on `ubuntu-latest` (x86_64 Linux, same pinned 1.97.1
toolchain + committed Cargo.lock, stellar-cli 27.1.0 via the official
action) produced the **identical** SHA-256
`42227f2b6150c95a7084bb7c5ff2e7a40793eae39bf0c5dc95bd752d18ee6eed` as the
macOS arm64 builds — see the "wasm hash" step of
[run 30839117017](https://github.com/kunal-drall/policywright/actions/runs/30839117017).
CI asserts this equality on every run since.

### 1.6 stellar-cli 27.1.0 upload/deploy/fetch surface (verified 2026-08-03; corrected against the real D1.3 deploy run)

- `stellar contract upload --wasm <path> --network testnet` prints the
  **64-hex wasm hash to stdout**. The submitted transaction appears on stderr
  as `Signing transaction: <hex>` plus an explorer link
  (`🔗 https://stellar.expert/explorer/testnet/tx/<hex>`) — NOT as the
  `Transaction hash is <hex>` string found in the binary; scripts must parse
  the explorer-link line (and must not pass `-q`, which silences stderr).
  Verified empirically during the D1.3 deploy. Re-upload of
  existing wasm is idempotent (`Skipping install because wasm already
installed`, hash still printed, no new tx). `stellar contract install` is
  deprecated in favor of `upload`.
- `stellar contract deploy --wasm-hash <hex> --network testnet` prints the
  **`C...` contract id to stdout** (tx hash again on stderr). `--alias <name>`
  writes `.stellar/contract-ids/<name>.json` under the cwd, overwriting
  without prompting (gitignored here).
- `--source-account` is backed by env **`STELLAR_ACCOUNT`** and explicitly
  accepts a raw secret key (`--source SC36…` per help), which then also signs.
  No confirmation prompts anywhere in upload/deploy; inclusion fee defaults to
  100 stroops; resource fee is auto-simulated.
- A named `--network` and `--rpc-url` are **mutually exclusive** (`cannot use
both`); scripts must unset `STELLAR_RPC_URL` when passing `--network`.
  **stellar-cli also dotenv-loads `./.env` from the cwd**: a `STELLAR_RPC_URL`
  line there without `STELLAR_NETWORK_PASSPHRASE` makes every `--network`
  invocation from that directory fail (`rpc-url is used but network passphrase
  is missing`) — so the repo's `.env` must NOT set `STELLAR_RPC_URL`. Found
  and verified empirically during the D1.3 deploy.
- On-chain wasm retrieval for hash verification: `stellar contract fetch
--id <C...> --network testnet -o <file>`. (`stellar contract info hash`
  also outputs the SHA-256 of a contract's wasm; there is no `info wasm`
  subcommand.)

### 1.7 Installing stellar-cli in CI (verified 2026-08-03)

The `stellar/stellar-cli` repository doubles as an **official composite
GitHub Action**: `uses: stellar/stellar-cli@v27.1.0` downloads the release
binary matching the action ref (`stellar-cli-27.1.0-x86_64-unknown-linux-gnu.tar.gz`
on `ubuntu-latest`) into `$HOME/.local/bin` and adds it to `PATH`. Verified by
reading `action.yml` at tag `v27.1.0`
(`gh api "repos/stellar/stellar-cli/contents/action.yml?ref=v27.1.0"`) and
the release asset list for v27.1.0. Used by the `contracts` CI job since D1.4.

---

## GATE 2 — OpenZeppelin Stellar contracts

Reference point for every claim policywright makes about the smart-account
model. Repository: **`OpenZeppelin/stellar-contracts`** (located via GitHub —
the org's Stellar/Soroban contracts monorepo; the accounts model lives in
`packages/accounts`). Cloned locally and **pinned to tag `v0.7.2`**
(`a9c42169000638da937577f592ebf61a7a3c94ca`), the latest stable at verification
time; `v0.8.0-rc.3` exists but is a release candidate. `main` was at
`9b5ed96f67aa28a8be73c538f7bfdef65925c6bc` (2026-07-31). All file:line
references below are within that tag. Verified 2026-08-03.

The Rust package name is **`stellar-accounts`** (`packages/accounts/Cargo.toml:2`).

### 2.1 The `Policy` trait — real name and full lifecycle

Source: `packages/accounts/src/policies/mod.rs:47-160`.

The trait is named **`Policy`**. It has exactly **three** lifecycle methods
plus one associated type. **There is no `can_enforce` hook** — the spike's
assumed `install / can_enforce / enforce / uninstall` lifecycle is wrong;
validation and state mutation both happen in `enforce`.

```rust
pub trait Policy {
    type AccountParams: FromVal<Env, Val>;

    fn enforce(
        e: &Env,
        context: Context,
        authenticated_signers: Vec<Signer>,
        context_rule: ContextRule,
        smart_account: Address,
    );

    fn install(
        e: &Env,
        install_params: Self::AccountParams,
        context_rule: ContextRule,
        smart_account: Address,
    );

    fn uninstall(e: &Env, context_rule: ContextRule, smart_account: Address);
}
```

Rejection mechanism, quoted from the trait docs (`mod.rs:44-46`): _"`enforce`:
Performs both validation and state changes; must be authorized by the smart
account. Should panic if the policy conditions are not met."_

`#[contractclient]` cannot handle traits with associated types, so OZ declares
a parallel private `PolicyClientInterface` (`mod.rs:163-185`, with
`install_params: Val`) purely to generate `PolicyClient`.

### 2.2 `ContextRule` and `ContextRuleType`

Source: `packages/accounts/src/smart_account/storage.rs:143-174`.

```rust
pub enum ContextRuleType {
    Default,                      // applies to any context
    CallContract(Address),        // one specific contract
    CreateContract(BytesN<32>),   // one specific WASM hash
}

pub struct ContextRule {
    pub id: u32,
    pub context_type: ContextRuleType,
    pub name: String,
    pub signers: Vec<Signer>,
    pub signer_ids: Vec<u32>,
    pub policies: Vec<Address>,
    pub policy_ids: Vec<u32>,
    pub valid_until: Option<u32>,
}
```

**`valid_until` is a ledger sequence, not a Unix timestamp.** Doc comment:
_"Optional expiration ledger sequence for the rule"_; runtime comparison
(`storage.rs:282, 651, 786`):

```rust
if valid_until < e.ledger().sequence() { /* PastValidUntil */ }
```

**Context matching is contract-level only** (`storage.rs:289-304`): the
required rule type is derived from the auth context discarding the function
name, then `context_type_matches = (rule is Default) || (rule == required)`.
One `ContextRule` binds to one contract; it cannot express a set of contracts
or a function name.

The function name _is_ available to a policy: `soroban_sdk::auth::ContractContext`
is `{ contract: Address, fn_name: Symbol, args: Vec<Val> }`
([soroban-sdk `src/auth.rs`](https://raw.githubusercontent.com/stellar/rs-soroban-sdk/main/soroban-sdk/src/auth.rs)),
and `enforce` receives the full `Context`. Function-level and argument-level
narrowing are expressible **in a policy**, not in a context rule.

### 2.3 Limits

Source: `packages/accounts/src/smart_account/mod.rs:522-530`.

| Constant                | Value | Meaning                                     |
| ----------------------- | ----- | ------------------------------------------- |
| `MAX_POLICIES`          | `5`   | Max policies per context rule.              |
| `MAX_SIGNERS`           | `15`  | Max signers per context rule.               |
| `MAX_NAME_SIZE`         | `20`  | Max context-rule name length, **in bytes**. |
| `MAX_EXTERNAL_KEY_SIZE` | `256` | Max external key size.                      |

Exceeding them panics (`SmartAccountError::TooManyPolicies` = 3011,
`NameTooLong`; `storage.rs:383-384, 426-427`).

### 2.4 Stock policy modules — what actually ships

Source: `packages/accounts/src/policies/` @ v0.7.2. The RFP named
`spending_limit`, `simple_threshold`, `weighted_threshold` — all three exist,
**as free-function modules, not as deployable contracts**. Each exposes
`install` / `enforce` / `uninstall` / getters as plain functions; a deployable
policy contract is a thin wrapper implementing the `Policy` trait by
delegating to them (reference wrappers live in
`examples/multisig-smart-account/*-policy/src/contract.rs`).

| Module               | Install params (`AccountParams`)                                                      | Storage key (per account+rule)                              | Source                                   |
| -------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------- |
| `simple_threshold`   | `SimpleThresholdAccountParams { threshold: u32 }`                                     | `SimpleThresholdStorageKey::AccountContext(Address, u32)`   | `simple_threshold.rs:97-105, 120-124`    |
| `spending_limit`     | `SpendingLimitAccountParams { spending_limit: i128, period_ledgers: u32 }`            | `SpendingLimitStorageKey::AccountContext(Address, u32)`     | `spending_limit.rs:86-95, 144-149`       |
| `weighted_threshold` | `WeightedThresholdAccountParams { signer_weights: Map<Signer, u32>, threshold: u32 }` | `WeightedThresholdStorageKey::AccountContext(Address, u32)` | `weighted_threshold.rs:126-135, 153-160` |

**The storage/segregation pattern** is uniform: every stock policy keys all
state on `AccountContext(smart_account: Address, context_rule_id: u32)` in
persistent storage, with TTL constants (`DAY_IN_LEDGERS = 17280`,
`*_EXTEND_AMOUNT = 30 * DAY_IN_LEDGERS`, `*_TTL_THRESHOLD = EXTEND - DAY`).
`install` panics `AlreadyInstalled` if the key exists
(`simple_threshold.rs:287-291`); `enforce` starts with
`smart_account.require_auth()`.

**Critical `spending_limit` semantics** (`spending_limit.rs:222-294`):

- The window is measured in **ledgers** (`period_ledgers: u32`), cleaned up
  against `e.ledger().sequence()` — not in seconds.
- `enforce` only recognises `Context::Contract` where
  `fn_name == symbol_short!("transfer")`, and reads the amount from
  **`args.get(2)`** as `i128`. Any other context — any other function name,
  including a router swap — panics `NotAllowed`. It does NOT track token
  outflow generally; it meters direct `transfer` calls only.
- It is **asset-blind**: one limit per (account, rule), whatever token the
  `transfer` belongs to (the metered token is the contract in the rule's
  `CallContract` scope).
- History is capped: `MAX_HISTORY_ENTRIES = 1000`, exceeding panics
  `HistoryCapacityExceeded`. This is the 0.7.3 value. At `v0.8.0` (the
  mainnet `spending_limit`, §7.13) the cap is 815 (`spending_limit.rs:169`),
  and from `v0.9.0-rc.1` the history is a ring of at most 25 buckets with no
  such cap (OZ #974, #1006).

There is **no** stock policy for call frequency, function-name scoping, or
argument-value scoping.

### 2.5 Install surface and authorization matching (verified 2026-08-03)

Re-verified against a fresh shallow clone of tag `v0.7.2` (HEAD confirmed
`a9c42169000638da937577f592ebf61a7a3c94ca`); the earlier local clone was gone.

- **`add_context_rule` — the install entry point a synthesized rule must
  satisfy** (`packages/accounts/src/smart_account/mod.rs:238-248`):

  ```rust
  fn add_context_rule(
      e: &Env,
      context_type: ContextRuleType,
      name: String,
      valid_until: Option<u32>,
      signers: Vec<Signer>,
      policies: Map<Address, Val>,   // policy contract address -> install params
  ) -> ContextRule;
  ```

  Requires `e.current_contract_address().require_auth()`. Policy install
  params travel as the `Val` in the `policies` map (decoded via the policy's
  `AccountParams: FromVal<Env, Val>`).

- **Every `require_auth` call produces its own `Context` at `__check_auth`**
  (`mod.rs:25-33`): _"`__check_auth` receives `auth_contexts: Vec<Context>` —
  one entry per `require_auth` call."_ A nested token `transfer` inside a
  router swap therefore arrives as its own `Contract` context and needs its
  own matching rule — a least-privilege account authorizing the recorded
  swap needs a `CallContract(token)` rule for the token as well as the
  `CallContract(router)` rule. That token rule is exactly where the stock
  `spending_limit` composes (it meters direct `transfer` calls, §2.4).
- **No rule auto-discovery** (`mod.rs:43-46, 69-73`;
  `storage.rs:435-475`): the caller supplies exactly one `ContextRule` id per
  context via `AuthPayload.context_rule_ids`, aligned by index with
  `auth_contexts`; mismatched lengths reject.
- **Each rule must contain at least one signer or one policy** (`mod.rs:20-21`).
- **`spending_limit` install guards** (`spending_limit.rs:367-405`): panics
  `OnlyCallContractAllowed` (3227) unless the rule's type is
  `CallContract(_)` (`:376-378`); `InvalidLimitOrPeriod` unless
  `spending_limit > 0 && period_ledgers > 0` (`:380-382`); `AlreadyInstalled`
  on key collision (`:385-387`). The exact params struct is
  `SpendingLimitAccountParams { spending_limit: i128, period_ledgers: u32 }`
  (`:88-94`).
- **`spending_limit::enforce` additionally requires non-empty
  `authenticated_signers`** (`spending_limit.rs:232-234`) — a policy-only
  rule with zero authenticated signers is rejected `NotAllowed`.

---

## GATE 3 — Live-chain truth (Stellar testnet)

Captured with [scripts/capture.ts](../scripts/capture.ts) (raw-preservation:
complete `getTransaction` JSON-RPC responses, no decoding at capture time).
Node: `https://soroban-testnet.stellar.org`, RPC version `27.1.1`, captive core
`stellar-core 27.1.0`, **protocol 27**, ledger head 3935527 at capture.
Retention observed: ~7.0 days (oldest 3814616 at latest 3935575). All decoded
findings below were derived from the committed raw captures with
`@stellar/stellar-sdk` 15.1.0 (`xdr.TransactionEnvelope.fromXDR`,
`xdr.ContractEvent.fromXDR`, `scValToNative`). Verified 2026-08-03.

### 3.1 Captured transactions (committed under `examples/live/`)

| File (`examples/live/<hash>.json`)                                 | What it is                                                                                                          | Status                  |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `c857cacab895d1a88ff07dc56c706c60ea1d074f6a58a35c4352694f917aa09d` | A third-party perps-DEX order tx rich in SAC events (found via `getEvents` transfer-topic filter)                   | SUCCESS, ledger 3933527 |
| `acf256a0688e7f9c36520f4fc20cfa924d1b2e593033d85b0e443ce770b2d452` | A real **Blend TestnetV2 pool claim** (the only tx emitting the pool's `claim` event in the whole retention window) | SUCCESS, ledger 3818886 |
| `2dcff6618ff12fb629700cab627b3870afa3f0dd000becf88b2eb7826d0b2c1b` | A real **Soroswap router `swap_exact_tokens_for_tokens`**                                                           | SUCCESS, ledger 3817770 |

Also committed under `examples/live/` (both 2026-08-03):

- `simulated-soroswap-swap.json` — a raw `simulateTransaction` exchange
  (§3.6), the fixture for the simulated-path recorder.
- `recorded-claim-swap.json` — the RecordedTx the D1.1 recorder produced LIVE
  from the two real flow hashes above (this is recorder **output**, not a raw
  capture; evidence trail in [EVIDENCE.md](../evidence/EVIDENCE.md)).

The user's own claim/swap flow has not been executed yet. When those hashes
exist, capture them with:

```bash
npx tsx scripts/capture.ts <claimTxHash> <swapTxHash> --network testnet
```

### 3.2 Operation structure

- Every captured Soroban tx carries **exactly one operation**, of type
  `InvokeHostFunction` with host function `hostFunctionTypeInvokeContract` —
  the single-InvokeHostFunction-per-transaction rule confirmed against real
  envelopes (all three captures).
- **Fee-bump envelopes occur in the wild**: capture `c857…` is
  `envelopeTypeTxFeeBump`; the invocation lives at
  `feeBump().tx().innerTx().v1().tx()`. Decoders must handle both this and
  plain `envelopeTypeTx`. (`getTransaction` also surfaces `feeBump: true`.)
- `getTransaction` (RPC 27.1.1) response fields observed: `latestLedger`,
  `latestLedgerCloseTime`, `oldestLedger`, `oldestLedgerCloseTime`, `status`,
  `txHash`, `applicationOrder`, `feeBump`, `envelopeXdr`, `resultXdr`,
  `resultMetaXdr`, `diagnosticEventsXdr` (deprecated shape, still present),
  **`events`** (new structured field: `{ transactionEventsXdr: [...],
contractEventsXdr: [[...per-op...]] }`), `ledger`, `createdAt`.
- **`createdAt` is a JSON _string_** (`"createdAt": "1785107316"` in capture
  `2dcff6…`), and `@stellar/stellar-sdk` 15.1.0 passes it through verbatim
  despite typing it `number` (`lib/rpc/parsers.js:43`:
  `createdAt: raw.createdAt`). Callers must `Number()` it. Verified
  2026-08-03 against the raw capture and the installed SDK source.
- SDK 15.1.0 DOES parse the new `events` field into
  `xdr.TransactionEvent[]` / `xdr.ContractEvent[][]` (`lib/rpc/parsers.js:50,
55`; `lib/rpc/api.d.ts:153-154`). Verified 2026-08-03.
- **Retention re-check 2026-08-03 (~19:45 UTC):** both flow hashes were still
  fetchable (node oldest ledger 3814839 vs tx ledgers 3817770/3818886) but
  only ~3,000–4,000 ledgers (≈4–6 h) from falling out of the ~7-day window.
  After expiry the committed captures under `examples/live/` are the only
  reproduction path for these exact transactions; explorer links keep working
  (explorers run archival stores).
- **Retention EXPIRED (verified 2026-08-03, D1.4 session):** the same `npm
run record` command now returns `[TX_NOT_FOUND]` for both hashes — the node's
  oldest retained ledger is 3830508, past tx ledgers 3817770/3818886. The
  typed error names the retention window exactly as designed. The committed
  captures and `recorded-claim-swap.json` are now the reproduction path
  (docs/demo-script.md Beat 1 states this in the demo).

### 3.3 Contract-event shapes actually present at protocol 27

Decoded from the captures — both transfer-event shapes **coexist**:

| Emitter                                                                   | Topics                                                                                                             | Data          | Observed in                    |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------- | ------------------------------ |
| **SAC** (Stellar Asset Contract, e.g. native XLM, issued USDC) `transfer` | **4**: `[Symbol("transfer"), from: Address, to: Address, sep0011_asset: String]` (e.g. `"native"`, `"USDC:GC4V…"`) | `i128` amount | `2dcff6…` ev[0], `c857…` ev[4] |
| **Plain SEP-41 token** (Soroswap test token) `transfer`                   | **3**: `[Symbol("transfer"), from: Address, to: Address]`                                                          | `i128` amount | `2dcff6…` ev[1]                |

So the historical 3-topic assumption is wrong **for SAC events** (they carry
the SEP-0011 asset string as a 4th topic, per CAP-67) but still right for
plain SEP-41 tokens. A decoder must accept both and must not treat
`topics[3]` as guaranteed.

Additionally per CAP-67 (verified in
[cap-0067.md](https://raw.githubusercontent.com/stellar/stellar-protocol/master/core/cap-0067.md),
"Muxed event information"): when a muxed destination or memo is involved, the
`transfer`/`mint` event `data` becomes an `SCV_MAP`
`{ amount: i128, to_muxed_id: u64|bytes|string }` instead of a bare `i128`.
Not observed in these captures, but a decoder must not assume `data` is always
`i128`.

**Complete CAP-67 unified SAC event schemas** (verified 2026-08-03 from the
same cap-0067.md; the `burn` shape is additionally confirmed by capture
`c857…` ev[1]):

| Event      | Topics                                                      | Data                        |
| ---------- | ----------------------------------------------------------- | --------------------------- |
| `transfer` | 4: `[transfer, from: Addr, to: Addr, sep0011: String]`      | `i128` or muxed map (above) |
| `mint`     | 3: `[mint, to: Addr, sep0011: String]` — **no admin topic** | `i128` or muxed map         |
| `burn`     | 3: `[burn, from: Addr, sep0011: String]`                    | `i128`                      |
| `clawback` | 3: `[clawback, from: Addr, sep0011: String]`                | `i128`                      |
| `fee`      | 2: `[fee, from: Addr]` (transaction-level)                  | `i128` (refunds negative)   |

The SEP-0011 asset string (`"native"`, `"CODE:G..."`) is never itself a valid
strkey, which is how the recorder tells the SAC 3-topic `mint`/`burn` forms
apart from hypothetical non-SAC layouts with an address in that position —
non-SAC `mint`/`burn` layouts are NOT assumed and are surfaced as warnings
instead of decoded by guesswork (src/sources/decode.ts).

Other real shapes observed (capture `c857…`):

- SAC `approve`: topics `[approve, from, spender, sep0011_asset]`, data
  `scvVec [amount: i128, live_until_ledger: u32]` — not a bare i128.
- SAC `burn`: topics `[burn, from, sep0011_asset]`, data `i128`.
- Custom contract events use map data freely (e.g. `fee_collected` with
  `scvMap {amount, token}`).
- **Transaction-level events** exist at protocol 27
  (`events.transactionEventsXdr`): `fee` events with stages
  `transactionEventStageBeforeAllTxes` / `AfterAllTxes`, data `i128`
  (refunds negative).

### 3.4 Blend claim — as actually decoded

- **Signature, verified from source**
  ([blend-contracts-v2 `pool/src/contract.rs:233-241, 539`](https://github.com/blend-capital/blend-contracts-v2/blob/main/pool/src/contract.rs)):

  ```rust
  fn claim(e: Env, from: Address, reserve_token_ids: Vec<u32>, to: Address) -> i128;
  // reserve_token_id = reserve_index * 2  (dTokens / borrow)
  // reserve_token_id = reserve_index * 2 + 1  (bTokens / supply-collateral)
  // returns tokens claimed
  ```

- **On-chain, as captured** (`acf256…`): the only claim in retention is
  **nested** — the top-level invocation is `harvest(GCH2MMBN…)` on a wrapper
  contract `CCSLYYVQ575EAPCDOEYGVOI4NVYD2V7RP3F5HRP4LVDUWEJ4HOLVL357`, which
  internally calls the Blend pool. The pool
  `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` emits event
  topics `[Symbol("claim"), claimer: Address]`, data
  `scvVec [reserve_token_ids: Vec<u32>, amount: i128]` (observed:
  `[[1], 0]`). Lesson for the recorder: the authorized _call_ can be one
  contract while the _scoped effect_ (the claim) happens a level deeper —
  top-level-op decoding alone does not see it.

### 3.5 Soroswap swap — as actually decoded

Capture `2dcff6…`, router `CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD`,
function `swap_exact_tokens_for_tokens`, args exactly matching the source
signature (§4.2):

```
arg[0] scvI128  10000000            (amount_in)
arg[1] scvI128  293170              (amount_out_min)
arg[2] scvVec   [XLM-SAC, token]    (path: Vec<Address>)
arg[3] scvAddress                    (to)
arg[4] scvU64   1785107613          (deadline, unix seconds)
```

Events: the two token `transfer`s (§3.3), plus pair `sync`/`swap` and router
`swap` events whose topic[0] is the **contract-name string** (`"SoroswapPair"`,
`"SoroswapRouter"`) with map data — another shape a decoder must tolerate.

### 3.6 `simulateTransaction` — raw result shape as actually captured

Captured 2026-08-03 with [scripts/capture-simulation.ts](../scripts/capture-simulation.ts)
(raw-preservation, same discipline as capture.ts) and committed as
[`examples/live/simulated-soroswap-swap.json`](../examples/live/simulated-soroswap-swap.json):
an UNSIGNED Soroswap-router `swap_exact_tokens_for_tokens` envelope (1 XLM →
token over the §3.5 path, friendbot-funded throwaway source
`GABJUTWU2LMN…`, no secret retained) simulated against
`https://soroban-testnet.stellar.org` at ledger 3935941.

Raw JSON-RPC `result` fields observed: `latestLedger`, `minResourceFee`,
`transactionData` (base64 `SorobanTransactionData`), **`events`** (flat array
of base64 **`DiagnosticEvent`**, 19 observed — NOT the per-op `ContractEvent`
structure `getTransaction` uses; each wraps
`{inSuccessfulContractCall: bool, event: ContractEvent}`), **`results`**
(single-element array `{auth: [base64 SorobanAuthorizationEntry], xdr}` —
simulation DISCOVERS the auth tree an unsigned envelope does not carry,
including the nested token `transfer`), `stateChanges`. Request must pass
`xdrFormat: "base64"`. Signatures are not required for simulation.

---

## GATE 4 — Swap venue (testnet BLND↔USDC)

All contract IDs below were confirmed to exist on testnet on 2026-08-03 via
`getLedgerEntries` (contract-instance keys), and liquidity was read via
`simulateTransaction` against the public testnet RPC.

### 4.1 Blend testnet deployment (source: [blend-utils `testnet.contracts.json`](https://raw.githubusercontent.com/blend-capital/blend-utils/main/testnet.contracts.json))

| Name                                   | Contract ID                                                | On-chain? |
| -------------------------------------- | ---------------------------------------------------------- | --------- |
| BLND token                             | `CB22KRA3YZVCNCQI64JQ5WE7UY2VAV7WFLK6A2JN3HEX56T2EDAFO7QF` | ✅        |
| USDC token                             | `CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU` | ✅        |
| **Comet BLND:USDC pool** (backstop LP) | `CA5UTUUPHYL5K22UBRUVC37EARZUGYOSGK3IKIXG2JLCC5ZZLI4BDWDM` | ✅        |
| Blend pool "TestnetV2"                 | `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` | ✅        |
| backstopV2                             | `CBDVWXT433PRVTUNM56C3JREF3HIZHRBA64NB2C3B2UNCKIS65ZYCLZA` | ✅        |

Simulated reads on the Comet pool: `get_tokens()` = `[BLND, USDC]` (exactly the
Blend testnet mints); `get_balance(BLND)` = `44_282_235_119_120` (≈4.43M BLND at
7 decimals); `get_balance(USDC)` = `3_244_691_639_171` (≈324K USDC). Deep
liquidity — this is the pair the Blend testnet backstop depends on.

### 4.2 Soroswap testnet deployment (source: [soroswap/core `public/testnet.contracts.json`](https://raw.githubusercontent.com/soroswap/core/main/public/testnet.contracts.json))

| Name                                                                         | Contract ID                                                | On-chain? |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------- | --------- |
| Router                                                                       | `CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD` | ✅        |
| Factory                                                                      | `CDP3HMUH6SMS3S7NPGNDJLULCOXXEPSHY4JKUKMBNQMATHDHWXRRJTBY` | ✅        |
| **BLND:USDC pair** (for the Blend mints, via `factory.get_pair(BLND, USDC)`) | `CCLDDDTH2CWR32CMZVFNVW5W5CKDI3M5VN4XRF7IEQZUSMQOS7CA3Q2K` | ✅        |

Simulated reads on the pair: `token_0` = USDC, `token_1` = BLND,
`get_reserves()` = `[4_970_267_932, 10_060_000_000]` → **497.0 USDC / 1,006.0
BLND**. Real but shallow liquidity; small swaps only.

### 4.3 Real swap function signatures (verified from source)

**Soroswap router**
([soroswap/core `contracts/router/src/lib.rs:255-262, 577`](https://github.com/soroswap/core/blob/main/contracts/router/src/lib.rs)):

```rust
fn swap_exact_tokens_for_tokens(
    e: Env,
    amount_in: i128,
    amount_out_min: i128,
    path: Vec<Address>,
    to: Address,
    deadline: u64,
) -> Result<Vec<i128>, CombinedRouterError>;
```

**Comet pool**
([CometDEX/comet-contracts-v1 `contracts/src/c_pool/comet.rs:80-102`](https://github.com/CometDEX/comet-contracts-v1/blob/main/contracts/src/c_pool/comet.rs)
— note the repo is `CometDEX/comet-contracts-v1`, not under blend-capital):

```rust
pub fn swap_exact_amount_in(
    e: Env,
    token_in: Address,
    token_amount_in: i128,
    token_out: Address,
    min_amount_out: i128,
    max_price: i128,
    user: Address,
) -> (i128, i128);   // (token_amount_out, spot_price_after)
```

### 4.4 Chosen venue: **Soroswap router** (primary), Comet as fallback

Both are practically executable today — nothing needs to be created or seeded:

- **Soroswap (chosen).** The BLND:USDC pair for the Blend mints exists with
  nonzero reserves (§4.2), the router is live, and a real router swap was
  captured in retention (§3.5). Its `swap_exact_tokens_for_tokens(amount_in,
amount_out_min, path, to, deadline)` matches the repo's recorded-flow model
  (the `path: Vec<Address>` argument is what argument-scope derivation reads).
  Constraint: reserves are ~1,006 BLND / ~497 USDC, so the demo swap must stay
  small (tens of BLND) to avoid absurd slippage.
- **Comet (fallback / large amounts).** Far deeper liquidity (§4.1) on the
  exact same mints, but a different call shape: `swap_exact_amount_in` has no
  `path` vector — token_in/token_out are separate `Address` args, and there is
  a `max_price` bound instead of a deadline. Choosing it would require the
  recorder/synthesizer to handle that shape (see RECONCILIATION).

**How the human executes one swap (Soroswap, testnet):**

1. Fund a testnet account (friendbot), hold Blend-testnet BLND (claim first, or
   swap a little USDC→BLND the same way).
2. Easiest UI: <https://app.soroswap.finance> switched to Testnet, select the
   Blend BLND and USDC mints (§4.1) — the pair `CCLDDD…` is what the router
   routes through.
3. Script outline (matches §4.3): build an `InvokeContract` op on the router
   `CCJUD55A…` calling `swap_exact_tokens_for_tokens(amount_in,
amount_out_min, [BLND, USDC], your_address, now+300)`, sign with the .env
   testnet key, submit, note the tx hash.
4. Capture it: `npx tsx scripts/capture.ts <hash> --network testnet`.

---

## 5. Contract IDs, the committed fixture, and the D1.3 deployment

**The committed fixture contains no real deployments.** Every address in
[fixtures/recorded-tx.json](../fixtures/recorded-tx.json) is a well-formed but
**synthetic** StrKey placeholder (fixture's own `note` says so). Verified with
`StrKey.isValidContract` per address, 2026-08-03. The real testnet IDs are in
GATE 4 above; the fixture predates their verification.

**Fixture transaction hash.** A Stellar tx hash is 32 bytes / 64 hex chars.
The fixture's hash was **65** hex chars until 2026-08-03 (now corrected in the
working tree); it remains a synthetic placeholder, not a real tx.

**The one real deployment (D1.3, 2026-08-03).** The generated
frequency-limit policy is deployed on testnet, from the `.env` identity
`GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W`:

| Fact                       | Value                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Contract ID                | `CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP`                                                 |
| Wasm hash (local=on-chain) | `42227f2b6150c95a7084bb7c5ff2e7a40793eae39bf0c5dc95bd752d18ee6eed`                                         |
| Wasm upload tx             | `5ac3320d84e3b2952d641f159e497a76b76c0aca74162dbcf901ecb39c082e2c`                                         |
| Deploy tx                  | `35ddaeaa935af7233dbee577942edfcea2abda1ab12c1cd37d51b4c432236af0`                                         |
| Verified by                | `scripts/deploy-testnet.sh`: `stellar contract fetch --id <ID> --network testnet` → SHA-256 == local build |

An additional instance `CBZHVZJFMYKRM7U27IWG6AEYS3GMXB2N3IMDDGW74SC6UK5NHAN54BHS`
(same wasm hash, deploy tx `2b42587f3011119f64b480d1642179944321fe07c35c70e78ea20d9482da321e`)
exists from an interrupted first run of the deploy script — the script died
after deployment but before hash verification because it grepped for a
`Transaction hash is` stderr line 27.1.0 does not actually print (§1.6). The
evidence trail cites the fully-verified `CDSVPSTS…` instance.

**On-chain hash re-verified 2026-08-03 (D1.4 session):** `stellar contract
fetch --id CDSVPSTS… --network testnet` + `shasum -a 256` again produced
`42227f2b6150c95a7084bb7c5ff2e7a40793eae39bf0c5dc95bd752d18ee6eed`.

### D2.5 deployments (2026-09-16, source: this agent run / `npm run cli`)

| Artifact                                               | ID / hash                                                             | Notes                                                                                                                                                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Spending-limit policy wrapper                          | `CC4KFQ7SIFVW45FDZ6NSKB4NETCE25CDLXIWK2GTQRT52KZUQESVTFTM`            | wasm `a26a885dff54ca5331a516fbb0ee051acfac56ecd7a6f7b014d473a2303265f8`; deploy tx `b1770755c136c504c536d8d129c8504aec3c9ec03a29275d0341d0f488d5c872`                                                                    |
| OZ smart account (Delegated G)                         | `CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT`            | wasm `413b22531042f9b2588c5cb211c1df2845615fc42a2bcee61190392318b7c578`; deploy tx `8beb1d4cb94b40a318326c0b056509177ff7c4de33caf7ac28c2ed01c652ac32`; signer `GAFE247TQEPDPTCE7RIHOEXFD5VEGCJIZGLIHPGAITG2BCZ7ATFY4ZLY` |
| Install `pw:swap` (+ FrequencyLimitPolicy `CDSVPSTS…`) | tx `5907ecbf76be7738fc1468dbfb4023a4833fe63a011dbe73b85268ce9b6fe8da` | local-signer OZ AuthPayload path                                                                                                                                                                                         |
| Install `pw:harvest` (+ FrequencyLimitPolicy)          | tx `589faaad0a4ff19fed88b5fe9714f21d930b4b541b9b24469d34868bb54b30aa` |                                                                                                                                                                                                                          |
| Install `pw:xfer:native` (+ spending-limit wrapper)    | tx `36791fe400463f32654ed8b003c7d7c776e5fe9775bc3631ff835e1a41a44654` |                                                                                                                                                                                                                          |
| Live verify                                            | green — 3 CallContract rules match                                    | `npm run cli -- verify --smart-account CAXBVHXP… --context-rule examples/live/context-rule.json`                                                                                                                         |

Demo OZ account still live for read probes: `CALCGK5RRRVOV5XUGRUPX3NT5XZF3XUDL3SHM7ZXZEPNFMLFGJNCTV5W`.

**Install auth note (2026-09-16):** `stellar contract invoke --send=yes` alone
fails with `Missing signing key for account C…` because OZ Delegated signers
need an `AuthPayload` + nested G `__check_auth(auth_digest)` entry. The CLI
`install` path builds that payload locally (FACTS §5.3 local-signer fallback)
after `--send=no` simulation. Preferred Freighter `signAuthEntry` remains the
interactive path when a browser wallet is available.

---

## 6. The funded SCF submission — public facts

Verified 2026-08-03 against
<https://communityfund.stellar.org/project/policywright-j8x>:

| Fact             | Value                                                  |
| ---------------- | ------------------------------------------------------ |
| SCF round        | **SCF #44** (NOT #43 as the README claimed until D1.4) |
| Submission title | "Record-to-Policy MCP + Agent skill"                   |
| Award            | $55.0K Build Award; status "Build phase, Awarded"      |
| Team size        | 2                                                      |
| Category         | Developer Tooling                                      |

"OZ accounts policy builder" is a **different** SCF #44 project (by
Gateway.fm, `/project/oz-accounts-policy-builder-by-gatewayfm-mqp`) — likely
the RFP policywright responded to, but the portal page does not say so; do
not conflate the two. The public page does not expose per-deliverable
completion criteria; the criteria quoted in evidence/EVIDENCE.md come from
the tranche plan as recorded in this repository.

---

## GATE 5 — Tranche 2 agent / wallet surface (verified 2026-09-16)

### 5.1 MCP SDK + stdio registration

| Fact                                     | Value                                                                                            | Verified by                                                        | Date       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ---------- |
| `@modelcontextprotocol/sdk` latest (npm) | `1.30.0` (published 2026-07-27)                                                                  | `npm view @modelcontextprotocol/sdk version`                       | 2026-09-16 |
| Claude Desktop local registration        | `mcpServers.<name> = { command, args }` in `claude_desktop_config.json` (stdio; no `type` field) | https://modelcontextprotocol.io/docs/develop/connect-local-servers | 2026-09-16 |
| Claude Code local registration           | Same `mcpServers` shape; also `claude mcp add --transport stdio …` and project `.mcp.json`       | https://code.claude.com/docs/en/mcp                                | 2026-09-16 |

policywright registration (once the server ships):

```json
{
  "mcpServers": {
    "policywright": {
      "command": "npx",
      "args": ["tsx", "src/mcp/server.ts"],
      "cwd": "/absolute/path/to/policywright"
    }
  }
}
```

Or after `npm run build`: `node dist/mcp/server.js`. The server speaks **stdio
only**; it never signs and never requires a secret.

### 5.2 Anthropic Agent Skills packaging

| Fact                   | Value                                                                                                                     | Verified by                                                                                                       | Date       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------- |
| Canonical docs host    | Moved off `docs.anthropic.com` → `platform.claude.com` (+ agentskills.io open standard). Old Claude Code skills URL 404s. | `curl -sSIL` redirect chain to platform.claude.com                                                                | 2026-09-16 |
| Required frontmatter   | YAML `name` + `description` in `SKILL.md`                                                                                 | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview ; https://agentskills.io/specification | 2026-09-16 |
| Directory layout       | `skill-name/SKILL.md` (+ optional `scripts/`, `references/`, `assets/`)                                                   | same                                                                                                              | 2026-09-16 |
| Claude Code load paths | `~/.claude/skills/` (personal), `.claude/skills/` (project)                                                               | https://code.claude.com/docs/en/skills                                                                            | 2026-09-16 |
| Official examples      | https://github.com/anthropics/skills (`skills/skill-creator/SKILL.md` frontmatter matches)                                | GitHub raw                                                                                                        | 2026-09-16 |

### 5.3 stellar-wallets-kit auth-entry signing (Freighter path)

| Fact                                     | Value                                                                 | Verified by                                                                                                                                                                 | Date       |
| ---------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `@creit.tech/stellar-wallets-kit` latest | `2.6.0`                                                               | `npm view @creit.tech/stellar-wallets-kit version`                                                                                                                          | 2026-09-16 |
| Freighter module `signAuthEntry`         | **Supported** — delegates to `@stellar/freighter-api` `signAuthEntry` | https://raw.githubusercontent.com/Creit-Tech/Stellar-Wallets-Kit/main/src/sdk/modules/freighter.module.ts ; https://stellarwalletskit.dev/wallets/create-wallet-module.html | 2026-09-16 |

**Signing hierarchy for install (record this, do not invent alternatives):**

1. **Preferred:** browser Freighter via stellar-wallets-kit `signAuthEntry`
   (client-side; secret never leaves the wallet).
2. **Fallback (labeled in CLI output):** local ed25519 signer from `.env`
   (`STELLAR_SECRET_KEY`) when no browser wallet is available (headless /
   CI-style testnet installs). Reason string must appear in the command
   output. Never claim Freighter signed when the fallback ran.

### 5.4 OZ account-side call shapes (re-check @ v0.7.2)

Re-fetched 2026-09-16 from
`OpenZeppelin/stellar-contracts` tag `v0.7.2`
(`a9c42169000638da937577f592ebf61a7a3c94ca`). crates.io
`stellar-accounts` max_stable remains **0.7.2**.

- **Create / initialize:** example
  `examples/multisig-smart-account` `__constructor(e, signers, policies)`
  calls `smart_account::add_context_rule` with `ContextRuleType::Default`
  at construction (policies map may be empty if signers alone satisfy the
  ≥1 signer-or-policy rule).
- **Attach rule:** `add_context_rule(context_type, name, valid_until,
signers, policies: Map<Address, Val>)` —
  `packages/accounts/src/smart_account/mod.rs:238-248`.
- **Attach policy to existing rule:** `add_policy(context_rule_id, policy,
install_param: Val)` — same module.
- **Lifetime basis:** `valid_until: Option<u32>` is a **ledger sequence**
  (unchanged from §2.2).

### 5.5 Chain retention re-check (2026-09-16)

Soroban testnet RPC `getHealth`: `latestLedger` ≈ 4711835, `oldestLedger` ≈
4590876, `ledgerRetentionWindow` 120960 (~7 days).

| Artifact                                                                   | RPC `getTransaction`   | Still verifiable how                                                  |
| -------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------- |
| Policy instance `CDSVPSTSKMJ2EEP4FOJ3NNIJZY5DKVA3VV5BM453AOYIWCLD4NMG2ZPP` | n/a (state)            | `getLedgerEntries` — instance + wasm hash `42227f2b…6eed` **present** |
| Upload tx `5ac3320d…082e2c` / deploy tx `35ddaeaa…236af0`                  | `NOT_FOUND` (aged out) | Horizon + stellar.expert archival                                     |
| Claim `acf256a0…` / swap `2dcff661…`                                       | `NOT_FOUND` (aged out) | Committed captures under `examples/live/`; explorer links             |

Fresh same-day hashes are required for any live video / agent session that
must `record` via RPC.

### 5.6 Toolchain drift note (do not silently upgrade)

| Fact                              | Value                  | Verified by                                      | Date       |
| --------------------------------- | ---------------------- | ------------------------------------------------ | ---------- |
| stellar-cli latest GitHub release | `v28.0.0` (2026-08-26) | `GET /repos/stellar/stellar-cli/releases/latest` | 2026-09-16 |
| This repo's verified pin (T1)     | `v27.1.0`              | FACTS §1.1 / CI                                  | 2026-08-03 |

Keep building/deploying with **27.1.0** until a deliberate re-verification
pass updates the wasm reproducibility claim. Do not assume v28 is
drop-in.

---

## GATE 7 — Tranche 3 re-verification (2026-12-08)

Everything below was re-checked on 2026-12-08 for Tranche 3. Each entry names
the source it was read from that day.

### 7.1 Versions — current release vs. this repository's pin, and the decision

Verified by: `crates.io/api/v1/crates/<name>`, `npm view <pkg> version`,
`gh api repos/<org>/<repo>/releases`, `https://nodejs.org/dist/index.json`.

| Component                         | Pinned here                                                             | Current (released)                                                  | Decision                                                                                                                                                       |
| --------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stellar-accounts` (OZ)           | 0.7.2 → **0.7.3**                                                       | 0.8.0 (2026-10-20); 0.7.3 (2026-10-20); 0.9.0-rc.1                  | **Upgraded to 0.7.3** (security release, §7.2). 0.8.0 **held**: breaking signed-digest change; adopt only if the mainnet path requires it (§7.7).              |
| `soroban-sdk`                     | 26.1.0                                                                  | 30.0.0 (2026-11-24)                                                 | **Pinned**: 0.7.3 requires 26.1.0 exactly; moves with the OZ line.                                                                                             |
| stellar-cli (build/deploy)        | 27.1.0                                                                  | v30.0.1 (2026-11-03); local machine has 30.0.1                      | **Pinned** for builds: contract meta embeds `cliver`, so the reproducible hash depends on it. 30.x may be used for read-only calls.                            |
| `@stellar/stellar-sdk`            | 15.1.0                                                                  | 17.5.0 (2026-12-02)                                                 | **Pinned** for T3; known decode gap on current testnet XDR (`SorobanCredentialsType` member 2) is avoided by raw JSON-RPC (`src/network.ts`). Revisit post-T3. |
| `@modelcontextprotocol/sdk`       | ^1.30.0 (lock 1.30.0)                                                   | 1.32.2 (2026-10-23)                                                 | **Pinned**: 1.30.0 already speaks protocol `2025-11-25`, identical to 1.32.2 (`LATEST_PROTOCOL_VERSION` in both `dist/esm/types.js`).                          |
| `@creit.tech/stellar-wallets-kit` | not a dependency (wallet page uses `@stellar/freighter-api` via esm.sh) | 2.8.0 (2026-10-28)                                                  | Recorded only.                                                                                                                                                 |
| `@stellar/freighter-api`          | 3.0.0 (esm.sh, wallet page)                                             | 6.0.1                                                               | Wallet page drift is a code-review RISK (no integrity pin).                                                                                                    |
| Node.js                           | `engines >=22`, CI 22                                                   | LTS lines 22 (Jod), 24 (Krypton), 26 (Lithium, v26.14.0 2026-11-30) | **Keep >=22** (still LTS); CI may add 24/26 in the test matrix.                                                                                                |

### 7.2 `stellar-accounts` 0.7.3 — security release, and what the upgrade changed

- **Advisory.** OZ release v0.7.3 fixes
  [GHSA-jpg9-m7w4-c7wc](https://github.com/OpenZeppelin/stellar-contracts/security/advisories/GHSA-jpg9-m7w4-c7wc):
  before 0.7.3 a `Signer::Delegated` signer could authorize a smart account
  without any signature when the delegated address was the contract requesting
  authorization, or when delegation looped back to the account. New errors
  `DelegatedSignerIsContextContract` (#3017) and `SelfDelegatedSigner` (#3018).
  OZ: "All users of `stellar-accounts` < 0.7.3 should upgrade and redeploy."
  Source: `gh api repos/OpenZeppelin/stellar-contracts/releases/tags/v0.7.3`.
- **Exposure here.** Our install model uses `Delegated(G…)` signers — a G-address
  is neither a context contract nor the account, so neither vulnerable shape is
  used. The testnet smart account `CAXBVHXP…ERXT` was nonetheless built on 0.7.2
  and its rules have expired (§7.9); new accounts are built on 0.7.3.
- **Scope of the change.** Crate tarballs from `static.crates.io` (sha256
  0.7.2 `e3fd796d…b67d`, 0.7.3 `c37d5054…140e`, both equal to `Cargo.lock`):
  only `src/smart_account/{mod,storage}.rs` (+ tests) differ; `src/policies/`
  is byte-identical, so the `Policy` trait and `spending_limit` citations made
  against v0.7.2 (e.g. `spending_limit.rs:88-94`) hold unchanged for 0.7.3.
  Both require `soroban-sdk` 26.1.0.
- **Wasm hash moved.** The generated FrequencyLimitPolicy links shared
  smart-account types, so its reproducible wasm changed from `42227f2b…6eed`
  (0.7.2) to **`45c946eb29982fabb80b8f7e76a273f6ac8ce8edd1421e7bd295b0a5db7d6b7f`**
  (0.7.3), with stellar-cli 27.1.0 (macOS arm64, two clean builds identical).
  Redeployed to testnet on 2026-12-07T19:18Z (UTC):
  **`CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH`**, upload tx
  `ae4e7d59…e132`, deploy tx `4b3306d4…efe6`, on-chain wasm sha256 = local
  (`scripts/deploy-testnet.sh` fetch-back check). It is the new default
  `DEFAULT_FREQUENCY_POLICY`; the 0.7.2 instance `CDSVPSTS…2ZPP` (§5) stays the
  historical Tranche 1 deployment.
- **Expiry boundary (re-read in 0.7.2 and unchanged in 0.7.3):** a rule is
  skipped once `valid_until < e.ledger().sequence()` (`storage.rs:281-282`);
  rule ids are allocated from a monotonic `NextId` separate from the active
  `Count` (`storage.rs:33-35`, `212-213`).

### 7.3 Agent Skills packaging (current format)

Sources: <https://agentskills.io/specification>,
<https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview>
(302 from docs.claude.com), <https://code.claude.com/docs/en/skills>.

- Spec frontmatter: `name` (required; 1–64 chars, lowercase a-z/0-9/hyphens,
  no leading/trailing/consecutive hyphens, **must match the parent directory
  name**), `description` (required; 1–1024 chars), optional `license`,
  `compatibility` (≤500), `metadata` (string→string map), `allowed-tools`
  (experimental). Platform adds: no XML tags; `name` may not contain
  `anthropic` or `claude`.
- **No top-level `version` field**: the spec's example carries it as
  `metadata: { version: "1.0" }`. Packaging for claude.ai / the Skills API
  rejects any key outside the six spec fields.
- Layout: `SKILL.md` + optional `scripts/`, `references/`, `assets/`; keep
  `SKILL.md` under 500 lines. Validator: `skills-ref validate <dir>`.
- Claude Code locations: project `.claude/skills/<name>/`, personal
  `~/.claude/skills/<name>/`, or a plugin's `skills/<name>/`. No npm/npx
  distribution path is described on any of the three pages.

### 7.4 Mainnet RPC endpoints and retention

Source: <https://developers.stellar.org/docs/data/apis/rpc/providers>,
<https://developers.stellar.org/docs/data/apis/rpc/admin-guide/configuring>.

- SDF lists **no SDF-operated mainnet RPC** (only Futurenet and Testnet).
- "Publicly Accessible APIs" for Mainnet include
  `https://mainnet.sorobanrpc.com` (operator listed only as "sorobanrpc.com"),
  `https://soroban-rpc.mainnet.stellar.gateway.fm`,
  `https://stellar-soroban-public.nodies.app`,
  `https://stellar.api.onfinality.io/public`, `https://rpc.lightsail.network/`
  (+ full archive `https://archive-rpc.lightsail.network/`), and Ankr archive
  `https://rpc.ankr.com/stellar_soroban`. Free/no-key status and rate limits:
  not stated.
- `mainnet.sorobanrpc.com` (our default in `src/network.ts`) answered
  `contract fetch` for five mainnet contracts on 2026-12-08 (§7.6).
- Default `HISTORY_RETENTION_WINDOW = 120960` ledgers (~7 days), per node.
- **2026-12-10:** `mainnet.sorobanrpc.com` was too slow for the D3.4 run:
  `getLatestLedger` took about 5 s, then 20 s with no answer, and the
  stellar-cli simulation inside `install --network mainnet` failed with
  `Request timeout` (nothing was sent). `soroban-rpc.mainnet.stellar.gateway.fm`
  answered the same call in about 0.9 s (protocol 30, passphrase
  `Public Global Stellar Network ; September 2015`). The default stays as it
  is; `POLICYWRIGHT_MAINNET_RPC_URL` (https only, read from the process
  environment) now replaces it for every mainnet read and for the stellar-cli
  calls (`defaultRpcUrl` in `src/network.ts`).

### 7.5 Circle USDC on Stellar

Source: <https://developers.circle.com/stablecoins/usdc-contract-addresses>
(read 2026-12-08). Given as `CODE-ISSUER`:

- **Mainnet:** `USDC-GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`
- Testnet: `USDC-GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`
- Circle lists no Soroban `C…` address for Stellar USDC; the SAC address is
  derived from the asset and must be computed, not copied from elsewhere.
- **Mainnet USDC SAC, derived 2026-12-07T21:28Z:**
  `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75`, from
  `Asset('USDC', GA5Z…KZVN).contractId(Networks.PUBLIC)` (stellar-sdk; the
  same call gives the known testnet XLM SAC `CDLZFC3S…CYSC`). A
  `getLedgerEntries` read of its instance on `mainnet.sorobanrpc.com` at
  ledger 65,877,969 returned one entry with executable
  `contractExecutableStellarAsset`.

### 7.6 OpenZeppelin contracts on mainnet — what exists

Sources: <https://stellar.rgstry.xyz/contracts>, `/wasms`; OZ docs
(`docs.openzeppelin.com/stellar-contracts/accounts/{smart-account,policies,signers-and-verifiers}`);
`packages/accounts/README.md`; on-chain `stellar contract fetch
--rpc-url https://mainnet.sorobanrpc.com` + `stellar contract info meta`.

- **OpenZeppelin publishes no deployed addresses and no release wasm** (no
  assets on releases v0.7.3 / v0.8.0; docs and README name no contract IDs).
  The README tells users to "Use pre-deployed, audited policy contracts … that
  are trusted by the ecosystem" without naming any.
- The Stellar Registry lists, under the publisher **`unverified/`** (not
  OpenZeppelin), contracts that **exist on mainnet** (fetched 2026-12-08):

| Registry name                              | Contract                                                   | On-chain wasm sha256                                      | Meta                                         |
| ------------------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------- |
| `unverified/sak-spending-limit-policy`     | `CBCGTERZ6W2M6SMKVKQDTNKWFQXEPXEQO6ZCEKNZHT3QMA4X7Z2IYUS4` | `e41b563c…219a`                                           | rustc 1.91.1, soroban-sdk 26.1.0, cli 27.0.0 |
| `unverified/sak-threshold-policy`          | `CCEJBH26V7REDWKKAV5TYF3M7NF2OZBELBK2DZTVX3BRNEPVCOAZXJUF` | `cb6c0bd9…e592`                                           |                                              |
| `unverified/sak-weighted-threshold-policy` | `CDY6CPMPVGQ6GI5UG4BK2HHTQF5ASFYTV23CLFUZJB43DSKZVD5HN4UT` | `7565d0a5…5b74`                                           |                                              |
| `unverified/sak-ed25519-verifier`          | `CBOOZV2BK5OETGL4Q4KGEBESPRLJFN7DOFWDT7OZGLD7EQEZUVOWUEMC` | `60e8798d…b477` (= registry `oz/ed25519-verifier@0.1.0`)  | rustc 1.91.1, soroban-sdk 26.1.0, cli 27.0.0 |
| `unverified/sak-webauthn-verifier`         | `CB7HENHJ7NF34I5FFXQK7D5I3WWQRGB5O5XO77D3NXMT7LM7LOKRQ5YR` | `e63a030d…2b76` (= registry `oz/webauthn-verifier@0.1.0`) |                                              |

- The spending-limit contract's interface matches OZ's `spending_limit`
  module (`install`/`enforce`/`uninstall`/`set_spending_limit`/
  `get_spending_limit_data`, `SpendingEntry`), so it is very likely OZ's
  example policy built on the 0.7.x line — **deployed by an unidentified
  party**, with no stated audit and no way yet to tie its hash to an OZ build.
- **Smart-account wasm (checked 2026-12-07T21:20Z,
  <https://stellar.rgstry.xyz/wasms>).** The registry lists one uploaded
  account wasm from this line, `unverified/sak-account@0.1.0`, hash
  `1b5f4534a76322da2ad7c745f6900857a6802b0ca79850c35a03561df997785a`,
  published at mainnet ledger 63,466,079 (tx `5b148ed0…0c8e`), rustc 1.91.1,
  soroban-sdk 26.1.0, cli 27.0.0, no SEP-58 build metadata, "No verified
  build" at Stellar Expert. The same author,
  `GD2GA2JF6OJURU36COZQWJLPEJ7XC3GB25TBD7U4ALCGKOG27262RICH`, published every
  `unverified/sak-*` wasm above. Horizon shows no home domain for that
  account, so its owner is not identified. OpenZeppelin has not deployed a
  smart-account wasm on mainnet either: the D3.4 step "create the smart
  account from OZ's audited wasm" has no OZ-published wasm to use.

> **D3.4 BLOCKER: no OZ-deployed policy contract on mainnet** (2026-12-08).
> OpenZeppelin has not deployed (or does not publish) any stock policy contract
> on mainnet. Third-party deployments of what appears to be OZ example code
> exist (table above) but are not OZ-deployed and are unverified. Per the
> Tranche 3 rules nothing is deployed in their place; the human choice is
> presented in Phase 8 (`docs/mainnet-demo.md`).

- **Source identified (2026-12-08).** The `unverified/sak-*` contracts are
  the deployments of the Stellar organization's Smart Account Kit
  (`github.com/stellar/smart-account-kit`). Its manifests record the upstream
  OpenZeppelin commit, the toolchain and every transaction:
  `docs/deployments-protocol-27-2026-07-09.md` (at commit `f6d8e196`) and
  `docs/deployments-stellar-accounts-0.8-2026-10-25.md` (at commit
  `0efdd609`). The on-chain deployment source of both sets is
  `GAAH4OT36RRCCAGKARGPN2HLHT2NOBVFHO4GUHA6CF7UKQ4MMV24WQ4N` (Horizon: deploy
  tx `7a6aa0cd…` and upload `c6c7461f…`, 2026-07-10; upload `eb4181e0…` and
  deploy `cf81374d…`, 2026-10-25). The registry publisher `GD2GA2JF…` above
  is a different account and stays unidentified. The kit's README states that
  the deployed artifacts "use later source revisions than" OpenZeppelin's
  v0.7.0 audit scope. They are OpenZeppelin source, not audited builds, and
  not deployed by OpenZeppelin. §7.13 records the D3.4 decision these facts
  allowed.

### 7.7 External-clock register (Tranche 3)

Each PENDING item is a standing blocker until resolved here with a date.

| #   | Item                                                                                                                                                                      | Status (2026-12-08)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | SCF answer on the 7 Dec amendment (D3.4 composed-policy reading; D3.5 threat model + coverage instead of Audit Bank)                                                      | **PENDING** — proposed 2026-12-07                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2   | OpenZeppelin review channel: a comment on issue #858 (frequency_limit) and a new issue (call guard). Discussions are disabled on the repository (§7.12) — URLs and status | **POSTED 2026-12-08** — [#858 comment](https://github.com/OpenZeppelin/stellar-contracts/issues/858#issuecomment-7508915286) (06:57:54Z) and [#1016](https://github.com/OpenZeppelin/stellar-contracts/issues/1016) (06:57:56Z), both open. **PENDING:** maintainer response.                                                                                                                                                            |
| 3   | npm publish auth (2FA) for `policywright`                                                                                                                                 | **RESOLVED 2026-12-10**: the maintainer published `policywright@1.0.0` from tag `v1.0.0` (`6196b7f`); registry shasum `a4df86f6…` equals the tagged dry run. npm showed a `0.0.0-stage` placeholder for about three minutes (staged publishing) before 1.0.0 became `latest`                                                                                                                                                             |
| 4   | Docs site served at `nectarlabs.io/policywright/`                                                                                                                         | **RESOLVED 2026-12-10**: the domain belongs to Vercel project `nectar-app` (not `nectar-labs-web`). A project routing rule there rewrites `^/policywright(/.*)?$` on host `nectarlabs.io` to `policywright-docs.vercel.app/policywright$1`; the docs project serves the build under `/policywright/` (`site/vercel.json`). All 20 pages return 200.                                                                                      |
| 5   | GitHub Actions on `NectarLabsio/policywright`                                                                                                                             | **RESOLVED 2026-12-07** — run [47909385335](https://github.com/NectarLabsio/policywright/actions/runs/47909385335) on `4f77fbf`. Push-triggered runs fire (the repository is not a fork): run [48006367134](https://github.com/NectarLabsio/policywright/actions/runs/48006367134) on `e4780d7` (2026-12-08), build, site, contracts all `success`; the contracts job rebuilt the FrequencyLimitPolicy on Linux and matched `6d5e844e…`. |
| 6   | Mainnet D3.4 path                                                                                                                                                         | **DECIDED 2026-12-08** (§7.13): compose against already-deployed contracts built from OpenZeppelin source; run now and disclose, with #1 pending. Rehearsed end to end on testnet. **RUN 2026-12-10** (§7.14): account `CBWOI25D…`, install `a75c1be7…`, verify matched, over-cap refused on-chain (#3221).                                                                                                                              |

**Re-checked 2026-12-10.**

- #1: no SCF answer received.
- #2: no maintainer reply. `gh api repos/OpenZeppelin/stellar-contracts/issues/1016`
  shows 0 comments; #858 has no comment after ours.
- #3: `npm view policywright` returns 404 (unpublished). `npm publish --dry-run`
  is clean after `54c5106` (167 files, 582.5 kB). A tarball packed from
  `54c5106` runs under `npx --package <tarball>`:
  - `policywright --help` and `simulate` work;
  - `policywright-mcp` answers `initialize` as `policywright` 1.0.0, with tools
    `record`, `synthesize`, `simulate`, `verify`.
- #4: `https://nectarlabs.io/policywright/` returns 404. The current site build
  (base `/policywright`) is not deployed: `https://policywright-docs.vercel.app/`
  serves an earlier build at its root, and that build still describes an Audit
  Bank audit as planned. The maintainer deploys with `cd site && vercel --prod`,
  then adds the `nectar-labs-web` rewrite.
- #6 (morning): no mainnet transaction sent. `.env` had no
  `POLICYWRIGHT_MAINNET_*` entry, and `account:create --network mainnet`
  stopped with `[BAD_INPUT] POLICYWRIGHT_MAINNET_SECRET_KEY missing from .env`.
  Keys were created and funded the same day, and the run followed (§7.14).

**Re-checked 2026-12-21 (#2, and the Stellar Docs PR).**

- #2: still no maintainer reply. #1016 is open with 0 comments and 0
  reactions, `updated_at` unchanged since it was opened
  (2026-12-08T06:57:56Z). #858 is open with one comment, ours, which has 0
  reactions. The only activity is a cross-reference to #1016 from
  [#1028](https://github.com/OpenZeppelin/stellar-contracts/issues/1028),
  opened 2026-12-16 by a third party (karagozemin). Maintainer material
  that bears on Policywright without replying to us is collected in
  [`docs/oz-review/maintainer-notes.md`](oz-review/maintainer-notes.md);
  the one change it led to so far is §7.15.
- Stellar Docs PR [#3291](https://github.com/stellar/stellar-docs/pull/3291)
  (D3.3) was closed unmerged on 2026-12-15T13:49:48Z by kaankacar, a
  stellar-docs maintainer
  ([comment](https://github.com/stellar/stellar-docs/pull/3291#issuecomment-7737171070)):
  a guide page centred on one third-party project does not fit their
  CONTRIBUTING rule on promotional and third-party content. They suggested
  an issue proposing Policywright for an ecosystem list page.

**Re-checked 2026-12-25 (#2).**

- Still no maintainer reply. #858 is unchanged: one comment, ours, 0
  reactions. #1016 has 0 reactions and one comment, from a third party:
  neweraXX (`author_association` NONE), 2026-12-23T13:37:08Z
  ([comment](https://github.com/OpenZeppelin/stellar-contracts/issues/1016#issuecomment-7994653083)).
  It reports an implementation of the proposed `call_guard`
  ([source](https://github.com/neweraXX/policyci/tree/main/contracts/call_guard))
  and ten testnet transactions on a Blend pool rule. `getTransaction` on
  `soroban-testnet.stellar.org`, 2026-12-25: the seven reported as
  successes are `SUCCESS` (`9997d685`, `0f1f6b02`, `085c000c`, `e7df46bf`,
  `2c178eeb`, `9d10af2d`, `92fb3e29`) and the three reported as refused are
  `FAILED` (`f6412c06`, `49a3cda7`, `f0f796b5`), ledgers 6398112–6398152.
  We have not reviewed the contract code or read the failure reasons. The
  comment asks whether an implementation limited to function names,
  argument counts and pinned addresses would be useful; that is the scope
  #1016 proposes. Our answer is not posted yet.
- No other OpenZeppelin issue or pull request updated from 2026-12-20 to
  2026-12-25 is about smart-account policies. #1014 (an ML-DSA signature
  verifier) had comments, none from a maintainer and none about policies.

### 7.8 Mainnet cost of the planned D3.4 flow

**PENDING measurement**, to be completed in Phase 8 prep. What is
established (getLedgerEntries on every `ConfigSettingId`, testnet ledger
6129694 vs mainnet ledger 65876737, 2026-12-08):

- Identical on both networks: `contract_compute_v0`, `contract_bandwidth_v0`,
  `contract_events_v0`, `contract_historical_data_v0`,
  `contract_execution_lanes`, `contract_parallel_compute_v0`,
  `contract_ledger_cost_ext_v0`.
- Different: `state_archival` (mainnet `min_persistent_ttl` **2,073,600**
  ledgers ≈ 120 days vs testnet 120,960; `min_temporary_ttl` 17,280 vs 720)
  and `contract_ledger_cost_v0` (rent/state-size parameters).
- Consequence: testnet fees are a **lower bound** for mainnet; new persistent
  entries (the account instance, each context rule, each policy install) pay
  rent for a ~17× longer minimum TTL. The mainnet figure must come from a
  mainnet simulation or from testnet resource usage priced at mainnet rates,
  not from testnet fees.
- **Measured 2026-12-08.** A mainnet `simulateTransaction` of the account
  deploy (wasm `203e2970…`, one Delegated signer, ledger 65,884,580) returned
  `minResourceFee` **1,676,772 stroops** (0.1676772 XLM). The same deploy on
  testnet charged 204,709 stroops (§7.13), so this step costs about 8× more on
  mainnet. The other steps need the account to exist first. The CLI prints
  each one's simulated mainnet fee before signing.

### 7.9 Testnet state carried into Tranche 3

- D2.5 smart account `CAXBVHXP…ERXT`: all three rules expired at ledgers
  5231400–5231427; chain at 6129209 on 2026-12-08
  (`examples/live/2026-12-08/`). Its "live verify green" no longer holds.

### 7.10 On-chain enforcement through a smart account (testnet, 2026-12-07 UTC)

Source: live testnet runs. Raw captures and per-case table in
[`examples/live/2026-12-08/prove/`](../examples/live/2026-12-08/prove/README.md);
the codes are re-asserted from the captured diagnostic events by
`test/prove.test.ts`.

- **Testnet IDs (stellar-accounts 0.7.3, stellar-cli 27.1.0 builds):**

  | Role                                                   | ID                                                         | Wasm sha256     | Deploy tx                                        |
  | ------------------------------------------------------ | ---------------------------------------------------------- | --------------- | ------------------------------------------------ |
  | Smart account                                          | `CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D` | `4bf6ab60…7737` | `f4639506…32be`                                  |
  | Stock `spending_limit` wrapper                         | `CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA` | `b8131a83…fd49` | upload `15058441…65d8`, deploy `168f0dec…4f5b3e` |
  | PWT test-asset SAC (owner-issued; out-of-scope target) | `CDAWH4G7EXIMH5D3INO3DBXYBAQCWW6NXQ3OFVLR66XMQRAR3TFI2S42` | SAC             | `824f91c2…2a5f`                                  |

  Delegate signer key: `GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ`
  (testnet; secret in the gitignored `.env` as
  `POLICYWRIGHT_DELEGATE_SECRET_KEY`).

- **The rule:** synthesized from the owner's recorded 2 XLM outflow
  (`3024e157…9e8d`). Installed as rule 1 (`pw:transfer`, CallContract(XLM
  SAC), policies `[CAHJ2VL7… FrequencyLimitPolicy ≤2/3600 s, CD7YKYHD…
spending_limit 22000000 per 17280 ledgers]`, signer Delegated(delegate)) by
  tx `025b4d67…68b3`. Live verify returns `ok`.
- **Outcomes (delegate signing):**
  - (a) 1 XLM SUCCESS;
  - (b) 3 XLM FAILED, `spending_limit` #3221 `SpendingLimitExceeded`;
  - (c) PWT `transfer` FAILED, smart account #3002 `UnvalidatedContext`;
  - (e) XLM `approve` FAILED, `spending_limit` #3223 `NotAllowed`;
  - (d1) 1 XLM SUCCESS;
  - (d2) third call FAILED, FrequencyLimitPolicy #3231 `CallLimitExceeded`;
  - (c2) citing rule 0, where the delegate is not a signer: rejected in
    simulation, #3002.
- **Policy order is the install order.** Rule 1 lists FrequencyLimitPolicy
  first. In (b), the transaction's events show
  `frequency_limit_enforced {calls_in_window: 2}` before `spending_limit`
  trapped. A rejected transaction rolls back the frequency count.
- **Function scoping is enforced by the stock policy, not the rule.** A
  CallContract rule admits any function on its contract (`storage.rs:289-304`;
  RECONCILIATION rows 13-14).
  `spending_limit::enforce` rejects any context that is not `transfer`
  (`spending_limit.rs:240-292` at 0.7.3), so on this rule `approve` fails.
  A rule without `spending_limit` would admit `approve`; the threat model
  records this.
- **The signer generalizes.**
  - `src/install/sign-delegated.ts` `submitDelegated` authorizes any host
    function with per-context rule ids, on any network the caller passes.
  - `add_context_rule` installs and `prove` both use it.
  - The digest is sha256(signature_payload ‖ XDR(Vec<u32>)), unchanged from
    §7.2 at 0.7.3.
- **Rejected calls can be submitted.** Simulation of a rejected call returns
  no transaction data. A footprint merged from a passing template, the
  unauthorized recording simulation and both nonce keys lets the transaction
  land and fail inside `__check_auth`. The cause is then readable from
  `getTransaction.diagnosticEventsXdr`.

### 7.11 Walkthroughs on testnet: subscription, Soroswap, Blend (2026-12-07 UTC)

Same smart account as §7.10. Captures: `examples/live/2026-12-08/{subscription,soroswap,blend}/`,
re-decoded by `test/walkthroughs.test.ts`. Write-ups: `docs/walkthroughs/`.

- **Target pin in emitted artifacts corrected.** `context-rule.json`
  `target` now names stellar-accounts **v0.7.3**, git commit
  `252b35fe1a39fc524499e97d43cfe4598247a4cd` (crate `.cargo_vcs_info.json`),
  with `add_context_rule` at `smart_account/mod.rs:239-249`. The 0.7.2 pin was
  commit `a9c42169…`, lines 238-248.
- **New rules on `CA5PHZEK…WZ4D`** (ids are monotonic, read back with
  `get_context_rule`):
  - 2 `pw:transfer` on the PWT SAC, merchant `GB6MNCE6…UVJL`, frequency ≤ 1 /
    600 s and `spending_limit` 11000000 / 17280 ledgers. Install
    `8f7938b7…201b`.
  - 3 `pw:swap` on the Soroswap router, delegate `GCXAF7QJ…ZYFQ`, frequency ≤ 2
    / 3600 s. Install `7b5c00de…d799`.
  - 4 `pw:xfer:native` on the XLM SAC, delegate, `spending_limit` 22000000 / 17280. Install `dd04de40…3a31`.
  - 5 `pw:claim` on the Blend TestnetV2 pool, delegate, frequency ≤ 3 / 3600
    s. Install `647385ff…618c`.
- **Venues still live on 2026-12-07.** Router `CCJUD55A…7BRD` (`get_factory`
  = `CDP3HMUH…TBY`), Blend pool `CCEBVDYM…4HGF` (reserves XLM, `CAZAQB3D…`,
  `CAP5AMC2…`, USDC). XLM:USDC pair `CBR76WMT…YM3V`, reserves
  10,206.9984833 USDC / 99,523.2099949 XLM; no XLM:BLND pair (#205).
  Pool emissions on token ids 2, 5, 6 only; XLM supply (id 1) has none.
- **Soroswap router auth (soroswap/core `6eade008…`, 2026-09-06,
  `contracts/router/src/lib.rs`).** `add_liquidity`, `remove_liquidity`,
  `swap_exact_tokens_for_tokens` and `swap_tokens_for_exact_tokens` each call
  `to.require_auth()` (434, 507, 589, 658) and move the input from `to`
  (457-458, 527, 617, 685). A swap from the account has two auth contexts:
  router, then the nested input-token `transfer`.
- **Blend pool auth (blend-contracts-v2 `0bf9b74d…`, 2026-10-26,
  `pool/src`).** `submit` calls `spender.require_auth()`, and
  `from.require_auth()` when they differ (contract.rs:452-466); withdrawals
  are paid pool → `to` (submit.rs:229-230). `claim` calls only
  `from.require_auth()` (contract.rs:539-541). Neither asks the account to
  authorize a token transfer, so each is one auth context.
- **Shown on-chain.**
  - The merchant key paid a non-merchant address (`946f5c67…2fee`).
  - A delegate swap through an unobserved token with `amount_out_min = 0`
    succeeded (`9d0fe195…6214`).
  - A delegate claim to the delegate succeeded (`d8f07513…dc6c`).
  - A delegate `submit` WithdrawCollateral of 1 XLM to the delegate through
    the claim rule succeeded (`3d4ce336…d2a0`).
- **Other facts observed.**
  - A SAC transfer to the asset's issuer emits `burn`, not `transfer`.
  - Citing the wrong number of rule ids fails with
    `ContextRuleIdsLengthMismatch` #3014 (`mod.rs:568`).
  - A Blend `submit` can fail on-chain with a footprint error when the pool
    writes `EmisData(n)` after simulation (`d2c8c3a1…950b`); a retry
    succeeded.

### 7.12 The generated FrequencyLimitPolicy admitted unsigned calls (found and fixed 2026-12-07 UTC)

- **The account defers the signer check to policies.** In stellar-accounts
  0.7.3 `get_validated_context_by_id` (`smart_account/storage.rs:315-325`), a
  rule without policies needs every signer matched. A rule with policies
  needs none: "With policies, defer full validation to enforce()". Stock
  `spending_limit::enforce` refuses an empty `authenticated_signers`
  (`spending_limit.rs:232-234`, §2.5).
- **The defect.** The generated FrequencyLimitPolicy (wasm `45c946eb…`,
  testnet `CAHJ2VL7…6FTH`) ignored `authenticated_signers`. Its doc comment
  said this was deliberate, so that policy-only rules stay usable. On a
  rule where it is the only policy, an AuthPayload with an empty signer set
  therefore passed. Policywright emits that shape for every protocol
  contract (router, pool). Anyone could then act through the rule, up to the
  frequency limit.
- **Shown in a test.** `contracts/oz-smart-account/tests/policy_only_rule.rs`
  runs the account's real `__check_auth`. With the check removed, the
  unsigned call is admitted (the assertion at line 93, in
  `unsigned_call_on_frequency_only_rule_is_refused_by_the_policy`, fails). With it, the
  call is refused with #3234.
- **Fix.** `enforce` panics with `NoSignerAuthenticated` (#3234) when
  `authenticated_signers` is empty. This is the same rule as stock
  `spending_limit`. The emitter template and the crate changed together
  (`test/rust-policy.test.ts`). Tests: 28 in `frequency-limit-policy`, 2 new
  account-level tests.
- **New build and deployment.** Wasm
  `6d5e844e6612d76b0f9fec613d6ac692d6e47cdb8af2345b82ab2ae08927cfcf`, the
  same in two clean builds (macOS arm64, stellar-cli 27.1.0). The other two
  crates are unchanged (`4bf6ab60…`, `b8131a83…`). Deployed to testnet on
  2026-12-07T21:00Z as
  **`CASHG63RQLMP436SKVSXSAKMRU2OQQN4ZBVYGSMFCKESOQKXMJBOVWLX`**: upload
  `a8954c45…ad2a`, deploy `a6c1ad0b…119b`, on-chain sha256 = local. It is the
  new `DEFAULT_FREQUENCY_POLICY`. Rules 1, 2, 3 and 5 on `CA5PHZEK…WZ4D`
  pointed at `CAHJ2VL7…`. Rules 1 and 2 also carry `spending_limit`, which
  refuses an empty signer set (#3223, `9b28510d…44f6`).
- **On-chain, both sides (testnet, 2026-12-07 UTC, captures in
  `examples/live/2026-12-08/empty-signer-set/`).**
  - Rule 5 (Blend pool, pre-fix policy only): an outside key that is no
    signer on any rule, sending an AuthPayload with an empty signer set,
    withdrew 0.5 XLM of the account's collateral to itself. **SUCCESS**,
    `07304451fcda07253520114728d89330b2a0a430da21bca95a12888d4f3032f9`,
    transfer pool → outsider 5,000,000 stroops.
  - Rule 6 (same pool, fixed policy `CASHG63R…`, installed `4f24ca9d…`): the
    same unsigned withdrawal **FAILED** with #3234 (`e6985045…dc851`); a
    delegate-signed claim succeeded (`3497d349…`).
- **Removed.** The owner removed rules 3 and 5 through rule 0:
  `a6196a8a55e77aa9a627f36ae848f21779421d18a0e8cbc7c75eaada9c83d48d` (rule 3)
  and `90e1554afd2d249e104801805a664849b19d4fec8d8bc5f1f3a86cbea70e488c`
  (rule 5). `get_context_rule` then returns #3000 for both, and
  `get_context_rules_count` returns 5 (ids 0, 1, 2, 4, 6). Rules 1 and 2 keep
  `CAHJ2VL7…` alongside `spending_limit`, which refuses the empty signer set.
- **Upstream context.** OZ maintainers opened
  [#975](https://github.com/OpenZeppelin/stellar-contracts/issues/975) on
  2026-11-13: "Policies: document that policies own the signer check, and
  add a test harness for custom policies". PR #998 (merged 2026-12-01,
  commit `f2afdf15`) added a "Security Warning" to `Policy::enforce`: "If
  every policy accepts an empty signer set and its other conditions are met,
  the rule authorizes the call without signatures." It also added
  `testutils::PolicyTestHarness::try_check_auth` ("Pass an empty slice to
  test unsigned authorization"). Both are in `v0.9.0-rc.1` (2026-12-04).
  0.7.3 has neither.
- **Related upstream items.**
  - [#858](https://github.com/OpenZeppelin/stellar-contracts/issues/858)
    (open, 2026-08-28, a third party) proposes a `frequency_limit` policy
    measured in ledgers. It had no comments when this was written; its only
    comment since is ours (2026-12-08, §7.7 #2).
  - [#1003](https://github.com/OpenZeppelin/stellar-contracts/issues/1003) →
    PR #1008 (merged 2026-12-04) added `recipient_guard`, which admits only
    `transfer(from = account, to ∈ allowlist)` on the rule's token
    (`recipient_guard.rs:356-391` at `v0.9.0-rc.1`, tag commit `1f88887c`,
    soroban-sdk 28.0.0).
  - `OpenZeppelin/stellar-contracts` has GitHub Discussions disabled
    (`has_discussions: false`). Proposals go through issues, per that
    repository's CONTRIBUTING, as #858 notes.

### 7.13 D3.4 PATH DECISION (2026-12-08)

Recorded on the maintainer's instruction ("decide"), 2026-12-08. This entry
satisfies Tranche 3 rule 3a. It authorizes the mainnet commands below, and
each one still prints its fee and waits for the operator to type `mainnet`.

- **Decision.** Option (ii) of `docs/mainnet-demo.md`, without waiting on a
  new deployment: the mainnet demo composes a Policywright rule against
  contracts that are **already deployed** and **built from OpenZeppelin's own
  source**. No Policywright-authored contract is uploaded or deployed (rule 3b
  holds). The run goes ahead under our stated reading and is disclosed, with
  the SCF answer still pending (§7.7 #1), because of the 10 Dec target.
- **Rejected.** (i), deploying `contracts/spending-limit-policy`: contradicts
  rule 3b and the 7 Dec statement to SCF. (iii), a signer-only rule: does not
  meet "installed generated policy".
- **The contracts.** Both were rebuilt here byte for byte, on macOS arm64
  with rustc 1.91.1 and `stellar contract build --locked --optimize=true
--package <package>`, from a fresh clone of
  `OpenZeppelin/stellar-contracts`:

  | Role                                                          | Package @ OZ tag (commit)                                      | CLI    | Rebuilt sha256                                                     | Mainnet                                                                                               | Testnet twin                                               |
  | ------------------------------------------------------------- | -------------------------------------------------------------- | ------ | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
  | Smart account (uploaded wasm; each account is a new instance) | `multisig-account-example` @ v0.7.3 (`252b35fe`)               | 27.0.0 | `203e2970d9fed24fb5fca2e0aeebb3c1e4648b76dd6601567178e6474c9fec6f` | code entry live until ledger 68,514,034; upload `eb4181e0…`                                           | live until 8,766,158                                       |
  | Stock `spending_limit` policy                                 | `multisig-spending-limit-policy-example` @ v0.8.0 (`ddc327eb`) | 28.1.0 | `9bc17db0a804d6c82231a268c43bac1413650ea92cac0022e0d0a3b66ddc8189` | `CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG`, live until 67,205,830; deploy `cf81374d…` | `CC3CEYQAP6NPNFIYSWL5MVZRCPJZGWX4XO7WDEJOUVGO2FZX5OONYPA5` |

  The same rebuild also reproduced the 1e513890 set's `e41b563c…` (mainnet
  `CBCGTERZ…`) and `1b5f4534…`. That set is not used: the 1e513890 account
  falls in GHSA-jpg9-m7w4-c7wc's second range (`>= 0.8.0-rc.1, < 0.8.0`), and
  `CBCGTERZ…` is archived on mainnet (`liveUntilLedgerSeq` 0).

- **Why this pair.** The v0.7.3 account is the version Policywright's
  signing and verify code targets (§7.2) and is patched for GHSA-jpg9. The
  kit names the v0.8.0 policies for new wallets and states they work with
  `203e2970…` wallets. The `spending_limit` public types are identical between
  v0.7.3 and v0.8.0 (diff of `packages/accounts/src/policies/spending_limit.rs`).
  One constant differs: `MAX_HISTORY_ENTRIES` is 1000 at v0.7.3 and 815 at
  v0.8.0 (§2.4).
- **Tooling added for the run.** `account:create --wasm-hash` (deploys an
  instance; on mainnet only hashes in `MAINNET_ACCOUNT_WASMS`, today
  `203e2970…` alone), `account:fund` (native XLM into the account; mainnet
  cap 5 XLM), `prove --network mainnet` (keys from `POLICYWRIGHT_MAINNET_*`
  entries only). Each mainnet transaction shows a summary and its simulated
  fee and needs `mainnet` typed on a TTY.
- **Asset.** Native XLM through its Stellar Asset Contract. No USDC is
  touched, so rule 3d does not come into play.
- **Rehearsal on testnet (2026-12-08 UTC, ledgers 6,138,063–6,138,092).** Same
  commands, same wasms. Captures in
  `examples/live/2026-12-08/mainnet-rehearsal/`, re-decoded by
  `test/mainnet-rehearsal.test.ts`.

  | Step                                                                                                | Outcome                   | Tx              | Fee charged (stroops) |
  | --------------------------------------------------------------------------------------------------- | ------------------------- | --------------- | --------------------: |
  | `account:create --wasm-hash 203e2970…` → `CBFAS2ZROJOXOAYD3UCJWNS5FSVU7PDC2NCPVZDRMKTZFM4PZH75E6Y7` | SUCCESS                   | `08d53ec9…d4ed` |               204,709 |
  | `account:fund` 5 XLM                                                                                | SUCCESS                   | `ee3fe924…097f` |               218,229 |
  | Owner pays 0.1 XLM through rule 0 (the recorded flow)                                               | SUCCESS                   | `ab8620d8…d520` |               382,978 |
  | `install` the compose-only `pw:transfer` rule for the delegate, `--spending-limit-policy CC3CEYQA…` | SUCCESS                   | `19a2b976…6068` |               336,986 |
  | `verify`                                                                                            | 1 rule matches on-chain   | —               |                     — |
  | Delegate pays 0.1 XLM through rule 1                                                                | SUCCESS                   | `78ac3fc1…b512` |               869,021 |
  | Delegate pays 0.05 XLM through rule 1 (cap 0.11 per 17,280 ledgers, 0.1 spent)                      | FAILED, `CC3CEYQA…` #3221 | `a287f5da…ecc1` |                17,774 |

- **Disclosures that go with the mainnet result.** The policy and account
  code are OpenZeppelin's, deployed by the Stellar Smart Account Kit, not by
  OpenZeppelin, and outside OpenZeppelin's audit scope (the kit's README). The
  demo account holds minimal XLM and only `Delegated(G…)` signers. Signing is
  the CLI's local signer, not a wallet UI (§5.3).
- Run on mainnet 2026-12-10: §7.14.

### 7.14 D3.4 mainnet run (2026-12-10)

Steps 1–7 of `docs/mainnet-demo.md`, on Stellar mainnet, ledgers
65,921,033–65,921,302 (09:53–10:16 UTC). Captures in
`examples/live/2026-12-10/mainnet/` (with a README), re-checked offline by
`test/mainnet-run.test.ts`. No Policywright-authored contract was deployed
(rule 3b holds).

| Step                                                                                                | Outcome                   | Tx              | Fee charged (stroops) |
| --------------------------------------------------------------------------------------------------- | ------------------------- | --------------- | --------------------: |
| `account:create --wasm-hash 203e2970…` → `CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU` | SUCCESS                   | `26eab980…63fd` |             1,455,121 |
| `account:fund` 1 XLM                                                                                | SUCCESS                   | `e050f63e…f76b` |               380,910 |
| Owner pays 0.1 XLM through rule 0 (the recorded flow)                                               | SUCCESS                   | `5809617a…7747` |                15,058 |
| `install` the compose-only `pw:transfer` rule for the delegate, `--spending-limit-policy CDB2CVES…` | SUCCESS                   | `a75c1be7…5cdd` |             2,335,058 |
| `verify --spending-limit-policy CDB2CVES…`                                                          | 1 rule matches on-chain   | —               |                     — |
| Delegate pays 0.1 XLM through rule 1                                                                | SUCCESS                   | `d5619a76…b41c` |               152,902 |
| Delegate pays 0.05 XLM through rule 1 (cap 0.11 per 17,280 ledgers, 0.1 spent)                      | FAILED, `CDB2CVES…` #3221 | `ed163450…4094` |                17,773 |

- Total fees charged: 4,356,822 stroops (0.4356822 XLM). Every simulated fee
  was under the 1 XLM confirmation limit; the largest was the install at
  2,687,038.
- Keys: owner `GCTJ4C7GJQQOZAOW4BOLC3XYF66NWLMFTFKX6Y2LBX2VYZO6RWGACOTZ`
  (funded 8 XLM), delegate
  `GDVMI7OGGTXP7JC4FYJAJ6XXDF66T7RKR6MQGF6CAXR7TQ2KWZIPKWP3` (funded 3 XLM),
  both created for this run and held only in the gitignored `.env`.
- Confirmation: the maintainer delegated typing `mainnet` at each prompt on
  the condition that the simulated fee was under 1 XLM. An `expect` script did
  it and logged each decision in the `.txt` captures.
- RPC: `soroban-rpc.mainnet.stellar.gateway.fm` through
  `POLICYWRIGHT_MAINNET_RPC_URL` (§7.4). The first install attempt on the
  default RPC timed out in simulation and sent nothing.
- Two defects found on the way, both fixed before the install was re-run:
  `verify --network mainnet` passed a `--network mainnet` alias that
  stellar-cli does not define (`d79677d`), and install printed the testnet key
  name as its signer on mainnet (`a609a15`).
- The disclosures in §7.13 apply unchanged. SCF's answer to the 7 Dec
  amendment (§7.7 #1) is still pending.

### 7.15 FrequencyLimitPolicy error codes moved to 3930–3934 (Policywright 1.1.0, 2026-12-21)

- **Why.** OpenZeppelin PR
  [#928](https://github.com/OpenZeppelin/stellar-contracts/pull/928)
  (brozorec, merged 2026-10-07T08:48:43Z) added an error-code table to
  `Architecture.md`. It reserves 3900–3999 for third-party smart-account
  policies: "The library never allocates codes in 3900–3999; that block is
  reserved for smart-account policies built outside this repository"
  (`Architecture.md:261, :266` at `v0.8.0`; `:262, :268` at `v0.9.0-rc.1`).
  The `v0.7.3` tag (2026-10-20, cut from the `release-v0.7.3` branch) does
  not contain it. At `v0.9.0-rc.1` the block 3230–3239 is
  stock `SocialRecoveryError` (`Architecture.md:298`;
  `social_recovery.rs`, `NotInstalled = 3230` to `NotGuardian = 3234`), so
  our 3230–3234 had the same numbers as five of its errors. Re-checked
  through `gh api` on 2026-12-21.
- **Mapping.** Same names, same order, new numbers:

  | Error                      | 1.0.0 and earlier | 1.1.0 |
  | -------------------------- | ----------------: | ----: |
  | `SmartAccountNotInstalled` |              3230 |  3930 |
  | `CallLimitExceeded`        |              3231 |  3931 |
  | `InvalidWindowOrLimit`     |              3232 |  3932 |
  | `AlreadyInstalled`         |              3233 |  3933 |
  | `NoSignerAuthenticated`    |              3234 |  3934 |

  Nothing else in the contract changed. The crate
  (`contracts/frequency-limit-policy/src/lib.rs`) and the emitter template
  (`src/rust-policy.ts`) changed together; `test/rust-policy.test.ts` still
  finds them byte-identical. The 13 `should_panic` expectations in
  `frequency_limit.rs` and the account-level assertion in
  `policy_only_rule.rs` now expect 393x.

- **Build.** stellar-cli 27.1.0, rustc 1.97.1 (`contracts/rust-toolchain.toml`).
  Before the change, HEAD `01d5b64` rebuilt to the old `6d5e844e…cfcf`, so the
  toolchain matches the one that built `CASHG63R…`. The new source, built
  twice from clean directories, gives
  `e09619c63ed8c2357b639b3bd942b2ffc1b2a0f588e8da7553b5ae5376788e8a` both
  times. `stellar contract info interface` lists codes 3930–3934. The CI
  contracts job now asserts this hash: run
  [51788882040](https://github.com/NectarLabsio/policywright/actions/runs/51788882040)
  on `04a16bf` (2026-12-25) built `e09619c6…` with stellar-cli 27.1.0 and
  passed 28 + 1 + 2 + 3 Rust tests. The other two crates' sources are
  unchanged.
- **Deployment (testnet, 2026-12-21T03:18:01Z, `scripts/deploy-testnet.sh`).**
  **`CAY2EY4J6ZHWNFL5EBNROKBT4M2AQG2BMVYZBYWCOSYHOE47A2KMDU2Q`**: upload
  `833c028ab377a9e34a123a8ae66b68a3cb35b4244ec6709180e53e50f31051c9`, deploy
  `27ab3cd4a6894dddccd4437ac201244626a5ab232dbe0c1c22ec519d46f54c97`,
  on-chain sha256 = local (`evidence/EVIDENCE.md`). It is the new
  `DEFAULT_FREQUENCY_POLICY` (`src/cli-env.ts`).
- **What keeps the old codes.** Instances deployed before 1.1.0 keep the old
  numbers. `CASHG63R…VWLX` (wasm `6d5e844e…`) returns 3230–3234.
  `CAHJ2VL7…6FTH` (wasm `45c946eb…`, §7.12) and the Tranche 1
  `CDSVPSTS…2ZPP` (wasm `42227f2b…`) return 3230–3233: they lack the signer
  check and so have no `NoSignerAuthenticated` (read with `stellar contract
info interface`, 2026-12-21). On `CA5PHZEK…WZ4D`, rules 1 and 2 use
  `CAHJ2VL7…` and rule 6 uses `CASHG63R…`; rules 0 and 4 carry no
  FrequencyLimitPolicy. None was changed. Every capture, walkthrough result, test over a capture
  (`test/prove.test.ts`, `test/walkthroughs.test.ts`) and recording made
  before 2026-12-21 shows the old numbers, and they stay as recorded. No
  on-chain refusal with a 393x code has been produced yet.
- **Mainnet.** Unaffected. The D3.4 rule (§7.14) composes only stock
  `spending_limit`; no Policywright-authored contract is on mainnet.
- **Wording in the contract.** The doc comment on the error enum, which is
  compiled into the contract spec, says "OpenZeppelin `stellar-accounts`
  reserves 3900-3999". The reservation is in the `stellar-contracts`
  repository's `Architecture.md`, which assigns `stellar-accounts` 3000–3299
  and the 3900 block to policies built outside the repository. Left as is
  to keep the deployed hash; to be corrected with the next source change.

---

## Changelog

| Date       | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-25 | §7.7: re-checked #2. Still no maintainer reply; #1016's one comment is from a third party (neweraXX, 2026-12-23) reporting an implementation of the proposed guard, whose ten linked testnet transactions resolve with the reported outcomes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-21 | §7.15: FrequencyLimitPolicy error codes moved from 3230–3234 to 3930–3934, the block OpenZeppelin reserves for third-party policies (#928; 3230–3239 is `SocialRecoveryError` at v0.9.0-rc.1). Wasm `e09619c6…`, deployed to testnet as `CAY2EY4J…DU2Q`, the new default (Policywright 1.1.0). §7.7 #2 re-checked: no maintainer reply; #1028 cross-references #1016. §7.12: #858 comment count corrected. Stellar Docs PR #3291 closed unmerged on 2026-12-15 (scope: third-party content).                                                                                                                                                                                                                         |
| 2026-12-10 | §7.7 #3 resolved: `policywright@1.0.0` published to npm by the maintainer from tag `v1.0.0` (`6196b7f`, CI 48524676774 green); registry shasum equals the tagged dry run. GitHub Release v1.0.0 published. Stellar Docs PR #3291 gained an npm install commit (`7d7b0dd`).                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-10 | §7.14: **D3.4 run on mainnet.** Account `CBWOI25D…` from OZ wasm `203e2970…`, rule `pw:transfer` installed against stock `spending_limit` `CDB2CVES…` (`a75c1be7…`), verify matched, delegate in scope SUCCESS, over cap FAILED with #3221. §7.4: `POLICYWRIGHT_MAINNET_RPC_URL`; the default mainnet RPC timed out. §7.7 #6 run.                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-10 | §7.7 #4 resolved: docs live at `nectarlabs.io/policywright/` through a routing rule on Vercel project `nectar-app`. Private vulnerability reporting enabled on the repository. Stellar Docs PR opened (stellar/stellar-docs#3291).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-10 | §7.7: re-checked the external clocks. Still open: SCF answer; OZ replies; npm unpublished (dry run clean, tarball checked under `npx`); docs site not deployed at `nectarlabs.io/policywright/` (404), with the old build still at `policywright-docs.vercel.app`; mainnet run not started.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-08 | §7.13: **D3.4 PATH DECISION** recorded: compose against the Stellar Smart Account Kit's deployments of OpenZeppelin source (account wasm `203e2970…` @ v0.7.3, stock `spending_limit` `CDB2CVES…` @ v0.8.0), both rebuilt byte for byte; testnet rehearsal of the full flow (install SUCCESS, over-cap #3221). §7.6: `unverified/sak-*` source identified. §7.7: OZ posts made (#858 comment, #1016); CI run 48006367134 on `e4780d7`. §7.8: mainnet deploy fee measured by simulation.                                                                                                                                                                                                                              |
| 2026-12-08 | §7.12: rule 5 (pre-fix policy) admitted an outsider's unsigned collateral withdrawal on-chain (`07304451…`); rules 3 and 5 removed (`a6196a8a…`, `90e1554a…`). §7.6: registry `unverified/sak-account` wasm (same unidentified author), no OZ account wasm. §7.5: mainnet USDC SAC derived and read. §7.7 #6: D3.4 prepared to the decision (gated mainnet install, `--compose-only`).                                                                                                                                                                                                                                                                                                                               |
| 2026-12-08 | §7.12: generated FrequencyLimitPolicy ignored `authenticated_signers`, so a rule whose only policy it is admitted unsigned calls. Fixed (#3234 `NoSignerAuthenticated`), wasm `6d5e844e…`, redeployed as `CASHG63R…VWLX`. Upstream context: OZ #975/#998 (warning and test harness, v0.9.0-rc.1), #858 (frequency_limit proposal), #1008 `recipient_guard`; Discussions disabled on the OZ repo.                                                                                                                                                                                                                                                                                                                     |
| 2026-12-08 | §7.11: three walkthroughs executed on testnet (rules 2-5 on `CA5PHZEK…WZ4D`). Soroswap router and Blend pool auth read from source at pinned commits. Shown on-chain: a Blend `claim` rule admits a collateral withdrawal to the delegate through `submit`, a claim to the delegate, a merchant payee other than the merchant, and an unobserved swap route with zero minimum output. Emitted `target` corrected to stellar-accounts v0.7.3 (`252b35fe…`, `mod.rs:239-249`).                                                                                                                                                                                                                                         |
| 2026-12-08 | §7.10: on-chain enforcement proven on testnet through smart account `CA5PHZEK…WZ4D`. A synthesized rule installed with a separate delegate signer: in-scope transfer SUCCESS; over-cap (#3221), out-of-scope contract (#3002), non-`transfer` function (#3223) and over-frequency (#3231) FAILED on-chain, each with its rejecting contract decoded from diagnostic events. New testnet IDs: `spending_limit` wrapper `CD7YKYHD…`, PWT SAC `CDAWH4G7…`.                                                                                                                                                                                                                                                              |
| 2026-12-08 | Gate 7 added (Tranche 3 re-verification): version table and decisions; `stellar-accounts` upgraded 0.7.2→0.7.3 for GHSA-jpg9-m7w4-c7wc (policies/ byte-identical; FrequencyLimitPolicy wasm now `45c946eb…`, redeployed to testnet as `CAHJ2VL7…6FTH`); Agent Skills format; mainnet RPC list and retention; Circle USDC issuer pinned; OZ mainnet deployments surveyed → **D3.4 BLOCKER** (no OZ-deployed policy); external-clock register; expired D2.5 rules.                                                                                                                                                                                                                                                     |
| 2026-09-16 | D2.5: oz-smart-account + spending-limit-policy crates; CLI `account:create` / `install` / live `verify --smart-account`; testnet smart account `CAXBVHXP…` with three installed generated rules (FrequencyLimitPolicy ×2 + spending_limit wrapper); Delegated AuthPayload local-signer path documented.                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-09-16 | Gate 5 added (MCP SDK 1.30.0 + Claude Desktop/Code stdio registration; Agent Skills format moved to platform.claude.com/agentskills.io; stellar-wallets-kit 2.6.0 Freighter `signAuthEntry` supported; OZ v0.7.2 create/add_context_rule/add_policy re-check; RPC retention expiry for T1 tx hashes; policy contract still live; stellar-cli latest is v28.0.0 while repo pin stays 27.1.0). Phase 0 audit: [t2-state-audit.md](t2-state-audit.md), [RECONCILIATION-T2.md](RECONCILIATION-T2.md).                                                                                                                                                                                                                    |
| 2026-08-03 | File created (toolchain, OZ trait/ContextRule/limits/stock policies, fixture audit). Restructured same day around the four pre-flight gates; added stellar-cli 26.0.0→27.1.0 upgrade, `--verifiable` finding, `wasm32v1-none`, live-chain captures (protocol 27 event shapes, fee-bump, Blend claim, Soroswap swap), swap-venue verification (Comet + Soroswap with on-chain liquidity), and version pins.                                                                                                                                                                                                                                                                                                           |
| 2026-08-03 | D1.2 session: added §2.5 — `add_context_rule` install surface, one-`Context`-per-`require_auth` at `__check_auth` (nested transfers need their own rule; that is where `spending_limit` composes), no rule auto-discovery, ≥1 signer-or-policy per rule, `spending_limit` install guards (`OnlyCallContractAllowed`/`InvalidLimitOrPeriod`/`AlreadyInstalled`) and the non-empty-signers requirement in `enforce`. Verified against a fresh v0.7.2 clone (same commit `a9c4216…`).                                                                                                                                                                                                                                   |
| 2026-08-03 | D1.1 session: pinned `@stellar/stellar-sdk` exact `15.1.0`; verified `createdAt` is a JSON string the SDK passes through untyped-correctly; verified SDK parses the protocol-27 `events` field; recorded the complete CAP-67 unified SAC event schemas (mint has NO admin topic; sep0011 string is never a strkey); captured and documented the raw `simulateTransaction` result shape (§3.6, committed fixture); retention re-check for the two flow hashes (still live, ≈4–6 h left).                                                                                                                                                                                                                              |
| 2026-08-03 | D1.3 session: added §1.4 (soroban-sdk 26.1.0 declares rust-version 1.91.0 → rustc ≥ 1.92 required alongside §1.3's ==1.91.0 rejection; toolchain pinned 1.97.1; upstream `ed25519-dalek >=2.0.0` range resolves to a 3.0.0 that breaks soroban-env-host 26.1.3 testutils — locked to 2.2.0; `stellar-accounts` published on crates.io through 0.7.2), §1.5 (exact build command; two clean builds reproduce SHA-256 `42227f2b…6eed`), §1.6 (upload/deploy/fetch CLI surface: wasm hash & contract id on stdout, submitted-tx explorer links on stderr, `STELLAR_ACCOUNT` accepts a raw secret, `--network` vs `STELLAR_RPC_URL` exclusivity plus the cwd-`.env` dotenv pitfall, `contract fetch` for on-chain wasm). |
