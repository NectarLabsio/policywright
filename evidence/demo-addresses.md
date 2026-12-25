# Demo addresses (D2.5)

See also [EVIDENCE.md](./EVIDENCE.md).

- **Smart account:** `CAXBVHXP4QCWFNWW223JC6DAZHRXDUS5NDRSZMFSEYKCX4C3C5U4ERXT` (deploy tx `8beb1d4cb94b40a318326c0b056509177ff7c4de33caf7ac28c2ed01c652ac32`, 2026-09-16)
- **Spending-limit policy:** `CC4KFQ7SIFVW45FDZ6NSKB4NETCE25CDLXIWK2GTQRT52KZUQESVTFTM` (2026-09-16)
- **Installed rules:** `pw:swap`, `pw:harvest`, `pw:xfer:native` (FrequencyLimitPolicy + spending_limit) — live verify green on 2026-09-16; all three expired at ledgers 5231400–5231427 (FACTS.md §7.9)

# Enforcement proof (Tranche 3, testnet, 2026-12-07)

- **Smart account (stellar-accounts 0.7.3):** `CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D` (deploy tx `f46395066af2d27592075e9f13f6e7ebad2f5a2912b414e9103821bad1a432be`)
- **Spending-limit wrapper (0.7.3):** `CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA`
- **FrequencyLimitPolicy (0.7.3, wasm `45c946eb…`, on rules 1 and 2; rules 3 and 5 removed 2026-12-07):** `CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH`. It admits unsigned calls on a rule where it is the only policy (FACTS §7.12); rules 1 and 2 also carry `spending_limit`, which refuses them.
- **FrequencyLimitPolicy (0.7.3 with the authenticated-signer check, wasm `6d5e844e…`, errors 3230–3234, the default until Policywright 1.1.0; on rule 6):** `CASHG63RQLMP436SKVSXSAKMRU2OQQN4ZBVYGSMFCKESOQKXMJBOVWLX`
- **FrequencyLimitPolicy (1.1.0: same contract, errors 3930–3934, wasm `e09619c6…`, deployed 2026-12-21, the current default; no rule uses it yet):** `CAY2EY4J6ZHWNFL5EBNROKBT4M2AQG2BMVYZBYWCOSYHOE47A2KMDU2Q`
- **Installed rule:** 1 `pw:transfer` (delegate `GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ`); outcomes in [examples/live/2026-12-08/prove/](../examples/live/2026-12-08/prove/README.md)
