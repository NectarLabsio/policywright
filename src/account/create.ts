/**
 * Create an OZ smart account with a single Delegated(G…) signer on its Default
 * rule and an empty policies map. Two paths:
 *
 * - {@link createSmartAccount}: testnet only. Uploads and deploys the
 *   repository's own account wasm with stellar-cli.
 * - {@link createSmartAccountFromWasm}: deploys an instance of a wasm that is
 *   already uploaded, so nothing is uploaded. On mainnet the wasm must be in
 *   {@link MAINNET_ACCOUNT_WASMS}, and the fee is confirmed before signing.
 */

import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Address, StrKey, hash, xdr } from '@stellar/stellar-sdk';
import {
  EXPLORER_CONTRACT,
  EXPLORER_TX,
  type InstallIdentity,
  type InstallNetwork,
  requireTestnetIdentity,
  runStellarCli,
  TESTNET_EXPLORER_CONTRACT,
  TESTNET_EXPLORER_TX,
} from '../cli-env.js';
import { NETWORK_PASSPHRASES } from '../network.js';
import { badInput, networkError } from '../sources/errors.js';
import { buildDelegatedSignersArg } from '../install/args.js';
import type { DelegatedSubmitStatus, SubmitFeeEstimate } from '../install/sign-delegated.js';
import { submitSourceSigned } from '../install/submit-source.js';

/**
 * Account wasms a mainnet `account:create --wasm-hash` may instantiate. Each
 * is an OpenZeppelin example built from an OZ release tag, already uploaded to
 * mainnet by the Stellar Smart Account Kit, and rebuilt here byte for byte
 * (FACTS.md §7.13). No Policywright-authored wasm is uploaded or deployed.
 */
export const MAINNET_ACCOUNT_WASMS: Readonly<Record<string, string>> = {
  '203e2970d9fed24fb5fca2e0aeebb3c1e4648b76dd6601567178e6474c9fec6f':
    'OpenZeppelin/stellar-contracts v0.7.3 (252b35fe) examples/multisig-smart-account/account',
};

/** Signer::Delegated(G…), as the account's contract type encodes it. */
export function delegatedSignerScVal(publicKey: string): xdr.ScVal {
  return xdr.ScVal.scvVec([
    xdr.ScVal.scvSymbol('Delegated'),
    Address.fromString(publicKey).toScVal(),
  ]);
}

/**
 * CreateContractV2 host function: an instance of `wasmHash`, deployed by
 * `deployer` with `salt`, constructed with one Delegated signer and no policies.
 */
export function buildAccountDeploy(
  deployer: string,
  wasmHash: string,
  salt: Buffer,
  signer: string,
): xdr.HostFunction {
  return xdr.HostFunction.hostFunctionTypeCreateContractV2(
    new xdr.CreateContractArgsV2({
      contractIdPreimage: accountIdPreimage(deployer, salt),
      executable: xdr.ContractExecutable.contractExecutableWasm(Buffer.from(wasmHash, 'hex')),
      constructorArgs: [xdr.ScVal.scvVec([delegatedSignerScVal(signer)]), xdr.ScVal.scvMap([])],
    }),
  );
}

function accountIdPreimage(deployer: string, salt: Buffer): xdr.ContractIdPreimage {
  return xdr.ContractIdPreimage.contractIdPreimageFromAddress(
    new xdr.ContractIdPreimageFromAddress({
      address: Address.fromString(deployer).toScAddress(),
      salt,
    }),
  );
}

/** The C-address a deploy by `deployer` with `salt` produces on `network`. */
export function deriveContractId(network: InstallNetwork, deployer: string, salt: Buffer): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(Buffer.from(NETWORK_PASSPHRASES[network])),
      contractIdPreimage: accountIdPreimage(deployer, salt),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXDR()));
}

/** Validate a wasm hash for `network`; mainnet accepts only the allowlist. */
export function checkAccountWasm(network: InstallNetwork, wasmHash: string): string | null {
  if (!/^[0-9a-f]{64}$/.test(wasmHash)) {
    throw badInput(`--wasm-hash must be 64 lowercase hex characters (got "${wasmHash}")`);
  }
  if (network === 'testnet') {
    return MAINNET_ACCOUNT_WASMS[wasmHash] ?? null;
  }
  const source = MAINNET_ACCOUNT_WASMS[wasmHash];
  if (source === undefined) {
    throw badInput(
      `wasm ${wasmHash.slice(0, 8)}… is not an allowed mainnet account wasm. Allowed: ${Object.keys(
        MAINNET_ACCOUNT_WASMS,
      )
        .map((h) => `${h.slice(0, 8)}… (${MAINNET_ACCOUNT_WASMS[h]})`)
        .join('; ')}`,
    );
  }
  return source;
}

