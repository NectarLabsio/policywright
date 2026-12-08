/**
 * Authorize and submit a smart-account call with a Delegated(G) signer.
 * stellar-cli cannot fill an OpenZeppelin `AuthPayload` or the nested G auth
 * entry ("Missing signing key for account C…"); this is the local signer that
 * FACTS.md §5.3 names as the fallback. The secret never leaves this process.
 *
 * Algorithm (stellar-accounts 0.7.3 `do_check_auth`, FACTS.md §7.2):
 * 1. Simulate the host function without auth (recording mode) to get the
 *    smart account's auth entry.
 * 2. Replace its void signature with AuthPayload { context_rule_ids, signers:
 *    { Delegated(G): [] } } — one rule id per auth context, in order.
 * 3. Add a nested G entry authorizing `__check_auth(auth_digest)`, where
 *    auth_digest = sha256(signature_payload ‖ XDR(context_rule_ids)).
 * 4. Re-simulate with both entries (enforcing mode: the account's signer check
 *    and policies run here), assemble, sign as fee payer, submit, poll.
 *
 * `submitOnReject` exists for enforcement proofs: when the authorized
 * simulation is rejected, the transaction is still submitted with a footprint
 * merged from a passing template, so the rejection is recorded on-chain.
 */

import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  Account,
  Address,
  BASE_FEE,
  Keypair,
  Operation,
  TransactionBuilder,
  hash,
  xdr,
} from '@stellar/stellar-sdk';
import { type InstallNetwork, runStellarCli, stellarCliNetworkArgs } from '../cli-env.js';
import {
  NETWORK_PASSPHRASES,
  fetchAccountSequence,
  fetchLatestLedger,
  rpcCall,
} from '../network.js';
import { badInput } from '../sources/errors.js';
import type { Network } from '../types.js';
import type { AddContextRuleArgs } from './args.js';

/** Ledgers the signatures stay valid for after the simulation's ledger. */
const SIGNATURE_LIFETIME_LEDGERS = 1000;
const POLL_ATTEMPTS = 30;
const POLL_INTERVAL_MS = 2000;

function randomNonce(): xdr.Int64 {
  const bytes = randomBytes(8);
  const view = new DataView(bytes.buffer, bytes.byteOffset, 8);
  return xdr.Int64.fromString(view.getBigInt64(0, false).toString());
}

/** sha256(signature_payload ‖ XDR(Vec<u32> context_rule_ids)) — stellar-accounts 0.7.x. */
export function buildAuthDigest(
  signaturePayload: Buffer,
  contextRuleIds: readonly number[],
): Buffer {
  const ruleIdsXdr = xdr.ScVal.scvVec(contextRuleIds.map((id) => xdr.ScVal.scvU32(id))).toXDR();
  return hash(Buffer.concat([signaturePayload, ruleIdsXdr]));
}

/**
 * OZ `AuthPayload` with one Delegated(G) signer (empty signature bytes), or
 * with an empty signer set when `delegatedG` is null.
 */
export function buildAuthPayload(
  delegatedG: string | null,
  contextRuleIds: readonly number[],
): xdr.ScVal {
  const signers =
    delegatedG === null
      ? []
      : [
          new xdr.ScMapEntry({
            key: xdr.ScVal.scvVec([
              xdr.ScVal.scvSymbol('Delegated'),
              Address.fromString(delegatedG).toScVal(),
            ]),
            val: xdr.ScVal.scvBytes(Buffer.alloc(0)),
          }),
        ];
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol('context_rule_ids'),
      val: xdr.ScVal.scvVec(contextRuleIds.map((id) => xdr.ScVal.scvU32(id))),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol('signers'),
      val: xdr.ScVal.scvMap(signers),
    }),
  ]);
}

function accountSignatureScVal(publicKeyBytes: Buffer, signatureBytes: Buffer): xdr.ScVal {
  return xdr.ScVal.scvVec([
    xdr.ScVal.scvMap([
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol('public_key'),
        val: xdr.ScVal.scvBytes(publicKeyBytes),
      }),
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol('signature'),
        val: xdr.ScVal.scvBytes(signatureBytes),
      }),
    ]),
  ]);
}

