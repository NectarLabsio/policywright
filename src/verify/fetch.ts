/**
 * Live on-chain snapshot fetch: `get_context_rules_count` + `get_context_rule`
 * via stellar-cli read-only simulation, then optional policy param enrichment.
 *
 * Needs no key. A read-only simulation is never signed or charged, and testnet
 * RPC accepts an unfunded source account for it (verified 2026-12-08 with a
 * random G), so every read sources from a fresh random public key.
 */

import { Keypair } from '@stellar/stellar-sdk';
import {
  DEFAULT_FREQUENCY_POLICY,
  runStellarCli,
  scrapeContractId,
  stellarCliNetworkArgs,
} from '../cli-env.js';
import { fetchLatestLedger } from '../network.js';
import { RecorderError, badInput, networkError } from '../sources/errors.js';
import type { Network } from '../types.js';
import {
  ON_CHAIN_SNAPSHOT_SCHEMA_VERSION,
  type OnChainContextRule,
  type OnChainPolicyAttachment,
  type OnChainSnapshot,
} from './types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface FetchOnChainSnapshotInput {
  readonly smartAccount: string;
  readonly network?: Network;
  readonly rpcUrl?: string;
  readonly frequencyPolicyAddress?: string;
  readonly spendingLimitPolicyAddress?: string;
  readonly cwd?: string;
}

/** OZ `SmartAccountError::ContextRuleNotFound` (stellar-accounts 0.7.3 smart_account/mod.rs:541). */
const CONTEXT_RULE_NOT_FOUND = /Error\(Contract, #3000\)/;

/**
 * Rule ids come from a monotonic counter separate from the active count
 * (storage.rs:33-35, 212-213), so removed rules leave gaps. The walk skips
 * missing ids and gives up after this many consecutive misses.
 */
const MAX_CONSECUTIVE_MISSING_IDS = 64;

/**
 * stellar-cli network flags. stellar-cli has no `mainnet` alias, so mainnet
 * names its RPC and passphrase, as install does (FACTS.md §7.4).
 */
function cliNetworkArgs(network: Network): readonly string[] {
  return network === 'mainnet' ? stellarCliNetworkArgs('mainnet') : ['--network', network];
}

function invokeJson(
  contractId: string,
  network: Network,
  fnArgs: readonly string[],
  cwd: string,
): unknown {
  const result = runStellarCli(
    [
      'contract',
      'invoke',
      '--id',
      contractId,
      ...cliNetworkArgs(network),
      '--send',
      'no',
      '--source-account',
      Keypair.random().publicKey(),
      '--',
      ...fnArgs,
    ],
    null,
    { cwd },
  );
  if (!result.ok) {
    throw networkError(`invoke ${fnArgs[0] ?? '?'} failed: ${result.stderr.trim()}`);
  }
  const lines = result.stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('ℹ️') && !l.startsWith('📅'));
  // Last non-info line is typically the JSON/result.
  const payload = lines[lines.length - 1];
  if (payload === undefined) {
    throw networkError(`empty result from ${fnArgs[0]}`);
  }
  try {
    return JSON.parse(payload) as unknown;
  } catch {
    // Bare numbers (e.g. count)
    if (/^\d+$/.test(payload)) return Number(payload);
    throw networkError(`could not parse ${fnArgs[0]} result: ${payload}`);
  }
}

function parseContextType(raw: unknown): OnChainContextRule['contextType'] {
  if (raw === 'Default') {
    return { type: 'Default' };
  }
  if (isRecord(raw) && typeof raw['CallContract'] === 'string') {
    return { type: 'CallContract', contract: raw['CallContract'] };
  }
  if (isRecord(raw) && raw['type'] === 'Default') {
    return { type: 'Default' };
  }
  if (isRecord(raw) && raw['type'] === 'CallContract' && typeof raw['contract'] === 'string') {
    return { type: 'CallContract', contract: raw['contract'] };
  }
  throw badInput(`unrecognized on-chain context_type: ${JSON.stringify(raw)}`);
}

function classifyPolicy(
  address: string,
  frequencyPolicyAddress: string,
  spendingLimitPolicyAddress: string | undefined,
): string | undefined {
  if (address === frequencyPolicyAddress) return 'custom:FrequencyLimitPolicy';
  if (spendingLimitPolicyAddress !== undefined && address === spendingLimitPolicyAddress) {
    return 'stock:spending_limit';
  }
  return undefined;
}

function fetchFrequencyParams(
  policyAddress: string,
  contextRuleId: number,
  smartAccount: string,
  network: Network,
  cwd: string,
): Record<string, unknown> | undefined {
  try {
    const raw = invokeJson(
      policyAddress,
      network,
      [
        'get_frequency_limit_data',
        '--context_rule_id',
        String(contextRuleId),
        '--smart_account',
        smartAccount,
      ],
      cwd,
    );
    if (!isRecord(raw)) return undefined;
    const windowSecs = raw['window_secs'];
    const maxCalls = raw['max_calls'];
    return {
      window_secs: typeof windowSecs === 'string' ? Number(windowSecs) : windowSecs,
      max_calls: maxCalls,
    };
  } catch {
    return undefined;
  }
}

