/**
 * Shared helpers for testnet-only CLI commands that shell out to stellar-cli
 * with the gitignored `.env` identity (never printed).
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Keypair } from '@stellar/stellar-sdk';
import { NETWORK_PASSPHRASES, defaultRpcUrl } from './network.js';
import { badInput, networkError } from './sources/errors.js';

// FrequencyLimitPolicy 1.1.0: the authenticated-signer check, with error codes
// 3930-3934 in the block OpenZeppelin reserves for third-party policies (wasm
// e09619c6…), deployed to testnet 2026-12-21 (FACTS.md §7.15). The 1.0.0
// instance CASHG63R… returns 3230-3234; the earlier CAHJ2VL7… also admits
// unsigned calls on rules where it is the only policy (FACTS.md §7.12).
export const DEFAULT_FREQUENCY_POLICY = 'CAY2EY4J6ZHWNFL5EBNROKBT4M2AQG2BMVYZBYWCOSYHOE47A2KMDU2Q';

export const TESTNET_EXPLORER_TX = 'https://stellar.expert/explorer/testnet/tx/';
export const TESTNET_EXPLORER_CONTRACT = 'https://stellar.expert/explorer/testnet/contract/';

/** Networks the install path can submit to. */
export type InstallNetwork = 'testnet' | 'mainnet';

export const EXPLORER_TX: Readonly<Record<InstallNetwork, string>> = {
  testnet: TESTNET_EXPLORER_TX,
  mainnet: 'https://stellar.expert/explorer/public/tx/',
};

export const EXPLORER_CONTRACT: Readonly<Record<InstallNetwork, string>> = {
  testnet: TESTNET_EXPLORER_CONTRACT,
  mainnet: 'https://stellar.expert/explorer/public/contract/',
};

/** Stroops (1e-7 XLM) as a decimal XLM string, without float rounding. */
export function formatXlm(stroops: bigint): string {
  const sign = stroops < 0n ? '-' : '';
  const abs = stroops < 0n ? -stroops : stroops;
  const whole = abs / 10_000_000n;
  const frac = (abs % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '');
  return `${sign}${whole}${frac.length > 0 ? `.${frac}` : ''}`;
}

/** Load `.env` key/value pairs without printing secrets. */
export function loadDotEnv(cwd: string = process.cwd()): Record<string, string> {
  const path = resolve(cwd, '.env');
  if (!existsSync(path)) {
    throw badInput('.env not found — create it with STELLAR_SECRET_KEY (testnet only)');
  }
  const out: Record<string, string> = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#') || !trimmed.includes('=')) {
      continue;
    }
    const eq = trimmed.indexOf('=');
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    out[key] = value;
  }
  return out;
}

export interface TestnetIdentity {
  readonly secretKey: string;
  readonly publicKey: string;
  readonly network: 'testnet';
}

/** Resolve the funded testnet identity for account:create; refuses any other network. */
export function requireTestnetIdentity(
  networkFlag: string | undefined,
  cwd?: string,
): TestnetIdentity {
  const env = loadDotEnv(cwd);
  const network = networkFlag ?? env['STELLAR_NETWORK'] ?? 'testnet';
  if (network !== 'testnet') {
    throw badInput(
      `account:create is testnet only: it deploys the repository's smart-account wasm, and no Policywright-built contract is deployed to mainnet (refusing network=${network})`,
    );
  }
  return { ...requireTestnetKeys(env), network: 'testnet' };
}

export interface InstallIdentity {
  readonly secretKey: string;
  readonly publicKey: string;
  readonly network: InstallNetwork;
}

/**
 * Resolve the identity for `install`. Testnet is the default and uses
 * STELLAR_SECRET_KEY / STELLAR_PUBLIC_KEY. Mainnet needs all of:
 * - an explicit `--network mainnet` flag (STELLAR_NETWORK in .env alone is
 *   refused, so a stray env value cannot point a run at mainnet);
 * - its own POLICYWRIGHT_MAINNET_SECRET_KEY / POLICYWRIGHT_MAINNET_PUBLIC_KEY,
 *   which must differ from the testnet key and match each other.
 */
