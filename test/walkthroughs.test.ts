/**
 * Network-free checks of the committed walkthrough captures
 * (examples/live/2026-12-08/{subscription,soroswap,blend}/): who signed each
 * call, which rule ids it cited, the outcome, the contract and error code of
 * each rejection, and, for the calls that moved value, the transfer events in
 * the on-chain result meta.
 */

import { readFileSync } from 'node:fs';
import { StrKey, scValToNative, xdr } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { firstContractError, type ProveCapture } from '../src/install/prove.js';

const BASE = 'examples/live/2026-12-08';
const SMART_ACCOUNT = 'CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D';
const FREQUENCY = 'CAHJ2VL7WXH7LPX6YM7KFZ7TPLJQUNDXROHZIBQXQBEFSYOU6KNP6FTH';
const SPENDING_LIMIT = 'CD7YKYHDTNLDNQXITEYMECZN7C5THXIJNAJ6NYYTY3OGG2MELFGWHHRA';
const OWNER = 'GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W';
const DELEGATE = 'GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ';
const MERCHANT = 'GB6MNCE6T2DR2AYKSBTEI53TKTAEU5XIJ2S3HYP35EDMVO4UVS6SUVJL';
const XLM = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
const PWT = 'CDAWH4G7EXIMH5D3INO3DBXYBAQCWW6NXQ3OFVLR66XMQRAR3TFI2S42';
const BLND = 'CB22KRA3YZVCNCQI64JQ5WE7UY2VAV7WFLK6A2JN3HEX56T2EDAFO7QF';
const POOL = 'CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF';
const BACKSTOP = 'CBDVWXT433PRVTUNM56C3JREF3HIZHRBA64NB2C3B2UNCKIS65ZYCLZA';

function capture(path: string): ProveCapture {
  return JSON.parse(readFileSync(`${BASE}/${path}.json`, 'utf8')) as ProveCapture;
}

function rawOf(c: ProveCapture): {
  diagnosticEventsXdr?: string[];
  events?: string[];
  resultMetaXdr?: string;
} {
  return JSON.parse(c.raw) as ReturnType<typeof rawOf>;
}

/**
 * `token from -> to amount` for every SEP-41 `transfer` event in the result
 * meta, and `token from -> burn amount` for a `burn` (a Stellar Asset Contract
 * paying the asset's issuer emits `burn`, not `transfer`).
 */
function transfers(c: ProveCapture): string[] {
  const metaXdr = rawOf(c).resultMetaXdr;
  if (metaXdr === undefined) return [];
  const meta = xdr.TransactionMeta.fromXDR(metaXdr, 'base64');
  const contractEvents: xdr.ContractEvent[] =
    meta.switch() === 4
      ? meta
          .v4()
          .operations()
          .flatMap((op) => op.events())
      : (meta.v3().sorobanMeta()?.events() ?? []);
  const out: string[] = [];
  for (const event of contractEvents) {
    const body = event.body().v0();
    const topics = body.topics().map((t) => scValToNative(t) as unknown);
    if (topics[0] !== 'transfer' && topics[0] !== 'burn') continue;
    const id = event.contractId();
    const token =
      id === null ? '?' : StrKey.encodeContract(Buffer.from(id as unknown as Uint8Array));
    const amount = String(scValToNative(body.data()) as bigint);
    const to = topics[0] === 'burn' ? 'burn' : String(topics[2]);
    out.push(`${token} ${String(topics[1])} -> ${to} ${amount}`);
  }
  return out;
}

function expectRejected(c: ProveCapture, contract: string, code: number): void {
  expect(c.status).toBe('FAILED');
  expect(c.asExpected).toBe(true);
  expect(firstContractError(rawOf(c).diagnosticEventsXdr ?? [])).toEqual({ contract, code });
  expect(c.rejection).toEqual({ contract, code });
}

function expectSucceeded(c: ProveCapture): void {
  expect(c.status).toBe('SUCCESS');
  expect(c.asExpected).toBe(true);
  expect(c.rejection).toBeNull();
  expect(c.txHash).toMatch(/^[0-9a-f]{64}$/);
}

