/**
 * `prove`: run one call through a smart account as a Delegated(G) signer and
 * capture what the chain decided. This is how an installed rule is shown to
 * enforce on-chain: the in-scope call lands SUCCESS, and out-of-scope,
 * over-cap and over-frequency calls are rejected by the account's own
 * `__check_auth` and policies.
 *
 * CLI only and testnet only. The MCP server never gains this (compose-first:
 * nothing that signs or submits is exposed to an agent).
 */

import { Keypair, StrKey, xdr } from '@stellar/stellar-sdk';
import { TESTNET_EXPLORER_TX } from '../cli-env.js';
import { badInput } from '../sources/errors.js';
import {
  buildHostFunction,
  submitDelegated,
  type DelegatedSubmitStatus,
} from './sign-delegated.js';

export type ProveExpectation = 'success' | 'reject';

export interface ProveInput {
  readonly smartAccount: string;
  readonly signerSecret: string;
  readonly contextRuleIds: readonly number[];
  readonly contract: string;
  /** Function name and its stellar-cli style flags, e.g. ["transfer", "--from", "C…", …]. */
  readonly fnArgs: readonly string[];
  readonly expect: ProveExpectation;
  /**
   * Base64 SorobanTransactionData of an earlier passing capture. When given, a
   * call the account rejects in simulation is still submitted so the rejection
   * is recorded on-chain.
   */
  readonly footprintTemplate?: string;
  /**
   * Authorize with an empty signer set. The key named by `signerSecret` then
   * only pays the fee and is recorded as `feePayer`; `signer` is null.
   */
  readonly emptySignerSet?: boolean;
}

export interface ProveCapture {
  readonly schemaVersion: 1;
  readonly network: 'testnet';
  readonly capturedAt: string;
  readonly smartAccount: string;
  /** The Delegated(G) signer in the AuthPayload; null for an empty signer set. */
  readonly signer: string | null;
  /** Present only for an empty signer set: the key that paid the fee. */
  readonly feePayer?: string;
  readonly contextRuleIds: readonly number[];
  readonly call: { readonly contract: string; readonly fnArgs: readonly string[] };
  readonly expect: ProveExpectation;
  readonly status: DelegatedSubmitStatus;
  /** True when the outcome matches `expect`. */
  readonly asExpected: boolean;
  readonly txHash: string | null;
  readonly explorerUrl: string | null;
  readonly simulationError: string | null;
  /**
   * The contract that rejected the call and its error code: from the diagnostic
   * events of the FAILED transaction, or of the simulation when the call was
   * not submitted.
   */
  readonly rejection: ContractRejection | null;
  readonly transactionData: string | null;
  readonly raw: string;
}

export interface ContractRejection {
  readonly contract: string;
  readonly code: number;
}

/**
 * The first `error` diagnostic event carrying a contract error code. Events are
 * in emission order, so this is where the rejection originated (later events
 * are the host escalating it up the call stack).
 */
export function firstContractError(
  diagnosticEventsXdr: readonly string[],
): ContractRejection | null {
  for (const b64 of diagnosticEventsXdr) {
    const event = xdr.DiagnosticEvent.fromXDR(b64, 'base64').event();
    const id = event.contractId();
    const [name, error] = event.body().v0().topics();
    if (
      id === null ||
      name?.switch() !== xdr.ScValType.scvSymbol() ||
      name.sym().toString() !== 'error' ||
      error?.switch() !== xdr.ScValType.scvError() ||
      error.error().switch() !== xdr.ScErrorType.sceContract()
    ) {
      continue;
    }
    // The XDR typings declare Hash as Opaque[]; at runtime it is a Buffer.
    return {
      contract: StrKey.encodeContract(Buffer.from(id as unknown as Uint8Array)),
      code: error.error().contractCode(),
    };
  }
  return null;
}

export async function prove(input: ProveInput): Promise<ProveCapture> {
  if (input.fnArgs.length === 0) {
    throw badInput(
      'prove needs the call after `--`, e.g. -- transfer --from C… --to G… --amount 1',
    );
  }
  if (input.contextRuleIds.length === 0) {
    throw badInput('prove needs --rule-ids (one context rule id per auth context)');
  }
  const hostFunction = buildHostFunction(input.contract, input.fnArgs, input.signerSecret);
  const result = await submitDelegated({
    network: 'testnet',
    smartAccount: input.smartAccount,
    signerSecret: input.signerSecret,
    hostFunction,
    contextRuleIds: input.contextRuleIds,
    ...(input.emptySignerSet === true ? { emptySignerSet: true } : {}),
    ...(input.footprintTemplate !== undefined
      ? {
          submitOnReject: {
            footprintTemplate: xdr.SorobanTransactionData.fromXDR(
              input.footprintTemplate,
              'base64',
            ),
          },
        }
      : {}),
  });
  const rejected = result.status === 'FAILED' || result.status === 'REJECTED_IN_SIMULATION';
  const raw = result.raw.length > 0 ? (JSON.parse(result.raw) as Record<string, unknown>) : {};
  const eventsOf = (key: string): string[] => {
    const value = raw[key];
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  };
  // FAILED: the transaction's diagnostic events (on-chain). REJECTED_IN_SIMULATION:
  // the simulation's (not submitted).
  const rejection =
    result.status === 'FAILED'
      ? firstContractError(eventsOf('diagnosticEventsXdr'))
      : result.status === 'REJECTED_IN_SIMULATION'
        ? firstContractError(eventsOf('events'))
        : null;
  return {
    schemaVersion: 1,
    network: 'testnet',
    capturedAt: new Date().toISOString(),
    smartAccount: input.smartAccount,
    ...(input.emptySignerSet === true
      ? { signer: null, feePayer: Keypair.fromSecret(input.signerSecret).publicKey() }
      : { signer: Keypair.fromSecret(input.signerSecret).publicKey() }),
    contextRuleIds: input.contextRuleIds,
    call: { contract: input.contract, fnArgs: input.fnArgs },
    expect: input.expect,
    status: result.status,
    asExpected: input.expect === 'success' ? result.ok : rejected,
    txHash: result.txHash,
    explorerUrl: result.txHash !== null ? `${TESTNET_EXPLORER_TX}${result.txHash}` : null,
    simulationError: result.simulationError,
    rejection,
    transactionData: result.transactionData,
    raw: result.raw,
  };
}