export function requireInstallIdentity(
  networkFlag: string | undefined,
  env: Record<string, string>,
): InstallIdentity {
  if (networkFlag === undefined) {
    const fromEnv = env['STELLAR_NETWORK'];
    if (fromEnv !== undefined && fromEnv !== 'testnet') {
      throw badInput(
        `STELLAR_NETWORK=${fromEnv} in .env is ignored for install; pass --network ${fromEnv} explicitly`,
      );
    }
    const id = requireTestnetKeys(env);
    return { ...id, network: 'testnet' };
  }
  if (networkFlag === 'testnet') {
    return { ...requireTestnetKeys(env), network: 'testnet' };
  }
  if (networkFlag !== 'mainnet') {
    throw badInput(`install supports --network testnet or mainnet (got ${networkFlag})`);
  }
  const secretKey = env['POLICYWRIGHT_MAINNET_SECRET_KEY'];
  const publicKey = env['POLICYWRIGHT_MAINNET_PUBLIC_KEY'];
  if (secretKey === undefined || secretKey.length === 0) {
    throw badInput('POLICYWRIGHT_MAINNET_SECRET_KEY missing from .env (mainnet uses its own key)');
  }
  if (publicKey === undefined || publicKey.length === 0) {
    throw badInput('POLICYWRIGHT_MAINNET_PUBLIC_KEY missing from .env');
  }
  if (secretKey === env['STELLAR_SECRET_KEY']) {
    throw badInput('the mainnet key must differ from the testnet STELLAR_SECRET_KEY');
  }
  let derived: string;
  try {
    derived = Keypair.fromSecret(secretKey).publicKey();
  } catch {
    throw badInput('POLICYWRIGHT_MAINNET_SECRET_KEY is not a valid Stellar secret');
  }
  if (derived !== publicKey) {
    throw badInput(
      'POLICYWRIGHT_MAINNET_PUBLIC_KEY does not match POLICYWRIGHT_MAINNET_SECRET_KEY',
    );
  }
  return { secretKey, publicKey, network: 'mainnet' };
}

function requireTestnetKeys(env: Record<string, string>): {
  secretKey: string;
  publicKey: string;
} {
  const secretKey = env['STELLAR_SECRET_KEY'];
  const publicKey = env['STELLAR_PUBLIC_KEY'];
  if (secretKey === undefined || secretKey.length === 0) {
    throw badInput('STELLAR_SECRET_KEY missing from .env');
  }
  if (publicKey === undefined || publicKey.length === 0) {
    throw badInput('STELLAR_PUBLIC_KEY missing from .env');
  }
  return { secretKey, publicKey };
}

/**
 * stellar-cli network arguments. Testnet uses the built-in alias. Mainnet
 * names the RPC and passphrase explicitly (FACTS.md §7.4), because stellar-cli
 * ships no default mainnet RPC. The RPC is defaultRpcUrl('mainnet'), so
 * POLICYWRIGHT_MAINNET_RPC_URL applies here too.
 */
export function stellarCliNetworkArgs(network: InstallNetwork): readonly string[] {
  return network === 'testnet'
    ? ['--network', 'testnet']
    : ['--rpc-url', defaultRpcUrl('mainnet'), '--network-passphrase', NETWORK_PASSPHRASES.mainnet];
}

export interface StellarCliResult {
  readonly ok: boolean;
  readonly stdout: string;
  readonly stderr: string;
  readonly status: number | null;
  /** Last 64-hex tx hash scraped from stellar.expert links on stderr, if any. */
  readonly txHash: string | null;
  /** Last C… address scraped from stdout/stderr, if any. */
  readonly contractId: string | null;
}

const TX_RE = /explorer\/testnet\/tx\/([0-9a-f]{64})/gi;
const CONTRACT_RE = /\b(C[A-Z0-9]{55})\b/g;

export function scrapeTxHash(text: string): string | null {
  let last: string | null = null;
  for (const m of text.matchAll(TX_RE)) {
    last = m[1] ?? null;
  }
  return last;
}

export function scrapeContractId(text: string): string | null {
  let last: string | null = null;
  for (const m of text.matchAll(CONTRACT_RE)) {
    last = m[1] ?? null;
  }
  return last;
}

/**
 * Run `stellar` with STELLAR_ACCOUNT set to the secret (stellar-cli accepts a
 * raw secret), or with no identity at all when `secretKey` is null (read-only
 * calls that pass `--source-account <G…>`). Never logs the secret. Clears
 * STELLAR_RPC_URL so `--network` wins (FACTS.md §1.6).
 */
export function runStellarCli(
  args: readonly string[],
  secretKey: string | null,
  options?: { readonly cwd?: string; readonly env?: Record<string, string> },
): StellarCliResult {
  const env: Record<string, string> = {
    ...Object.fromEntries(
      Object.entries(process.env).filter((e): e is [string, string] => e[1] !== undefined),
    ),
    PATH: `${process.env['HOME']}/.local/bin:${process.env['HOME']}/.cargo/bin:${process.env['PATH'] ?? ''}`,
    ...(options?.env ?? {}),
  };
  if (secretKey === null) {
    delete env['STELLAR_ACCOUNT'];
  } else {
    env['STELLAR_ACCOUNT'] = secretKey;
  }
  delete env['STELLAR_RPC_URL'];
  delete env['STELLAR_NETWORK'];
  delete env['STELLAR_NETWORK_PASSPHRASE'];
  // Avoid accidental secret leakage via child argv dump in errors — we never
  // put the secret in args, only in STELLAR_ACCOUNT.
  const result = spawnSync('stellar', args, {
    cwd: options?.cwd ?? process.cwd(),
    env,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error !== undefined) {
    throw networkError(`stellar CLI failed to start: ${result.error.message}`);
  }
  const stdout = result.stdout ?? '';
  const stderr = result.stderr ?? '';
  const combined = `${stdout}\n${stderr}`;
  return {
    ok: result.status === 0,
    stdout,
    stderr,
    status: result.status,
    txHash: scrapeTxHash(combined),
    contractId: scrapeContractId(stdout) ?? scrapeContractId(stderr),
  };
}
