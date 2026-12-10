/**
 * Live-fetch walk with stellar-cli and the ledger read stubbed: rule-id gaps
 * left by removed rules, and reads that carry no key.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: Array<{ args: readonly string[]; secret: string | null }> = [];
let existing = new Set<number>();
let count = 0;

vi.mock('../src/cli-env.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/cli-env.js')>();
  return {
    ...actual,
    runStellarCli: (args: readonly string[], secret: string | null) => {
      calls.push({ args, secret });
      const fn = args[args.indexOf('--') + 1];
      const fail = (stderr: string) => ({
        ok: false,
        stdout: '',
        stderr,
        status: 1,
        txHash: null,
        contractId: null,
      });
      const ok = (stdout: string) => ({
        ok: true,
        stdout,
        stderr: '',
        status: 0,
        txHash: null,
        contractId: null,
      });
      if (fn === 'get_context_rules_count') return ok(String(count));
      if (fn === 'get_context_rule') {
        const id = Number(args[args.indexOf('--context_rule_id') + 1]);
        if (!existing.has(id)) {
          return fail('error: HostError: Error(Contract, #3000)\n');
        }
        return ok(
          JSON.stringify({
            id,
            name: `rule-${id}`,
            context_type: id === 0 ? 'Default' : { CallContract: 'C'.padEnd(56, 'A') },
            policies: [],
            valid_until: null,
          }),
        );
      }
      return fail(`unexpected ${fn}`);
    },
  };
});

vi.mock('../src/network.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/network.js')>();
  return { ...actual, fetchLatestLedger: () => Promise.resolve(1000) };
});

const { fetchOnChainSnapshot } = await import('../src/verify/fetch.js');
const SA = 'CA5PHZEKNM4MUZMXPSY3IDJJS2LGMBAHIPOIVYTFPDYGTA3HIELCWZ4D';

beforeEach(() => {
  calls.length = 0;
});

describe('fetchOnChainSnapshot rule walk', () => {
  it('skips ids of removed rules until it has found `count` rules', async () => {
    existing = new Set([0, 3, 4]);
    count = 3;
    const snapshot = await fetchOnChainSnapshot({ smartAccount: SA });
    expect(snapshot.contextRules.map((r) => r.id)).toEqual([0, 3, 4]);
    expect(snapshot.ledger).toBe(1000);
  });

  it('fails with an explanation when the gap exceeds the scan bound', async () => {
    existing = new Set([0, 200]);
    count = 2;
    await expect(fetchOnChainSnapshot({ smartAccount: SA })).rejects.toThrow(
      /found 1 of 2 context rules; ids 1\.\.64 do not exist/,
    );
  });

  it('reads with no key: no secret, a public --source-account, --send no', async () => {
    existing = new Set([0]);
    count = 1;
    await fetchOnChainSnapshot({ smartAccount: SA });
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call.secret).toBeNull();
      const source = call.args[call.args.indexOf('--source-account') + 1] ?? '';
      expect(source).toMatch(/^G[A-Z2-7]{55}$/);
      expect(call.args.slice(call.args.indexOf('--send'), call.args.indexOf('--send') + 2)).toEqual(
        ['--send', 'no'],
      );
    }
  });

  it('names the mainnet RPC and passphrase, since stellar-cli has no mainnet alias', async () => {
    existing = new Set([0]);
    count = 1;
    await fetchOnChainSnapshot({ smartAccount: SA, network: 'mainnet' });
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call.args).not.toContain('--network');
      expect(call.args[call.args.indexOf('--rpc-url') + 1]).toMatch(/^https:\/\//);
      expect(call.args[call.args.indexOf('--network-passphrase') + 1]).toBe(
        'Public Global Stellar Network ; September 2015',
      );
    }
    calls.length = 0;
    await fetchOnChainSnapshot({ smartAccount: SA });
    for (const call of calls) {
      expect(
        call.args.slice(call.args.indexOf('--network'), call.args.indexOf('--network') + 2),
      ).toEqual(['--network', 'testnet']);
    }
  });
});
