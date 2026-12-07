/**
 * Network-free tests for the Delegated(G) signer helpers and the `prove`
 * rejection decoder, run against the committed 2026-12-08 testnet captures
 * (examples/live/2026-12-08/prove/).
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Address, Keypair, scValToNative, xdr } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { firstContractError, type ProveCapture } from '../src/install/prove.js';
import {
  buildAuthDigest,
  buildAuthPayload,
  mergeTransactionData,
} from '../src/install/sign-delegated.js';

const DIR = 'examples/live/2026-12-08/prove';
const SMART_ACCOUNT = 'CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D';
const SPENDING_LIMIT = 'CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA';
const FREQUENCY = 'CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH';

function capture(name: string): ProveCapture {
  return JSON.parse(readFileSync(`${DIR}/${name}.json`, 'utf8')) as ProveCapture;
}

function events(c: ProveCapture): string[] {
  const raw = JSON.parse(c.raw) as { diagnosticEventsXdr?: string[]; events?: string[] };
  return c.status === 'FAILED' ? (raw.diagnosticEventsXdr ?? []) : (raw.events ?? []);
}

describe('prove captures: who rejected each call', () => {
  // Codes: stellar-accounts 0.7.3 smart_account/mod.rs:541-551 and
  // policies/spending_limit.rs:126-134; contracts/frequency-limit-policy lib.rs:117-119.
  it.each([
    ['b-over-cap', 'FAILED', SPENDING_LIMIT, 3221], // SpendingLimitExceeded
    ['c-out-of-scope', 'FAILED', SMART_ACCOUNT, 3002], // UnvalidatedContext
    ['e-unseen-function', 'FAILED', SPENDING_LIMIT, 3223], // NotAllowed (not `transfer`)
    ['d2-over-frequency', 'FAILED', FREQUENCY, 3231], // CallLimitExceeded
    ['c2-wrong-rule', 'REJECTED_IN_SIMULATION', SMART_ACCOUNT, 3002], // UnvalidatedContext
  ])('%s → %s by %s #%i', (name, status, contract, code) => {
    const c = capture(name);
    expect(c.status).toBe(status);
    expect(c.asExpected).toBe(true);
    expect(firstContractError(events(c))).toEqual({ contract, code });
    expect(c.rejection).toEqual({ contract, code });
  });

  it.each(['00-owner-outflow', 'a-in-scope', 'd1-second-call'])('%s succeeded', (name) => {
    const c = capture(name);
    expect(c.status).toBe('SUCCESS');
    expect(c.asExpected).toBe(true);
    // 00 and a were captured before `rejection` existed (README); absent ≡ none.
    expect(c.rejection ?? null).toBeNull();
    expect(c.txHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('the delegate signs every proof call; the owner signs the recorded outflow', () => {
    const delegate = 'GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ';
    for (const name of ['a-in-scope', 'b-over-cap', 'c-out-of-scope', 'd2-over-frequency']) {
      expect(capture(name).signer).toBe(delegate);
      expect(capture(name).contextRuleIds).toEqual([1]);
    }
    expect(capture('00-owner-outflow').contextRuleIds).toEqual([0]);
  });
});

describe('Delegated(G) auth helpers', () => {
  it('auth digest = sha256(signature_payload ‖ XDR(Vec<u32> rule ids))', () => {
    const payload = Buffer.alloc(32, 7);
    const ids = xdr.ScVal.scvVec([xdr.ScVal.scvU32(1), xdr.ScVal.scvU32(4)]).toXDR();
    const expected = createHash('sha256')
      .update(Buffer.concat([payload, ids]))
      .digest();
    expect(buildAuthDigest(payload, [1, 4]).equals(expected)).toBe(true);
    expect(buildAuthDigest(payload, [4, 1]).equals(expected)).toBe(false);
  });

  it('AuthPayload carries the rule ids and one Delegated signer with empty bytes', () => {
    const g = Keypair.random().publicKey();
    const native = scValToNative(buildAuthPayload(g, [2])) as {
      context_rule_ids: number[];
      signers: Record<string, Buffer>;
    };
    expect(native.context_rule_ids).toEqual([2]);
    const keys = buildAuthPayload(g, [2])
      .map()!
      .find((e) => e.key().sym().toString() === 'signers')!
      .val()
      .map()!;
    expect(keys).toHaveLength(1);
    const signerKey = keys[0]!.key().vec()!;
    expect(signerKey[0]!.sym().toString()).toBe('Delegated');
    expect(Address.fromScVal(signerKey[1]!).toString()).toBe(g);
    expect(keys[0]!.val().bytes().length).toBe(0);
  });

  it('an empty signer set keeps the rule ids and carries no signer', () => {
    const payload = buildAuthPayload(null, [5]);
    const entries = payload.map()!;
    const ids = entries.find((e) => e.key().sym().toString() === 'context_rule_ids')!;
    expect(scValToNative(ids.val())).toEqual([5]);
    const signers = entries.find((e) => e.key().sym().toString() === 'signers')!;
    expect(signers.val().map()).toHaveLength(0);
  });
});

describe('mergeTransactionData (submit-on-reject footprint)', () => {
  const key = (n: number) =>
    xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: Address.fromString(SMART_ACCOUNT).toScAddress(),
        key: xdr.ScVal.scvU32(n),
        durability: xdr.ContractDataDurability.persistent(),
      }),
    );
  const data = (ro: number[], rw: number[], instructions: number, fee: number) =>
    new xdr.SorobanTransactionData({
      ext: new xdr.SorobanTransactionDataExt(0),
      resources: new xdr.SorobanResources({
        footprint: new xdr.LedgerFootprint({ readOnly: ro.map(key), readWrite: rw.map(key) }),
        instructions,
        diskReadBytes: 100,
        writeBytes: 10,
      }),
      resourceFee: xdr.Int64.fromString(String(fee)),
    });
  const ids = (keys: xdr.LedgerKey[]) =>
    keys.map((k) => k.contractData().key().u32()).sort((a, b) => a - b);

  it('unions footprints, promotes keys written anywhere, sums resources, doubles the fee', () => {
    const merged = mergeTransactionData(
      [data([1, 2], [3], 1000, 50), data([2, 3], [4], 500, 30)],
      [key(5)],
    );
    const res = merged.resources();
    expect(ids(res.footprint().readWrite())).toEqual([3, 4, 5]);
    expect(ids(res.footprint().readOnly())).toEqual([1, 2]);
    expect(res.instructions()).toBe(1500);
    expect(res.diskReadBytes()).toBe(200);
    expect(res.writeBytes()).toBe(20);
    expect(merged.resourceFee().toString()).toBe('160');
  });

  it('the merged footprint of a real rejected call covers its template', () => {
    const template = xdr.SorobanTransactionData.fromXDR(
      capture('a-in-scope').transactionData!,
      'base64',
    );
    const submitted = xdr.SorobanTransactionData.fromXDR(
      capture('b-over-cap').transactionData!,
      'base64',
    );
    const all = (d: xdr.SorobanTransactionData) =>
      new Set(
        [...d.resources().footprint().readOnly(), ...d.resources().footprint().readWrite()].map(
          (k) => k.toXDR('base64'),
        ),
      );
    const submittedKeys = all(submitted);
    for (const k of all(template)) expect(submittedKeys.has(k)).toBe(true);
  });
});
