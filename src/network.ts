/**
 * Network endpoints, passphrases, and the one ledger-head read every
 * chain-touching path shares (record, install, verify).
 *
 * Default endpoints are public RPCs; every caller accepts an rpcUrl override.
 */

import { Networks } from '@stellar/stellar-sdk';
import { networkError } from './sources/errors.js';
import type { Network } from './types.js';

/** Default public Soroban RPC endpoints per network. */
export const RPC_URLS: Readonly<Record<Network, string>> = {
  testnet: 'https://soroban-testnet.stellar.org',
  mainnet: 'https://mainnet.sorobanrpc.com',
  futurenet: 'https://rpc-futurenet.stellar.org',
};

export const NETWORK_PASSPHRASES: Readonly<Record<Network, string>> = {
  testnet: Networks.TESTNET,
  mainnet: Networks.PUBLIC,
  futurenet: Networks.FUTURENET,
};

/**
 * Latest ledger sequence via raw JSON-RPC `getLatestLedger`. Deliberately not
 * stellar-sdk `rpc.Server`: current testnet can emit XDR the pinned SDK cannot
 * decode (`SorobanCredentialsType` member 2), and this read needs none of it.
 */
export async function fetchLatestLedger(network: Network, rpcUrl?: string): Promise<number> {
  const url = rpcUrl ?? RPC_URLS[network];
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getLatestLedger', params: null }),
    });
  } catch (cause) {
    throw networkError(
      `getLatestLedger fetch failed: ${cause instanceof Error ? cause.message : String(cause)}`,
    );
  }
  if (!response.ok) {
    throw networkError(`getLatestLedger HTTP ${response.status}`);
  }
  const body = (await response.json()) as {
    result?: { sequence?: unknown };
    error?: { message?: string };
  };
  if (body.error !== undefined) {
    throw networkError(`getLatestLedger RPC error: ${body.error.message ?? 'unknown'}`);
  }
  const sequence = body.result?.sequence;
  if (typeof sequence !== 'number' || !Number.isInteger(sequence)) {
    throw networkError(`getLatestLedger missing sequence: ${JSON.stringify(body)}`);
  }
  return sequence;
}
