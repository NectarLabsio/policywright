/**
 * Network endpoints, passphrases, and the raw JSON-RPC reads every
 * chain-touching path shares (record, install, verify, prove).
 *
 * Default endpoints are public RPCs; every caller accepts an rpcUrl override,
 * and the mainnet default can be replaced with POLICYWRIGHT_MAINNET_RPC_URL.
 */

import { Keypair, Networks, xdr } from '@stellar/stellar-sdk';
import { badInput, networkError } from './sources/errors.js';
import type { Network } from './types.js';

/** Default public Soroban RPC endpoints per network. */
export const RPC_URLS: Readonly<Record<Network, string>> = {
  testnet: 'https://soroban-testnet.stellar.org',
  mainnet: 'https://mainnet.sorobanrpc.com',
  futurenet: 'https://rpc-futurenet.stellar.org',
};

/**
 * The RPC a call uses when no explicit rpcUrl is given. Mainnet honours
 * POLICYWRIGHT_MAINNET_RPC_URL from the process environment (https only), so
 * a slow public endpoint can be swapped without a code change; this also
 * reaches the stellar-cli calls that install and prove make. Testnet and
 * futurenet always use the built-in endpoints.
 */
export function defaultRpcUrl(network: Network, env: NodeJS.ProcessEnv = process.env): string {
  if (network === 'mainnet') {
    const override = env['POLICYWRIGHT_MAINNET_RPC_URL']?.trim();
    if (override !== undefined && override.length > 0) {
      if (!override.startsWith('https://')) {
        throw badInput('POLICYWRIGHT_MAINNET_RPC_URL must be an https:// URL');
      }
      return override;
    }
  }
  return RPC_URLS[network];
}

export const NETWORK_PASSPHRASES: Readonly<Record<Network, string>> = {
  testnet: Networks.TESTNET,
  mainnet: Networks.PUBLIC,
  futurenet: Networks.FUTURENET,
};

/**
 * One raw Soroban JSON-RPC call. Deliberately not stellar-sdk `rpc.Server`:
 * current testnet can emit XDR the pinned SDK cannot decode
 * (`SorobanCredentialsType` member 2), and callers decode only what they need.
 */
export async function rpcCall(
  network: Network,
  method: string,
  params: unknown,
  rpcUrl?: string,
): Promise<unknown> {
  const url = rpcUrl ?? defaultRpcUrl(network);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
  } catch (cause) {
    throw networkError(
      `${method} fetch failed: ${cause instanceof Error ? cause.message : String(cause)}`,
    );
  }
  if (!response.ok) {
    throw networkError(`${method} HTTP ${response.status}`);
  }
  const body = (await response.json()) as { result?: unknown; error?: { message?: string } };
  if (body.error !== undefined) {
    throw networkError(`${method} RPC error: ${body.error.message ?? 'unknown'}`);
  }
  return body.result;
}

/** Latest ledger sequence via `getLatestLedger`. */
export async function fetchLatestLedger(network: Network, rpcUrl?: string): Promise<number> {
  const result = (await rpcCall(network, 'getLatestLedger', null, rpcUrl)) as
    | { sequence?: unknown }
    | undefined;
  const sequence = result?.sequence;
  if (typeof sequence !== 'number' || !Number.isInteger(sequence)) {
    throw networkError(`getLatestLedger missing sequence: ${JSON.stringify(result)}`);
  }
  return sequence;
}

/** Current sequence number of a classic (G…) account via `getLedgerEntries`. */
export async function fetchAccountSequence(
  network: Network,
  accountId: string,
  rpcUrl?: string,
): Promise<string> {
  const key = xdr.LedgerKey.account(
    new xdr.LedgerKeyAccount({ accountId: Keypair.fromPublicKey(accountId).xdrAccountId() }),
  ).toXDR('base64');
  const result = (await rpcCall(network, 'getLedgerEntries', { keys: [key] }, rpcUrl)) as
    | { entries?: Array<{ xdr?: string }> }
    | undefined;
  const entryXdr = result?.entries?.[0]?.xdr;
  if (entryXdr === undefined) {
    throw networkError(`account ${accountId} not found on ${network}`);
  }
  return xdr.LedgerEntryData.fromXDR(entryXdr, 'base64').account().seqNum().toString();
}