describe('SEP-41 subscription (rule 2, merchant signer)', () => {
  const s = (name: string) => capture(`subscription/${name}`);

  it('the owner made the recorded payment through rule 0', () => {
    const c = s('00-owner-payment');
    expectSucceeded(c);
    expect(c.signer).toBe(OWNER);
    expect(c.contextRuleIds).toEqual([0]);
    expect(transfers(c)).toEqual([`${PWT} ${SMART_ACCOUNT} -> ${MERCHANT} 10000000`]);
  });

  it('every merchant call cites rule 2 only', () => {
    for (const name of [
      'a-first-pull',
      'b-second-pull-same-period',
      'c-over-cap',
      'd-pull-to-other-recipient',
      'e-other-token',
    ]) {
      expect(s(name).signer).toBe(MERCHANT);
      expect(s(name).contextRuleIds).toEqual([2]);
    }
  });

  it('(a) the first pull of the period succeeds', () => {
    const c = s('a-first-pull');
    expectSucceeded(c);
    expect(transfers(c)).toEqual([`${PWT} ${SMART_ACCOUNT} -> ${MERCHANT} 10000000`]);
  });

  it('(b) a second pull in the same period is rejected by the frequency policy', () => {
    expectRejected(s('b-second-pull-same-period'), FREQUENCY, 3231);
  });

  it('(c) next window, over the 1.1 PWT cap (1 + 0.2): rejected by spending_limit', () => {
    expectRejected(s('c-over-cap'), SPENDING_LIMIT, 3221);
  });

  it('(d) a pull to an address other than the merchant succeeds: no recipient check', () => {
    const c = s('d-pull-to-other-recipient');
    expectSucceeded(c);
    // The recipient was the owner key, PWT's issuer, so the SAC burned the amount.
    expect(transfers(c)).toEqual([`${PWT} ${SMART_ACCOUNT} -> burn 500000`]);
  });

  it('(e) the merchant cannot move another token: the account finds no matching rule', () => {
    expectRejected(s('e-other-token'), SMART_ACCOUNT, 3002);
  });
});

describe('bounded Soroswap delegation (rules 3 router + 4 XLM, delegate signer)', () => {
  const s = (name: string) => capture(`soroswap/${name}`);

  it('the owner swapped through rule 0 for both auth contexts', () => {
    const c = s('00-owner-swap');
    expectSucceeded(c);
    expect(c.signer).toBe(OWNER);
    expect(c.contextRuleIds).toEqual([0, 0]);
  });

  it('every delegate swap cites [3, 4]: router context, then the XLM transfer', () => {
    for (const name of ['a-in-scope', 'b-over-cap', 'd-unobserved-route', 'e-over-frequency']) {
      expect(s(name).signer).toBe(DELEGATE);
      expect(s(name).contextRuleIds).toEqual([3, 4]);
    }
  });

  it('(a) an in-scope swap succeeds and pays the account, not the delegate', () => {
    const c = s('a-in-scope');
    expectSucceeded(c);
    const moves = transfers(c);
    expect(moves[0]).toMatch(new RegExp(`^${XLM} ${SMART_ACCOUNT} -> C[A-Z2-7]{55} 10000000$`));
    expect(moves.at(-1)).toMatch(new RegExp(` -> ${SMART_ACCOUNT} \\d+$`));
    expect(moves.join('\n')).not.toContain(DELEGATE);
  });

  it('(b) a swap over the XLM cap is rejected by spending_limit', () => {
    expectRejected(s('b-over-cap'), SPENDING_LIMIT, 3221);
  });

  it('(d) a route through an unobserved token is permitted on-chain', () => {
    const c = s('d-unobserved-route');
    expectSucceeded(c);
    expect(transfers(c).at(-1)).toMatch(
      new RegExp(`^${BLND} C[A-Z2-7]{55} -> ${SMART_ACCOUNT} \\d+$`),
    );
  });

  it('(e) a third swap within the hour is rejected by the frequency policy', () => {
    expectRejected(s('e-over-frequency'), FREQUENCY, 3231);
  });
});

