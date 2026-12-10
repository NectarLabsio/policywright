# Walkthroughs

Three flows, each executed end to end on testnet on 2026-12-07 (UTC):

1. record a real transaction;
2. synthesize a rule from it, and dry-run the rule;
3. install the rule on an OpenZeppelin smart account for a second key;
4. test on-chain what that key can and cannot do.

Every outcome below comes from a committed capture, and
[`test/walkthroughs.test.ts`](../../test/walkthroughs.test.ts) re-decodes them.

| Walkthrough                                                   | Enforced on-chain                                              | Not enforced (shown on-chain)                                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| [SEP-41 subscription](sep41-subscription.md)                  | one pull per period (#3231), amount cap (#3221), token (#3002) | the payee: the merchant key paid an address other than the merchant                                        |
| [Bounded Soroswap delegation](soroswap-bounded-delegation.md) | XLM cap (#3221), frequency (#3231)                             | swap route (an unobserved token was bought), minimum output (0 accepted)                                   |
| [Blend yield claim](blend-yield-claim.md)                     | frequency (#3231)                                              | reward recipient (claim to the delegate), function (collateral withdrawn to the delegate through `submit`) |

The right column lists the open items in
[THREAT-MODEL.md](../THREAT-MODEL.md), TM-2 and TM-3. The Blend result means
a rule on a lending pool must not be given to a key you do not trust. Stock
`stellar-accounts` 0.7.3 has no policy that checks function names or
recipient arguments, and Policywright does not generate one yet.

All three run on one smart account,
`CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D`. Its rules:

| Id  | Rule                    | Signer                   | Policies                            | Source                                                              |
| --- | ----------------------- | ------------------------ | ----------------------------------- | ------------------------------------------------------------------- |
| 0   | `Default`               | owner `GATUKCIM…KS3W`    | none                                | `account:create`                                                    |
| 1   | `pw:transfer` (XLM)     | delegate `GCXAF7QJ…ZYFQ` | frequency ≤ 2 / 3600 s, cap 2.2 XLM | [enforcement proof](../../examples/live/2026-12-08/prove/README.md) |
| 2   | `pw:transfer` (PWT)     | merchant `GB6MNCE6…UVJL` | frequency ≤ 1 / 600 s, cap 1.1 PWT  | subscription                                                        |
| 3   | `pw:swap` (router)      | delegate                 | frequency ≤ 2 / 3600 s              | Soroswap; **removed** (`a6196a8a…`)                                 |
| 4   | `pw:xfer:native` (XLM)  | delegate                 | cap 2.2 XLM                         | Soroswap                                                            |
| 5   | `pw:claim` (Blend pool) | delegate                 | frequency ≤ 3 / 3600 s              | Blend; **removed** (`90e1554a…`)                                    |
| 6   | `pw:claim` (Blend pool) | delegate                 | fixed frequency policy `CASHG63R…`  | [TM-10 fix](../THREAT-MODEL.md)                                     |

Each call cites its rule ids explicitly (`--rule-ids`), one per auth context,
so the rules do not interfere with each other.

Rules 1, 2, 3 and 5 were installed with the first FrequencyLimitPolicy
instance, `CAHJ2VL7…`. That version admitted calls no rule signer
authorized, on rules where it was the only policy (THREAT-MODEL TM-10). On
rule 5 an outside key withdrew collateral that way (`07304451…`). The fixed
policy refuses it on rule 6 (#3234). Rules 3 and 5 were then removed. The
walkthrough results below stand: every call in them was signed by the rule's
signer.

Recordings (made 2026-12-10, silent; narration text with timecodes in
[`evidence/demo/d3.1-narration.txt`](../../evidence/demo/d3.1-narration.txt)):
[SEP-41 subscription](../../evidence/demo/d3.1-1-sep41-subscription.mp4) (3:49),
[bounded Soroswap delegation](../../evidence/demo/d3.1-2-soroswap-bounded-delegation.mp4) (3:44),
[Blend yield claim](../../evidence/demo/d3.1-3-blend-yield-claim.mp4) (3:33). How they were made:
[`evidence/demo/README.md`](../../evidence/demo/README.md).
