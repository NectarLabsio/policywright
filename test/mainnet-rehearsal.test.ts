/**
 * Network-free checks of the D3.4 testnet rehearsal
 * (examples/live/2026-12-08/mainnet-rehearsal/): the same commands and the
 * same OpenZeppelin wasms as the planned mainnet run (account wasm 203e2970,
 * stock v0.8.0 spending_limit wasm 9bc17db0), on testnet.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type AccountInstanceResult, deriveContractId } from '../src/account/create.js';
import type { FundResult } from '../src/account/fund.js';
import { firstContractError, type ProveCapture } from '../src/install/prove.js';
import { rawOf, transfers } from './capture-helpers.js';

const BASE = 'examples/live/2026-12-08/mainnet-rehearsal';
const SA = 'CBFAS2ZROJOXOAYD3UCJWNS5FSVU7PDC2NCPVZDRMKTZFM4PZH75E6Y7';
const OWNER = 'GATUKCIMLZTQHNW3IFRNJWJZ5YDT5S2VFSTYMW3EXCKNPYVAYQCKKS3W';
const DELEGATE = 'GCXAF7QJDM36X6JVO6VF25S66D6RJDQ7OLZLYURHEBHJKU3PYLX3ZYFQ';
const XLM = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
const OZ_SPENDING_LIMIT_080 = 'CC3CEYQAP6NPNFIYSWL5MVZRCPJZGWX4XO7WDEJOUVGO2FZX5OONYPA5';

function json<T>(name: string): T {
  return JSON.parse(readFileSync(`${BASE}/${name}`, 'utf8')) as T;
}

function text(name: string): string {
  return readFileSync(`${BASE}/${name}`, 'utf8');
}

describe('D3.4 rehearsal on testnet', () => {
  it('created the account from the OZ v0.7.3 wasm at the derived address', () => {
    const created = json<AccountInstanceResult>('01-account-create.json');
    expect(created.status).toBe('SUCCESS');
    expect(created.wasmHash).toBe(
      '203e2970d9fed24fb5fca2e0aeebb3c1e4648b76dd6601567178e6474c9fec6f',
    );
    expect(created.wasmSource).toContain('v0.7.3 (252b35fe)');
    expect(created.signer).toBe(OWNER);
    expect(deriveContractId('testnet', OWNER, Buffer.from(created.salt, 'hex'))).toBe(SA);
    expect(created.smartAccount).toBe(SA);
  });

  it('funded it with 5 XLM from the owner key', () => {
    const fund = json<FundResult>('02-fund.json');
    expect(fund.status).toBe('SUCCESS');
    expect(transfers(fund as unknown as ProveCapture)).toContain(
      `${XLM} ${OWNER} -> ${SA} 50000000`,
    );
  });

  it('recorded an owner payment made through the Default rule', () => {
    const payment = json<ProveCapture>('03-owner-payment.json');
    expect(payment.status).toBe('SUCCESS');
    expect(payment.signer).toBe(OWNER);
    expect(payment.contextRuleIds).toEqual([0]);
    expect(transfers(payment)).toContain(`${XLM} ${SA} -> ${OWNER} 1000000`);
    const recorded = json<{ hashes?: string[]; source?: unknown }>('recorded.json');
    expect(JSON.stringify(recorded)).toContain(payment.txHash!);
  });

  it('synthesized one compose-only rule with only stock spending_limit', () => {
    const artifact = json<{
      contextRules: Array<{ name: string; policies: Array<{ policy: string }> }>;
    }>('context-rule.json');
    expect(artifact.contextRules.map((r) => r.name)).toEqual(['pw:transfer']);
    expect(artifact.contextRules[0]!.policies.map((p) => p.policy)).toEqual([
      'stock:spending_limit',
    ]);
    expect(text('synth.txt')).toContain('Compose-only: no generated contract.');
  });

  it('installed the rule against the stock v0.8.0 spending_limit and verify matched', () => {
    expect(text('install.txt')).toContain('"installedNames": [\n    "pw:transfer"\n  ]');
    expect(text('install.txt')).toContain('"failedNames": []');
    expect(text('verify.txt')).toContain(
      `verify ok — 1 context rule(s) match on-chain snapshot (live ${SA})`,
    );
  });

  it('let the delegate pay in scope and refused the over-cap payment on-chain (#3221)', () => {
    const inScope = json<ProveCapture>('04-delegate-in-scope.json');
    expect(inScope.status).toBe('SUCCESS');
    expect(inScope.signer).toBe(DELEGATE);
    expect(inScope.contextRuleIds).toEqual([1]);
    expect(transfers(inScope)).toContain(`${XLM} ${SA} -> ${OWNER} 1000000`);

    const overCap = json<ProveCapture>('05-delegate-over-cap.json');
    expect(overCap.status).toBe('FAILED');
    expect(overCap.signer).toBe(DELEGATE);
    expect(firstContractError(rawOf(overCap).diagnosticEventsXdr ?? [])).toEqual({
      contract: OZ_SPENDING_LIMIT_080,
      code: 3221,
    });
    expect(transfers(overCap)).toEqual([]);
  });
});