export interface AccountInstanceResult {
  readonly schemaVersion: 1;
  readonly network: InstallNetwork;
  readonly smartAccount: string;
  readonly signer: string;
  readonly wasmHash: string;
  /** Source build of the wasm when it is on the allowlist. */
  readonly wasmSource: string | null;
  readonly salt: string;
  readonly status: DelegatedSubmitStatus;
  readonly deployTxHash: string | null;
  readonly explorer: { readonly contract: string; readonly deployTx: string | null };
  readonly simulationError: string | null;
  readonly raw: string;
}

export interface AccountInstanceInput {
  readonly identity: InstallIdentity;
  readonly wasmHash: string;
  /** Summary of the deploy, then the fee; returns true to sign. Required on mainnet. */
  readonly confirm?: (summary: readonly string[], fee: SubmitFeeEstimate) => Promise<boolean>;
  readonly salt?: Buffer;
  readonly rpcUrl?: string;
}

/**
 * Deploy an instance of an already-uploaded account wasm. The identity's G key
 * deploys, pays, and becomes the Delegated signer on the Default rule.
 */
export async function createSmartAccountFromWasm(
  input: AccountInstanceInput,
): Promise<AccountInstanceResult> {
  const { identity, wasmHash } = input;
  const network = identity.network;
  const wasmSource = checkAccountWasm(network, wasmHash);
  if (network === 'mainnet' && input.confirm === undefined) {
    throw badInput('a mainnet account:create needs a confirmation step');
  }
  const salt = input.salt ?? randomBytes(32);
  const smartAccount = deriveContractId(network, identity.publicKey, salt);
  const confirm = input.confirm;
  const sent = await submitSourceSigned({
    network,
    sourceSecret: identity.secretKey,
    hostFunction: buildAccountDeploy(identity.publicKey, wasmHash, salt, identity.publicKey),
    ...(input.rpcUrl !== undefined ? { rpcUrl: input.rpcUrl } : {}),
    ...(confirm !== undefined
      ? {
          beforeSend: (fee: SubmitFeeEstimate) =>
            confirm(
              [
                `deploy smart account ${smartAccount}`,
                `  wasm ${wasmHash}${wasmSource !== null ? ` (${wasmSource})` : ''}`,
                `  Default rule signer: Delegated(${identity.publicKey})`,
              ],
              fee,
            ),
        }
      : {}),
  });
  return {
    schemaVersion: 1,
    network,
    smartAccount,
    signer: identity.publicKey,
    wasmHash,
    wasmSource,
    salt: salt.toString('hex'),
    status: sent.status,
    deployTxHash: sent.txHash,
    explorer: {
      contract: `${EXPLORER_CONTRACT[network]}${smartAccount}`,
      deployTx: sent.txHash !== null ? `${EXPLORER_TX[network]}${sent.txHash}` : null,
    },
    simulationError: sent.simulationError,
    raw: sent.raw,
  };
}

export interface AccountCreateResult {
  readonly schemaVersion: 1;
  readonly network: 'testnet';
  readonly smartAccount: string;
  readonly signer: string;
  readonly wasmPath: string;
  readonly wasmHash: string | null;
  readonly uploadTxHash: string | null;
  readonly deployTxHash: string | null;
  readonly explorer: {
    readonly contract: string;
    readonly deployTx: string | null;
  };
}

export interface AccountCreateInput {
  readonly network?: string;
  readonly wasmPath?: string;
  readonly cwd?: string;
  readonly evidencePath?: string;
}

function defaultWasmPath(cwd: string): string {
  return resolve(cwd, 'contracts/target/wasm32v1-none/release/oz_smart_account.wasm');
}