function authorizationPayload(
  networkPassphrase: string,
  nonce: xdr.Int64,
  expiration: number,
  invocation: xdr.SorobanAuthorizedInvocation,
): Buffer {
  const preimage = xdr.HashIdPreimage.envelopeTypeSorobanAuthorization(
    new xdr.HashIdPreimageSorobanAuthorization({
      networkId: hash(Buffer.from(networkPassphrase)),
      nonce,
      signatureExpirationLedger: expiration,
      invocation,
    }),
  );
  return hash(preimage.toXDR());
}

/** Temporary nonce ledger key an address-credential auth entry consumes. */
function nonceKey(address: string, nonce: xdr.Int64): xdr.LedgerKey {
  return xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(address).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyNonce(new xdr.ScNonceKey({ nonce })),
      durability: xdr.ContractDataDurability.temporary(),
    }),
  );
}

/**
 * Union of footprints and summed resources. Used only for `submitOnReject`:
 * the authorized simulation of a rejected call returns no transaction data,
 * so the footprint comes from a passing template (smart-account rule and
 * policy storage) plus the unauthorized recording simulation (this call's
 * contract storage) plus both nonce keys.
 */
export function mergeTransactionData(
  parts: readonly xdr.SorobanTransactionData[],
  extraReadWrite: readonly xdr.LedgerKey[],
): xdr.SorobanTransactionData {
  const readWrite = new Map<string, xdr.LedgerKey>();
  const readOnly = new Map<string, xdr.LedgerKey>();
  let instructions = 0;
  let diskReadBytes = 0;
  let writeBytes = 0;
  let resourceFee = 0n;
  for (const part of parts) {
    const res = part.resources();
    for (const key of res.footprint().readWrite()) readWrite.set(key.toXDR('base64'), key);
    for (const key of res.footprint().readOnly()) readOnly.set(key.toXDR('base64'), key);
    instructions += res.instructions();
    diskReadBytes += res.diskReadBytes();
    writeBytes += res.writeBytes();
    resourceFee += BigInt(part.resourceFee().toString());
  }
  for (const key of extraReadWrite) readWrite.set(key.toXDR('base64'), key);
  for (const id of readWrite.keys()) readOnly.delete(id);
  return new xdr.SorobanTransactionData({
    ext: new xdr.SorobanTransactionDataExt(0),
    resources: new xdr.SorobanResources({
      footprint: new xdr.LedgerFootprint({
        readOnly: [...readOnly.values()],
        readWrite: [...readWrite.values()],
      }),
      instructions,
      diskReadBytes,
      writeBytes,
    }),
    resourceFee: xdr.Int64.fromString((resourceFee * 2n).toString()),
  });
}

export interface SimulationResponse {
  readonly results?: ReadonlyArray<{ readonly auth?: readonly string[] }>;
  readonly transactionData?: string;
  readonly minResourceFee?: string;
  readonly latestLedger?: number;
  readonly error?: string;
}

export interface DelegatedSubmitInput {
  readonly network: Network;
  readonly rpcUrl?: string;
  readonly smartAccount: string;
  /** Secret of the Delegated(G) signer. The same key pays the fee. */
  readonly signerSecret: string;
  readonly hostFunction: xdr.HostFunction;
  /** One rule id per auth context of the account's `__check_auth`, in order. */
  readonly contextRuleIds: readonly number[];
  /** Submit even when the authorized simulation rejects the call. */
  readonly submitOnReject?: { readonly footprintTemplate: xdr.SorobanTransactionData };
  /**
   * Authorize with an empty signer set: no Delegated signer in the AuthPayload
   * and no nested G entry. The key only pays the fee. This tests whether a
   * rule's policies refuse a call that no rule signer authenticated.
   */
  readonly emptySignerSet?: boolean;
  /**
   * Called with the simulated fee after the enforcing simulation and before
   * the transaction is signed. Returning false stops the submit (DECLINED).
   * The mainnet install path requires it, to show the cost and ask first.
   */
  readonly beforeSend?: (fee: SubmitFeeEstimate) => Promise<boolean>;
}

