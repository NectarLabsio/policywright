/**
 * Mainnet rails on the install path, network-free: identity resolution,
 * stellar-cli network arguments, fee formatting, and the submit guards that
 * run before any simulation or signing.
 */

import { readFileSync } from 'node:fs';
import { Keypair } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import {
  EXPLORER_TX,
  formatXlm,
  requireInstallIdentity,
  stellarCliNetworkArgs,
} from '../src/cli-env.js';
import { NETWORK_PASSPHRASES, RPC_URLS, defaultRpcUrl } from '../src/network.js';
import { prepareInstall } from '../src/install/prepare.js';
import { localSignerReason, submitInstall } from '../src/install/submit.js';

const testnet = Keypair.random();
const mainnet = Keypair.random();
const ENV: Record<string, string> = {
  STELLAR_SECRET_KEY: testnet.secret(),
  STELLAR_PUBLIC_KEY: testnet.publicKey(),
  POLICYWRIGHT_MAINNET_SECRET_KEY: mainnet.secret(),
  POLICYWRIGHT_MAINNET_PUBLIC_KEY: mainnet.publicKey(),
};

describe('requireInstallIdentity', () => {
  it('defaults to testnet with the testnet key', () => {
    const id = requireInstallIdentity(undefined, ENV);
    expect(id.network).toBe('testnet');
    expect(id.publicKey).toBe(testnet.publicKey());
  });

  it('uses the separate mainnet key only for an explicit --network mainnet', () => {
    const id = requireInstallIdentity('mainnet', ENV);
    expect(id.network).toBe('mainnet');
    expect(id.publicKey).toBe(mainnet.publicKey());
  });

  it('ignores STELLAR_NETWORK=mainnet in .env without the flag', () => {
    expect(() => requireInstallIdentity(undefined, { ...ENV, STELLAR_NETWORK: 'mainnet' })).toThrow(
      /pass --network mainnet explicitly/,
    );
  });

  it('refuses mainnet without its own key', () => {
    const { POLICYWRIGHT_MAINNET_SECRET_KEY: _drop, ...rest } = ENV;
    expect(() => requireInstallIdentity('mainnet', rest)).toThrow(
      /POLICYWRIGHT_MAINNET_SECRET_KEY missing/,
    );
  });

  it('refuses a mainnet key equal to the testnet key', () => {
    expect(() =>
      requireInstallIdentity('mainnet', {
        ...ENV,
        POLICYWRIGHT_MAINNET_SECRET_KEY: testnet.secret(),
        POLICYWRIGHT_MAINNET_PUBLIC_KEY: testnet.publicKey(),
      }),
    ).toThrow(/must differ/);
  });

  it('refuses a mainnet public key that does not match the secret', () => {
    expect(() =>
      requireInstallIdentity('mainnet', {
        ...ENV,
        POLICYWRIGHT_MAINNET_PUBLIC_KEY: Keypair.random().publicKey(),
      }),
    ).toThrow(/does not match/);
  });

  it('refuses other networks', () => {
    expect(() => requireInstallIdentity('futurenet', ENV)).toThrow(/testnet or mainnet/);
  });
});

