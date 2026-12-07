# Live verify, 2026-12-08 — expired rules

Read-only `verify` against the D2.5 testnet smart account
`CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT`, same command both
times:

```sh
npm run cli -- verify --context-rule examples/live/context-rule.json \
  --smart-account CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT \
  --network testnet \
  --spending-limit-policy CC4KFQ7SIFVW45FDZ6NSKB4NETCE25CDLXIWK2GTQRT52KZUQESVTFTM
```

- `verify-before-expiry-fix.txt` — code before the fix: `verify ok`, exit 0.
- `verify-after-expiry-fix.txt` — with the fix: exit 1; each rule expired at
  ledger 5231400–5231427 while the chain was at 6129209.

The rules were installed 2026-09-16 and lapsed; OZ skips a rule once
`valid_until < current ledger` (stellar-accounts 0.7.2
`smart_account/storage.rs:281-282`), so they authorize nothing today.