export interface SubmitFeeEstimate {
  /** Inclusion fee plus resource fee, in stroops: the fee the transaction carries. */
  readonly totalStroops: bigint;
  readonly resourceStroops: bigint;
}

export type DelegatedSubmitStatus =
  | 'SUCCESS'
  | 'FAILED'
  | 'REJECTED_IN_SIMULATION'
  | 'DECLINED'
  | 'SEND_ERROR'
  | 'TIMEOUT';

export interface DelegatedSubmitResult {
  readonly ok: boolean;
  readonly status: DelegatedSubmitStatus;
  readonly txHash: string | null;
  /** Error text of the authorized (enforcing) simulation; names the contract error. */
  readonly simulationError: string | null;
  /** Base64 SorobanTransactionData the submitted transaction carried. */
  readonly transactionData: string | null;
  /** Raw getTransaction / sendTransaction body, for captures. */
  readonly raw: string;
}

export function fail(
  status: DelegatedSubmitStatus,
  fields: Partial<Omit<DelegatedSubmitResult, 'ok' | 'status'>>,
): DelegatedSubmitResult {
  return {
    ok: false,
    status,
    txHash: null,
    simulationError: null,
    transactionData: null,
    raw: '',
    ...fields,
  };
}

/** Authorize `hostFunction` on behalf of the smart account and submit it. */
export async function submitDelegated(input: DelegatedSubmitInput): Promise<DelegatedSubmitResult> {
  const { network, rpcUrl, smartAccount } = input;
  const passphrase = NETWORK_PASSPHRASES[network];
  const keypair = Keypair.fromSecret(input.signerSecret);
  const signer = keypair.publicKey();
  const sequence = await fetchAccountSequence(network, signer, rpcUrl);

  const buildTx = (
    auth: xdr.SorobanAuthorizationEntry[],
    fee: string,
    sorobanData?: xdr.SorobanTransactionData,
  ) =>
    // A fresh Account per build: TransactionBuilder increments the sequence.
    new TransactionBuilder(new Account(signer, sequence), {
      fee,
      networkPassphrase: passphrase,
      ...(sorobanData !== undefined ? { sorobanData } : {}),
    })
      .addOperation(Operation.invokeHostFunction({ func: input.hostFunction, auth }))
      .setTimeout(180)
      .build();

  const simulate = async (auth: xdr.SorobanAuthorizationEntry[]) =>
    (await rpcCall(
      network,
      'simulateTransaction',
      { transaction: buildTx(auth, BASE_FEE).toXDR() },
      rpcUrl,
    )) as SimulationResponse;

  // 1. Recording simulation: which auth entries does the call need?
  const recording = await simulate([]);
  if (recording.error !== undefined || recording.transactionData === undefined) {
    return fail('REJECTED_IN_SIMULATION', {
      simulationError: recording.error ?? 'recording simulation returned no transaction data',
      raw: JSON.stringify(recording),
    });
  }
  const entries = (recording.results?.[0]?.auth ?? []).map((e) =>
    xdr.SorobanAuthorizationEntry.fromXDR(e, 'base64'),
  );
  const accountEntry = entries.find(
    (e) =>
      e.credentials().switch() === xdr.SorobanCredentialsType.sorobanCredentialsAddress() &&
      Address.fromScAddress(e.credentials().address().address()).toString() === smartAccount,
  );
  if (accountEntry === undefined) {
    throw badInput(`the call requires no authorization from ${smartAccount}`);
  }

  // 2–3. AuthPayload on the account entry + nested G entry over the digest.
  const latestLedger = recording.latestLedger ?? (await fetchLatestLedger(network, rpcUrl));
  const expiration = latestLedger + SIGNATURE_LIFETIME_LEDGERS;
  const accountCreds = accountEntry.credentials().address();
  accountCreds.signatureExpirationLedger(expiration);
  const authDigest = buildAuthDigest(
    authorizationPayload(
      passphrase,
      accountCreds.nonce(),
      expiration,
      accountEntry.rootInvocation(),
    ),
    input.contextRuleIds,
  );
  const emptySignerSet = input.emptySignerSet === true;
  accountCreds.signature(buildAuthPayload(emptySignerSet ? null : signer, input.contextRuleIds));

  const delegatedNonce = randomNonce();
  const delegatedInvocation = new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
      new xdr.InvokeContractArgs({
        contractAddress: Address.fromString(smartAccount).toScAddress(),
        functionName: '__check_auth',
        args: [xdr.ScVal.scvBytes(authDigest)],
      }),
    ),
    subInvocations: [],
  });
  const delegatedEntry = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({
        address: Address.fromString(signer).toScAddress(),
        nonce: delegatedNonce,
        signatureExpirationLedger: expiration,
        signature: accountSignatureScVal(
          Buffer.from(keypair.rawPublicKey()),
          keypair.sign(
            authorizationPayload(passphrase, delegatedNonce, expiration, delegatedInvocation),
          ),
        ),
      }),
    ),
    rootInvocation: delegatedInvocation,
  });
  // accountEntry was mutated in place, so `entries` already carries its signature.
  const auth = emptySignerSet ? entries : [...entries, delegatedEntry];

  // 4. Enforcing simulation: signer check and policies run here.
  const enforced = await simulate(auth);
  let sorobanData: xdr.SorobanTransactionData;
  let simulationError: string | null = null;
  if (enforced.error === undefined && enforced.transactionData !== undefined) {
    sorobanData = xdr.SorobanTransactionData.fromXDR(enforced.transactionData, 'base64');
  } else {
    simulationError = enforced.error ?? 'enforcing simulation returned no transaction data';
    if (input.submitOnReject === undefined) {
      return fail('REJECTED_IN_SIMULATION', { simulationError, raw: JSON.stringify(enforced) });
    }
    sorobanData = mergeTransactionData(
      [
        input.submitOnReject.footprintTemplate,
        xdr.SorobanTransactionData.fromXDR(recording.transactionData, 'base64'),
      ],
      [nonceKey(smartAccount, accountCreds.nonce()), nonceKey(signer, delegatedNonce)],
    );
  }

  const resourceStroops = BigInt(sorobanData.resourceFee().toString());
  const totalStroops = BigInt(BASE_FEE) + resourceStroops;
  if (
    input.beforeSend !== undefined &&
    !(await input.beforeSend({ totalStroops, resourceStroops }))
  ) {
    return fail('DECLINED', { simulationError, raw: '' });
  }
  const finalTx = buildTx(auth, totalStroops.toString(), sorobanData);
  finalTx.sign(keypair);
  return sendAndWait(network, finalTx.toXDR(), sorobanData, simulationError, rpcUrl);
}

