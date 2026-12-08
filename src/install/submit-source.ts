/**
 * Submit a host function whose only authorization is the transaction source:
 * a G account signing its own transaction. Two callers use it: deploying a
 * smart-account instance from an already-uploaded wasm (`account:create
 * --wasm-hash`) and moving native XLM from that G account into the smart
 * account (`account:fund`).
 *
 * Same shape as {@link submitDelegated}: simulate, read the fee, ask
 * `beforeSend`, sign, send, poll. Mainnet refuses to run without `beforeSend`.
 * The secret never leaves this process and is never printed.
 */

import {
  Account,
  BASE_FEE,
  Keypair,
  Operation,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk';
import type { InstallNetwork } from '../cli-env.js';
import { NETWORK_PASSPHRASES, fetchAccountSequence, rpcCall } from '../network.js';
import { badInput } from '../sources/errors.js';
import {
  type DelegatedSubmitResult,
  type SimulationResponse,
  type SubmitFeeEstimate,
  fail,
  sendAndWait,
} from './sign-delegated.js';

export interface SourceSubmitInput {
  readonly network: InstallNetwork;
  readonly rpcUrl?: string;
  /** Secret of the G account that is both the source and the only authorizer. */
  readonly sourceSecret: string;
  readonly hostFunction: xdr.HostFunction;
  /** Called with the simulated fee before signing. Required on mainnet. */
  readonly beforeSend?: (fee: SubmitFeeEstimate) => Promise<boolean>;
}

/**
 * Refuse simulated auth that needs anyone other than the transaction source.
 * Source-account credentials are covered by the transaction signature.
 */
export function requireSourceOnlyAuth(entries: readonly xdr.SorobanAuthorizationEntry[]): void {
  for (const entry of entries) {
    if (
      entry.credentials().switch() !== xdr.SorobanCredentialsType.sorobanCredentialsSourceAccount()
    ) {
      throw badInput(
        'this call needs authorization from an address other than the transaction source',
      );
    }
  }
}

export async function submitSourceSigned(input: SourceSubmitInput): Promise<DelegatedSubmitResult> {
  const { network, rpcUrl } = input;
  if (network === 'mainnet' && input.beforeSend === undefined) {
    throw badInput('a mainnet submit needs a beforeSend confirmation');
  }
  const passphrase = NETWORK_PASSPHRASES[network];
  const keypair = Keypair.fromSecret(input.sourceSecret);
  const source = keypair.publicKey();
  const sequence = await fetchAccountSequence(network, source, rpcUrl);

  const buildTx = (
    auth: xdr.SorobanAuthorizationEntry[],
    fee: string,
    sorobanData?: xdr.SorobanTransactionData,
  ) =>
    // A fresh Account per build: TransactionBuilder increments the sequence.
    new TransactionBuilder(new Account(source, sequence), {
      fee,
      networkPassphrase: passphrase,
      ...(sorobanData !== undefined ? { sorobanData } : {}),
    })
      .addOperation(Operation.invokeHostFunction({ func: input.hostFunction, auth }))
      .setTimeout(180)
      .build();

  const simulation = (await rpcCall(
    network,
    'simulateTransaction',
    { transaction: buildTx([], BASE_FEE).toXDR() },
    rpcUrl,
  )) as SimulationResponse;
  if (simulation.error !== undefined || simulation.transactionData === undefined) {
    return fail('REJECTED_IN_SIMULATION', {
      simulationError: simulation.error ?? 'simulation returned no transaction data',
      raw: JSON.stringify(simulation),
    });
  }
  const auth = (simulation.results?.[0]?.auth ?? []).map((e) =>
    xdr.SorobanAuthorizationEntry.fromXDR(e, 'base64'),
  );
  requireSourceOnlyAuth(auth);

  const sorobanData = xdr.SorobanTransactionData.fromXDR(simulation.transactionData, 'base64');
  const resourceStroops = BigInt(sorobanData.resourceFee().toString());
  const totalStroops = BigInt(BASE_FEE) + resourceStroops;
  if (
    input.beforeSend !== undefined &&
    !(await input.beforeSend({ totalStroops, resourceStroops }))
  ) {
    return fail('DECLINED', { raw: '' });
  }
  const finalTx = buildTx(auth, totalStroops.toString(), sorobanData);
  finalTx.sign(keypair);
  return sendAndWait(network, finalTx.toXDR(), sorobanData, null, rpcUrl);
}
