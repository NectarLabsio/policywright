/**
 * Network-free checks of the D3.4 mainnet run
 * (examples/live/2026-12-10/mainnet/): OpenZeppelin account wasm 203e2970
 * (v0.7.3) and the Smart Account Kit's stock v0.8.0 spending_limit
 * deployment CDB2CVES… on Stellar mainnet. No Policywright-authored contract
 * was deployed. Same commands as the testnet rehearsal
 * (test/mainnet-rehearsal.test.ts).
 */

import { readFileSync } from 'node:fs';
import { Address, scValToNative, xdr } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { type AccountInstanceResult, deriveContractId } from '../src/account/create.js';
import type { FundResult } from '../src/account/fund.js';
import { firstContractError, type ProveCapture } from '../src/install/prove.js';
import { rawOf, transfers } from './capture-helpers.js';

const BASE = 'examples/live/2026-12-10/mainnet';
const SA = 'CBWOI25DAC7NBM6VAEXTRW5HBXKFKGN6JAV6YYYKPU53XW64FEVWFIXU';
const OWNER = 'GCTJ4C7GJQQOZAOW4BOLC3XYF66NWLMFTFKX6Y2LBX2VYZO6RWGACOTZ';
const DELEGATE = 'GDVMI7OGGTXP7JC4FYJAJ6XXDF66T7RKR6MQGF6CAXR7TQ2KWZIPKWP3';
const XLM = 'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA';
const OZ_SPENDING_LIMIT_080 = 'CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG';
const PUBLIC_TX = 'https://stellar.expert/explorer/public/tx/';

function json<T>(name: string): T {
  return JSON.parse(readFileSync(`${BASE}/${name}`, 'utf8')) as T;
}

function text(name: string): string {
  return readFileSync(`${BASE}/${name}`, 'utf8');
}

describe('D3.4 run on mainnet (2026-12-10)', () => {
  it('created the account from the OZ v0.7.3 wasm at the derived address', () => {
    const created = json<AccountInstanceResult>('01-account-create.json');
    expect(created.status).toBe('SUCCESS');
    expect(created.network).toBe('mainnet');
    expect(created.wasmHash).toBe(
      '203e2970d9fed24fb5fca2e0aeebb3c1e4648b76dd6601567178e6474c9fec6f',
    );
    expect(created.wasmSource).toContain('v0.7.3 (252b35fe)');
    expect(created.signer).toBe(OWNER);
    expect(deriveContractId('mainnet', OWNER, Buffer.from(created.salt, 'hex'))).toBe(SA);
    expect(created.smartAccount).toBe(SA);
    expect(created.deployTxHash).toBe(
      '26eab980ef147615183b3cb9cee01f583709f18f1680e1ab23a04d4797ea63fd',
    );
  });

  it('funded it with 1 XLM from the owner key', () => {
    const fund = json<FundResult>('02-fund.json');
    expect(fund.status).toBe('SUCCESS');
    expect(fund.txHash).toBe('e050f63ed4b909fe7c444bbca6b4da9fd4bc728c2a27dd8a0fb5712d39ebf76b');
    expect(transfers(fund as unknown as ProveCapture)).toContain(
      `${XLM} ${OWNER} -> ${SA} 10000000`,
    );
  });

  it('recorded an owner payment made through the Default rule', () => {
    const payment = json<ProveCapture>('03-owner-payment.json');
    expect(payment.network).toBe('mainnet');
    expect(payment.status).toBe('SUCCESS');
    expect(payment.signer).toBe(OWNER);
    expect(payment.contextRuleIds).toEqual([0]);
    expect(payment.txHash).toBe('5809617a38d7fe9cf667f39419e633e5c410f7343a6a30285a07aee469627747');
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
    const install = text('install.txt');
    expect(install).toContain('"network": "mainnet"');
    expect(install).toContain('signing with .env POLICYWRIGHT_MAINNET_SECRET_KEY');
    expect(install).toContain(
      `"explorerUrl": "${PUBLIC_TX}a75c1be70b7e3d35ce910bfae41a1a641ef09a88a7ef014e7cdafd63fed65cdd"`,
    );
    expect(install).toContain('"installedNames": [\n    "pw:transfer"\n  ]');
    expect(install).toContain('"failedNames": []');
    expect(text('verify.txt')).toContain(
      `verify ok — 1 context rule(s) match on-chain snapshot (live ${SA})`,
    );
  });

  it('sent add_context_rule with the delegate signer and the stock policy params', () => {
    const install = text('install.txt');
    const printed = JSON.parse(
      install.slice(install.indexOf('{\n  "schemaVersion"'), install.lastIndexOf('}\n') + 1),
    ) as { results: Array<{ stdout: string }> };
    const raw = JSON.parse(printed.results[0]!.stdout) as { envelopeXdr: string };
    const envelope = xdr.TransactionEnvelope.fromXDR(raw.envelopeXdr, 'base64');
    const call = envelope
      .v1()
      .tx()
      .operations()[0]!
      .body()
      .invokeHostFunctionOp()
      .hostFunction()
      .invokeContract();
    expect(Address.fromScAddress(call.contractAddress()).toString()).toBe(SA);
    expect(call.functionName().toString()).toBe('add_context_rule');
    const args = call.args().map((a) => scValToNative(a) as unknown);
    expect(args[0]).toEqual(['CallContract', XLM]);
    expect(args[1]).toBe('pw:transfer');
    expect(args[3]).toEqual([['Delegated', DELEGATE]]);
    expect(args[4]).toEqual({
      [OZ_SPENDING_LIMIT_080]: { period_ledgers: 17280, spending_limit: 1100000n },
    });
  });

  it('let the delegate pay in scope and refused the over-cap payment on-chain (#3221)', () => {
    const inScope = json<ProveCapture>('04-delegate-in-scope.json');
    expect(inScope.network).toBe('mainnet');
    expect(inScope.status).toBe('SUCCESS');
    expect(inScope.signer).toBe(DELEGATE);
    expect(inScope.contextRuleIds).toEqual([1]);
    expect(inScope.txHash).toBe('d5619a7607ab306b158f679526025a32eb94b50e0b13ff3264bc0a4f1f2ab41c');
    expect(transfers(inScope)).toContain(`${XLM} ${SA} -> ${OWNER} 1000000`);

    const overCap = json<ProveCapture>('05-delegate-over-cap.json');
    expect(overCap.network).toBe('mainnet');
    expect(overCap.status).toBe('FAILED');
    expect(overCap.signer).toBe(DELEGATE);
    expect(overCap.txHash).toBe('ed163450d58e7c3816bb81d8c7c14dd5383685d270a447e1ad78816ef1184094');
    expect(firstContractError(rawOf(overCap).diagnosticEventsXdr ?? [])).toEqual({
      contract: OZ_SPENDING_LIMIT_080,
      code: 3221,
    });
    expect(transfers(overCap)).toEqual([]);
  });

  it('confirmed every send only after a fee estimate under 1 XLM', () => {
    for (const name of [
      '01-account-create.txt',
      '02-fund.txt',
      '03-owner-payment.txt',
      'install.txt',
      '04-delegate-in-scope.txt',
      '05-delegate-over-cap.txt',
    ]) {
      const captured = text(name);
      const fees = [...captured.matchAll(/estimated fee: [0-9.]+ XLM \((\d+) stroops/g)].map((m) =>
        Number(m[1]),
      );
      expect(fees.length, name).toBeGreaterThan(0);
      for (const fee of fees) expect(fee, name).toBeLessThan(10_000_000);
      expect(captured, name).toContain('Type "mainnet" to sign and submit');
    }
  });
});