function fetchSpendingParams(
  policyAddress: string,
  contextRuleId: number,
  smartAccount: string,
  network: Network,
  cwd: string,
): Record<string, unknown> | undefined {
  try {
    const raw = invokeJson(
      policyAddress,
      network,
      [
        'get_spending_limit_data',
        '--context_rule_id',
        String(contextRuleId),
        '--smart_account',
        smartAccount,
      ],
      cwd,
    );
    if (!isRecord(raw)) return undefined;
    const spendingLimit = raw['spending_limit'];
    const periodLedgers = raw['period_ledgers'];
    return {
      spending_limit:
        typeof spendingLimit === 'number' || typeof spendingLimit === 'bigint'
          ? String(spendingLimit)
          : spendingLimit,
      period_ledgers: periodLedgers,
    };
  } catch {
    return undefined;
  }
}

/**
 * Fetch an {@link OnChainSnapshot} for a smart account via RPC/stellar-cli.
 */
export async function fetchOnChainSnapshot(
  input: FetchOnChainSnapshotInput,
): Promise<OnChainSnapshot> {
  const network: Network = input.network ?? 'testnet';
  const cwd = input.cwd ?? process.cwd();
  if (!input.smartAccount.startsWith('C')) {
    throw badInput('--smart-account must be a C… address');
  }

  // The ledger the rules are read at: expiry is judged against it, exactly as
  // OZ does (a rule is skipped once valid_until < current ledger).
  const ledger = await fetchLatestLedger(network, input.rpcUrl);

  const frequencyPolicyAddress = input.frequencyPolicyAddress ?? DEFAULT_FREQUENCY_POLICY;
  const spendingLimitPolicyAddress = input.spendingLimitPolicyAddress;

  const countRaw = invokeJson(input.smartAccount, network, ['get_context_rules_count'], cwd);
  const count = typeof countRaw === 'number' ? countRaw : Number(countRaw);
  if (!Number.isFinite(count) || count < 0) {
    throw networkError(`bad get_context_rules_count: ${JSON.stringify(countRaw)}`);
  }

  const contextRules: OnChainContextRule[] = [];
  let missingInARow = 0;
  for (let id = 0; contextRules.length < count; id += 1) {
    if (missingInARow >= MAX_CONSECUTIVE_MISSING_IDS) {
      throw networkError(
        `found ${contextRules.length} of ${count} context rules; ids ${id - missingInARow}..${id - 1} ` +
          'do not exist. Removed rules leave gaps in rule ids (storage.rs:33-35), and the ' +
          `remaining rules lie past ${MAX_CONSECUTIVE_MISSING_IDS} consecutive missing ids.`,
      );
    }
    let raw: unknown;
    try {
      raw = invokeJson(
        input.smartAccount,
        network,
        ['get_context_rule', '--context_rule_id', String(id)],
        cwd,
      );
    } catch (error) {
      if (error instanceof RecorderError && CONTEXT_RULE_NOT_FOUND.test(error.message)) {
        missingInARow += 1;
        continue;
      }
      throw error;
    }
    missingInARow = 0;
    if (!isRecord(raw)) {
      throw networkError(`get_context_rule(${id}) returned non-object`);
    }
    const name = typeof raw['name'] === 'string' ? raw['name'] : `rule-${id}`;
    const contextType = parseContextType(raw['context_type'] ?? raw['contextType']);
    const validUntil =
      raw['valid_until'] === null || raw['valid_until'] === undefined
        ? null
        : typeof raw['valid_until'] === 'number'
          ? raw['valid_until']
          : Number(raw['valid_until']);
    const policiesRaw = Array.isArray(raw['policies']) ? raw['policies'] : [];
    const policies: OnChainPolicyAttachment[] = [];
    for (const p of policiesRaw) {
      const address =
        typeof p === 'string'
          ? p
          : isRecord(p) && typeof p['address'] === 'string'
            ? p['address']
            : scrapeContractId(JSON.stringify(p));
      if (address === null || !address.startsWith('C')) {
        continue;
      }
      const kind = classifyPolicy(address, frequencyPolicyAddress, spendingLimitPolicyAddress);
      let installParams: Record<string, unknown> | undefined;
      if (kind === 'custom:FrequencyLimitPolicy') {
        installParams = fetchFrequencyParams(address, id, input.smartAccount, network, cwd);
      } else if (kind === 'stock:spending_limit') {
        installParams = fetchSpendingParams(address, id, input.smartAccount, network, cwd);
      }
      policies.push({
        address,
        ...(kind !== undefined ? { policy: kind } : {}),
        ...(installParams !== undefined ? { installParams } : {}),
      });
    }
    contextRules.push({
      id: typeof raw['id'] === 'number' ? raw['id'] : id,
      name,
      contextType,
      validUntilLedger: validUntil !== null && Number.isFinite(validUntil) ? validUntil : null,
      policies,
    });
  }

  return {
    schemaVersion: ON_CHAIN_SNAPSHOT_SCHEMA_VERSION,
    smartAccount: input.smartAccount,
    network,
    ledger,
    contextRules,
    source: 'rpc',
  };
}
