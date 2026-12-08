/**
 * `account:fund`: move native XLM from the identity's G account into a smart
 * account, through the native asset's Stellar Asset Contract. A smart account
 * needs a balance before it can make the payment that `record` captures.
 *
 * Mainnet caps the amount at {@link MAINNET_FUND_CAP_STROOPS} (demo accounts
 * hold minimal XLM) and confirms the amount and fee before signing.
 */

import { Address, Asset, nativeToScVal, xdr } from '@stellar/stellar-sdk';
import { EXPLORER_TX, type InstallIdentity, formatXlm } from '../cli-env.js';
import { NETWORK_PASSPHRASES } from '../network.js';
import { badInput } from '../sources/errors.js';
import type { DelegatedSubmitStatus, SubmitFeeEstimate } from '../install/sign-delegated.js';
import { submitSourceSigned } from '../install/submit-source.js';

/** 5 XLM. */
export const MAINNET_FUND_CAP_STROOPS = 50_000_000n;

export function parseFundAmount(raw: string | undefined, network: 'testnet' | 'mainnet'): bigint {
  if (raw === undefined || !/^[1-9][0-9]*$/.test(raw)) {
    throw badInput('account:fund needs --amount <stroops>, a positive integer');
  }
  const amount = BigInt(raw);
  if (network === 'mainnet' && amount > MAINNET_FUND_CAP_STROOPS) {
    throw badInput(
      `mainnet account:fund is capped at ${formatXlm(MAINNET_FUND_CAP_STROOPS)} XLM (asked for ${formatXlm(amount)} XLM)`,
    );
  }
  return amount;
}

/** `transfer(from, to, amount)` on the native asset's SAC. */
export function buildNativeTransfer(
  network: 'testnet' | 'mainnet',
  from: string,
  to: string,
  amount: bigint,
): xdr.HostFunction {
  return xdr.HostFunction.hostFunctionTypeInvokeContract(
    new xdr.InvokeContractArgs({
      contractAddress: Address.fromString(
        Asset.native().contractId(NETWORK_PASSPHRASES[network]),
      ).toScAddress(),
      functionName: 'transfer',
      args: [
        Address.fromString(from).toScVal(),
        Address.fromString(to).toScVal(),
        nativeToScVal(amount, { type: 'i128' }),
      ],
    }),
  );
}

export interface FundResult {
  readonly schemaVersion: 1;
  readonly network: 'testnet' | 'mainnet';
  readonly from: string;
  readonly smartAccount: string;
  readonly amountStroops: string;
  readonly status: DelegatedSubmitStatus;
  readonly txHash: string | null;
  readonly explorerUrl: string | null;
  readonly simulationError: string | null;
  readonly raw: string;
}

export interface FundInput {
  readonly identity: InstallIdentity;
  readonly smartAccount: string;
  readonly amount: bigint;
  /** Required on mainnet. */
  readonly confirm?: (summary: readonly string[], fee: SubmitFeeEstimate) => Promise<boolean>;
}

export async function fundSmartAccount(input: FundInput): Promise<FundResult> {
  const { identity, smartAccount, amount } = input;
  const network = identity.network;
  if (!smartAccount.startsWith('C')) {
    throw badInput('account:fund needs --smart-account <C…>');
  }
  if (network === 'mainnet' && input.confirm === undefined) {
    throw badInput('a mainnet account:fund needs a confirmation step');
  }
  const confirm = input.confirm;
  const sent = await submitSourceSigned({
    network,
    sourceSecret: identity.secretKey,
    hostFunction: buildNativeTransfer(network, identity.publicKey, smartAccount, amount),
    ...(confirm !== undefined
      ? {
          beforeSend: (fee: SubmitFeeEstimate) =>
            confirm(
              [
                `transfer ${formatXlm(amount)} XLM (${amount} stroops)`,
                `  from ${identity.publicKey}`,
                `  to   ${smartAccount}`,
              ],
              fee,
            ),
        }
      : {}),
  });
  return {
    schemaVersion: 1,
    network,
    from: identity.publicKey,
    smartAccount,
    amountStroops: amount.toString(),
    status: sent.status,
    txHash: sent.txHash,
    explorerUrl: sent.txHash !== null ? `${EXPLORER_TX[network]}${sent.txHash}` : null,
    simulationError: sent.simulationError,
    raw: sent.raw,
  };
}