describe('network arguments and formatting', () => {
  it('names the mainnet RPC and passphrase explicitly for stellar-cli', () => {
    expect(stellarCliNetworkArgs('testnet')).toEqual(['--network', 'testnet']);
    expect(stellarCliNetworkArgs('mainnet')).toEqual([
      '--rpc-url',
      RPC_URLS.mainnet,
      '--network-passphrase',
      NETWORK_PASSPHRASES.mainnet,
    ]);
    expect(NETWORK_PASSPHRASES.mainnet).toBe('Public Global Stellar Network ; September 2015');
  });

  it('lets POLICYWRIGHT_MAINNET_RPC_URL replace the mainnet default only', () => {
    const fast = 'https://soroban-rpc.mainnet.stellar.gateway.fm';
    const env = { POLICYWRIGHT_MAINNET_RPC_URL: ` ${fast} ` };
    expect(defaultRpcUrl('mainnet', env)).toBe(fast);
    expect(defaultRpcUrl('testnet', env)).toBe(RPC_URLS.testnet);
    expect(defaultRpcUrl('mainnet', {})).toBe(RPC_URLS.mainnet);
    expect(defaultRpcUrl('mainnet', { POLICYWRIGHT_MAINNET_RPC_URL: '' })).toBe(RPC_URLS.mainnet);
    expect(() => defaultRpcUrl('mainnet', { POLICYWRIGHT_MAINNET_RPC_URL: 'http://x' })).toThrow(
      /https:\/\//,
    );

    const saved = process.env['POLICYWRIGHT_MAINNET_RPC_URL'];
    process.env['POLICYWRIGHT_MAINNET_RPC_URL'] = fast;
    try {
      expect(stellarCliNetworkArgs('mainnet')[1]).toBe(fast);
      expect(stellarCliNetworkArgs('testnet')).toEqual(['--network', 'testnet']);
    } finally {
      if (saved === undefined) {
        delete process.env['POLICYWRIGHT_MAINNET_RPC_URL'];
      } else {
        process.env['POLICYWRIGHT_MAINNET_RPC_URL'] = saved;
      }
    }
  });

  it('names the key each network signs with', () => {
    expect(localSignerReason('testnet')).toContain('.env STELLAR_SECRET_KEY ');
    expect(localSignerReason('mainnet')).toContain('.env POLICYWRIGHT_MAINNET_SECRET_KEY ');
  });

  it('links mainnet transactions to the public explorer', () => {
    expect(EXPLORER_TX.mainnet).toBe('https://stellar.expert/explorer/public/tx/');
  });

  it('formats stroops as XLM without rounding', () => {
    expect(formatXlm(0n)).toBe('0');
    expect(formatXlm(100n)).toBe('0.00001');
    expect(formatXlm(12_345_678n)).toBe('1.2345678');
    expect(formatXlm(50_000_000n)).toBe('5');
  });
});

describe('submitInstall guards', () => {
  const contextRule = JSON.parse(readFileSync('examples/live/context-rule.json', 'utf8')) as {
    contextRules: Array<{
      name: string;
      contextType: { type: string; contract: string };
      policies: Array<{
        policy: string;
        address: string | null;
        installParams: Record<string, unknown>;
      }>;
    }>;
  };
  const SMART_ACCOUNT = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  const SPEND = 'CBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';

  const plan = (network: 'testnet' | 'mainnet') =>
    prepareInstall({
      contextRule,
      smartAccount: SMART_ACCOUNT,
      network,
      spendingLimitPolicyAddress: SPEND,
      signers: [mainnet.publicKey()],
      latestLedger: 65_000_000,
    });

  it('refuses a mainnet submit with no confirmation step', async () => {
    await expect(
      submitInstall({
        plan: await plan('mainnet'),
        identity: requireInstallIdentity('mainnet', ENV),
      }),
    ).rejects.toThrow(/needs a confirmation step/);
  });

  it('refuses a plan whose network differs from the identity', async () => {
    await expect(
      submitInstall({
        plan: await plan('testnet'),
        identity: requireInstallIdentity('mainnet', ENV),
      }),
    ).rejects.toThrow(/plan is for testnet but the signing identity is for mainnet/);
  });

  it('leaves rules that need FrequencyLimitPolicy blocked on mainnet', async () => {
    const p = await plan('mainnet');
    const freqRules = p.rules.filter((r) => r.policies.some((x) => /frequency/i.test(x.policy)));
    expect(freqRules.length).toBeGreaterThan(0);
    for (const r of freqRules) {
      expect(r.callArgs).toBeNull();
      expect(r.blockers.length).toBeGreaterThan(0);
    }
  });
});