function appendEvidence(evidencePath: string, result: AccountCreateResult): void {
  mkdirSync(dirname(evidencePath), { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const block = `
### D2.5 account:create (${stamp})

| Field | Value |
| ----- | ----- |
| Smart account (C…) | \`${result.smartAccount}\` |
| Delegated signer (G…) | \`${result.signer}\` |
| Network | testnet |
| Deploy tx | \`${result.deployTxHash ?? 'n/a'}\` |
| Explorer (contract) | ${result.explorer.contract} |
| Explorer (deploy tx) | ${result.explorer.deployTx ?? 'n/a'} |
| Wasm | \`${result.wasmPath}\` |
| Wasm hash | \`${result.wasmHash ?? 'n/a'}\` |
| Source | \`npm run cli -- account:create\` (local-signer / stellar-cli) |

`;
  appendFileSync(evidencePath, block);

  const demoPath = resolve(dirname(evidencePath), 'demo-addresses.md');
  const demoLine = `- **Smart account:** \`${result.smartAccount}\` (deploy tx \`${result.deployTxHash ?? 'n/a'}\`, ${stamp})\n`;
  if (!existsSync(demoPath)) {
    writeFileSync(
      demoPath,
      `# Demo addresses (D2.5)\n\nSee also [EVIDENCE.md](./EVIDENCE.md).\n\n${demoLine}`,
    );
  } else {
    appendFileSync(demoPath, demoLine);
  }
}

/** Deploy oz-smart-account wasm with Delegated signer + empty policies. */
export function createSmartAccount(input: AccountCreateInput = {}): AccountCreateResult {
  const cwd = input.cwd ?? process.cwd();
  const identity = requireTestnetIdentity(input.network, cwd);
  const wasmPath = input.wasmPath ?? defaultWasmPath(cwd);
  if (!existsSync(wasmPath)) {
    throw badInput(
      `wasm not found at ${wasmPath} — run: (cd contracts && stellar contract build --package oz-smart-account)`,
    );
  }

  const signersArg = buildDelegatedSignersArg(identity.publicKey);
  const policiesArg = '{}';

  const deploy = runStellarCli(
    [
      'contract',
      'deploy',
      '--wasm',
      wasmPath,
      '--network',
      'testnet',
      '--',
      '--signers',
      signersArg,
      '--policies',
      policiesArg,
    ],
    identity.secretKey,
    { cwd },
  );

  if (!deploy.ok) {
    const err = deploy.stderr.replaceAll(identity.secretKey, '<STELLAR_SECRET_KEY>');
    throw networkError(`account:create deploy failed:\n${err}`);
  }

  const smartAccount = deploy.contractId;
  if (smartAccount === null || !smartAccount.startsWith('C')) {
    throw networkError(
      `account:create succeeded but no C-address on stdout: ${deploy.stdout.trim()}`,
    );
  }

  // Prefer the deploy (second) tx when upload+deploy both appear.
  const allTx = [
    ...`${deploy.stdout}\n${deploy.stderr}`.matchAll(/explorer\/testnet\/tx\/([0-9a-f]{64})/gi),
  ].map((m) => m[1]!);
  const uploadTxHash = allTx.length >= 2 ? allTx[0]! : null;
  const deployTxHash = allTx.length >= 1 ? allTx[allTx.length - 1]! : deploy.txHash;

  let wasmHash: string | null = null;
  const hashMatch = `${deploy.stdout}\n${deploy.stderr}`.match(/wasm hash ([0-9a-f]{64})/i);
  if (hashMatch?.[1] !== undefined) {
    wasmHash = hashMatch[1];
  } else {
    const shasum = spawnSync('shasum', ['-a', '256', wasmPath], { encoding: 'utf8' });
    if (shasum.status === 0) {
      wasmHash = shasum.stdout.split(/\s+/)[0] ?? null;
    }
  }

  const result: AccountCreateResult = {
    schemaVersion: 1,
    network: 'testnet',
    smartAccount,
    signer: identity.publicKey,
    wasmPath,
    wasmHash,
    uploadTxHash,
    deployTxHash,
    explorer: {
      contract: `${TESTNET_EXPLORER_CONTRACT}${smartAccount}`,
      deployTx: deployTxHash !== null ? `${TESTNET_EXPLORER_TX}${deployTxHash}` : null,
    },
  };

  const evidencePath = input.evidencePath ?? resolve(cwd, 'evidence/EVIDENCE.md');
  appendEvidence(evidencePath, result);

  // Ensure EVIDENCE points at demo-addresses when we created it.
  const evidenceBody = readFileSync(evidencePath, 'utf8');
  if (!evidenceBody.includes('demo-addresses.md')) {
    appendFileSync(
      evidencePath,
      `\nAlso see [demo-addresses.md](./demo-addresses.md) for the live C-address list.\n`,
    );
  }

  return result;
}