describe('Blend yield claim (rule 5, delegate signer)', () => {
  const s = (name: string) => capture(`blend/${name}`);

  it('the owner claimed through rule 0', () => {
    const c = s('00-owner-claim');
    expectSucceeded(c);
    expect(c.signer).toBe(OWNER);
    expect(c.contextRuleIds).toEqual([0]);
    expect(transfers(c)).toEqual([`${BLND} ${BACKSTOP} -> ${SMART_ACCOUNT} 5`]);
  });

  it('every delegate call cites rule 5 only', () => {
    for (const name of [
      'a-claim-to-account',
      'b-claim-to-delegate',
      'c-withdraw-to-delegate',
      'd-over-frequency',
    ]) {
      expect(s(name).signer).toBe(DELEGATE);
      expect(s(name).contextRuleIds).toEqual([5]);
    }
  });

  it('(a) a claim to the account succeeds', () => {
    const c = s('a-claim-to-account');
    expectSucceeded(c);
    expect(transfers(c)).toEqual([`${BLND} ${BACKSTOP} -> ${SMART_ACCOUNT} 25`]);
  });

  it('(b) a claim redirected to the delegate succeeds: emissions leave to the delegate', () => {
    const c = s('b-claim-to-delegate');
    expectSucceeded(c);
    expect(transfers(c)).toEqual([`${BLND} ${BACKSTOP} -> ${DELEGATE} 2`]);
  });

  it('(c) the claim rule also admits submit: 1 XLM of collateral withdrawn to the delegate', () => {
    const c = s('c-withdraw-to-delegate');
    expectSucceeded(c);
    expect(transfers(c)).toEqual([`${XLM} ${POOL} -> ${DELEGATE} 10000000`]);
  });

  it('(d) a fourth call within the hour is rejected by the frequency policy', () => {
    expectRejected(s('d-over-frequency'), FREQUENCY, 3231);
  });
});

describe('empty signer set: policies must refuse a call no rule signer authenticated', () => {
  const s = (name: string) => capture(`empty-signer-set/${name}`);
  const OUTSIDER = 'GCMN3BBD5NKLZ2MWCO4CKGUQCINAVW3VO7HELLKLVTZEPEBRSSVQYBPU';
  const FIXED_FREQUENCY = 'CASHG63RQLMP436SKVSXSAKMRU2OQQN4ZBVYGSMFCKESOQKXMJBOVWLX';

  it('unsigned calls carry no signer; an outside key only pays the fee', () => {
    for (const name of [
      'a-rule2-spending-limit',
      'b-rule5-unsigned-withdraw',
      'd-rule6-unsigned-withdraw',
    ]) {
      expect(s(name).signer).toBeNull();
      expect(s(name).feePayer).toBe(OUTSIDER);
    }
  });

  it('(a) rule 2: stock spending_limit refuses the empty signer set', () => {
    expectRejected(s('a-rule2-spending-limit'), SPENDING_LIMIT, 3223);
  });

  it('(b) rule 5 (pre-fix policy): an outside key withdrew collateral with no signer', () => {
    const b = s('b-rule5-unsigned-withdraw');
    expectSucceeded(b);
    expect(b.contextRuleIds).toEqual([5]);
    expect(transfers(b)).toEqual([`${XLM} ${POOL} -> ${OUTSIDER} 5000000`]);
  });

  it('the owner then removed rules 3 and 5, which pointed at the pre-fix policy', () => {
    for (const n of [3, 5]) {
      const r = s(`remove-rule-${n}`);
      expectSucceeded(r);
      expect(r.contextRuleIds).toEqual([0]);
      expect(r.call.fnArgs).toEqual(['remove_context_rule', '--context_rule_id', String(n)]);
    }
  });

  it('(c) rule 6 (fixed policy): the delegate-signed claim succeeds', () => {
    const c = s('c-rule6-delegate-claim');
    expectSucceeded(c);
    expect(c.signer).toBe(DELEGATE);
    expect(c.contextRuleIds).toEqual([6]);
  });

  it('(d) rule 6 (fixed policy): an unsigned withdrawal is refused with #3234', () => {
    expectRejected(s('d-rule6-unsigned-withdraw'), FIXED_FREQUENCY, 3234);
  });
});