/**
 * Send a signed transaction and poll `getTransaction` until it lands. Shared by
 * every submit path (delegated smart-account calls and source-signed calls).
 */
export async function sendAndWait(
  network: Network,
  signedXdr: string,
  sorobanData: xdr.SorobanTransactionData,
  simulationError: string | null,
  rpcUrl?: string,
): Promise<DelegatedSubmitResult> {
  const transactionData = sorobanData.toXDR('base64');
  const sent = (await rpcCall(network, 'sendTransaction', { transaction: signedXdr }, rpcUrl)) as {
    hash?: string;
    status?: string;
  };
  if (sent.status === 'ERROR' || sent.hash === undefined) {
    return fail('SEND_ERROR', {
      txHash: sent.hash ?? null,
      simulationError,
      transactionData,
      raw: JSON.stringify(sent),
    });
  }

  const txHash = sent.hash;
  for (let i = 0; i < POLL_ATTEMPTS; i += 1) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const got = (await rpcCall(network, 'getTransaction', { hash: txHash }, rpcUrl)) as {
      status?: string;
    };
    if (got.status === 'SUCCESS' || got.status === 'FAILED') {
      const ok = got.status === 'SUCCESS';
      return {
        ok,
        status: got.status,
        txHash,
        simulationError,
        transactionData,
        raw: JSON.stringify(got),
      };
    }
  }
  return fail('TIMEOUT', { txHash, simulationError, transactionData });
}

export interface DelegatedInstallInput {
  readonly smartAccount: string;
  readonly secretKey: string;
  readonly callArgs: AddContextRuleArgs;
  /** Context rule id that authorizes the mutation (constructor Default = 0). */
  readonly authContextRuleId?: number;
  /** Default testnet. */
  readonly network?: InstallNetwork;
  /** Passed to {@link submitDelegated}; required by the mainnet install path. */
  readonly beforeSend?: (fee: SubmitFeeEstimate) => Promise<boolean>;
}

export interface DelegatedInstallResult {
  readonly ok: boolean;
  readonly txHash: string | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly error: string | null;
}

/**
 * Encode one contract call with stellar-cli `--build-only` (it reads the
 * contract spec, so arguments are given as CLI flags) and return its host
 * function. The secret goes to stellar-cli via STELLAR_ACCOUNT, never argv.
 */
export function buildHostFunction(
  contractId: string,
  fnArgs: readonly string[],
  secretKey: string,
  network: InstallNetwork = 'testnet',
): xdr.HostFunction {
  const build = runStellarCli(
    [
      'contract',
      'invoke',
      '--id',
      contractId,
      ...stellarCliNetworkArgs(network),
      '--build-only',
      '--',
      ...fnArgs,
    ],
    secretKey,
  );
  const unsignedXdr = build.ok ? build.stdout.trim().split(/\s+/).pop() : undefined;
  if (unsignedXdr === undefined || unsignedXdr.length < 20) {
    throw badInput(
      `stellar contract invoke --build-only failed: ${build.ok ? 'no transaction XDR' : build.stderr.trim() || 'unknown error'}`,
    );
  }
  const op = TransactionBuilder.fromXDR(unsignedXdr, NETWORK_PASSPHRASES[network]).operations[0];
  if (op === undefined || op.type !== 'invokeHostFunction') {
    throw badInput('expected invokeHostFunction operation from build-only');
  }
  return op.func;
}

/**
 * Build one `add_context_rule` invocation and authorize and submit it through
 * {@link submitDelegated}. Mainnet only with a `beforeSend` confirmation.
 */
export async function submitAddContextRuleDelegated(
  input: DelegatedInstallInput,
): Promise<DelegatedInstallResult> {
  const network = input.network ?? 'testnet';
  if (network === 'mainnet' && input.beforeSend === undefined) {
    throw badInput('a mainnet install needs a beforeSend confirmation');
  }
  const policiesPath = join(tmpdir(), `pw-pol-${Date.now()}.json`);
  writeFileSync(policiesPath, input.callArgs.policies);
  let hostFunction: xdr.HostFunction;
  try {
    hostFunction = buildHostFunction(
      input.smartAccount,
      [
        'add_context_rule',
        '--context_type',
        input.callArgs.contextType,
        '--name',
        input.callArgs.name,
        '--valid_until',
        String(input.callArgs.validUntil),
        '--signers',
        input.callArgs.signers,
        '--policies-file-path',
        policiesPath,
      ],
      input.secretKey,
      network,
    );
  } catch (error) {
    return { ok: false, txHash: null, stdout: '', stderr: '', error: (error as Error).message };
  }

  const sent = await submitDelegated({
    network,
    smartAccount: input.smartAccount,
    signerSecret: input.secretKey,
    hostFunction,
    contextRuleIds: [input.authContextRuleId ?? 0],
    ...(input.beforeSend !== undefined ? { beforeSend: input.beforeSend } : {}),
  });
  return {
    ok: sent.ok,
    txHash: sent.txHash,
    stdout: sent.ok ? sent.raw : '',
    stderr: sent.ok ? '' : sent.raw,
    error: sent.ok
      ? null
      : `${sent.status}${sent.simulationError !== null ? `: ${sent.simulationError}` : ''}`,
  };
}
