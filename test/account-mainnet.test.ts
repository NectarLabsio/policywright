/**
 * Mainnet rails for the commands that create and fund a smart account and run
 * `prove`: the account-wasm allowlist, the deploy encoding, contract-ID
 * derivation, the funding cap, the prove key rules, and the refusals that fire
 * before any network call. No test touches the network.
 */

import { createHash } from 'node:crypto';
import { Address, Keypair, scValToNative, xdr } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import {
  MAINNET_ACCOUNT_WASMS,
  buildAccountDeploy,
  checkAccountWasm,
  createSmartAccountFromWasm,
  deriveContractId,
} from '../src/account/create.js';
import {
  MAINNET_FUND_CAP_STROOPS,
  buildNativeTransfer,
  fundSmartAccount,
  parseFundAmount,
} from '../src/account/fund.js';
import { prove, resolveProveKeyVar } from '../src/install/prove.js';
import { requireSourceOnlyAuth, submitSourceSigned } from '../src/install/submit-source.js';

const OZ_073_ACCOUNT = '203e2970d9fed24fb5fca2e0aeebb3c1e4648b76dd6601567178e6474c9fec6f';
const OZ_1E5_ACCOUNT = '1b5f4534a76322da2ad7c745f6900857a6802b0ca79850c35a03561df997785a';
const OWNER = Keypair.random();
const MAINNET_IDENTITY = {
  secretKey: OWNER.secret(),
  publicKey: OWNER.publicKey(),
  network: 'mainnet' as const,
};
const SA = 'CDB2CVES2QMAL73US4EEAM43B4V3MBEP4K6I2UM7XZ25O4GGQE5CY3UG';

describe('account wasm allowlist', () => {
  it('admits only the reproduced OZ v0.7.3 account build on mainnet', () => {
    expect(Object.keys(MAINNET_ACCOUNT_WASMS)).toEqual([OZ_073_ACCOUNT]);
    expect(checkAccountWasm('mainnet', OZ_073_ACCOUNT)).toContain('v0.7.3 (252b35fe)');
  });

  it('refuses the 1e513890 build (GHSA-jpg9 range) and any other hash on mainnet', () => {
    expect(() => checkAccountWasm('mainnet', OZ_1E5_ACCOUNT)).toThrow(/not an allowed mainnet/);
    expect(() => checkAccountWasm('mainnet', 'ab'.repeat(32))).toThrow(/not an allowed mainnet/);
  });

  it('accepts any well-formed hash on testnet and rejects malformed ones', () => {
    expect(checkAccountWasm('testnet', OZ_1E5_ACCOUNT)).toBeNull();
    expect(() => checkAccountWasm('testnet', 'ABC')).toThrow(/64 lowercase hex/);
  });
});

describe('account deploy encoding', () => {
  it('deploys the wasm by hash with one Delegated signer and no policies', () => {
    const salt = Buffer.alloc(32, 7);
    const fn = buildAccountDeploy(OWNER.publicKey(), OZ_073_ACCOUNT, salt, OWNER.publicKey());
    expect(fn.switch()).toBe(xdr.HostFunctionType.hostFunctionTypeCreateContractV2());
    const args = fn.createContractV2();
    expect(args.executable().wasmHash().toString('hex')).toBe(OZ_073_ACCOUNT);
    const preimage = args.contractIdPreimage().fromAddress();
    expect(Address.fromScAddress(preimage.address()).toString()).toBe(OWNER.publicKey());
    expect(preimage.salt().equals(salt)).toBe(true);
    const [signers, policies] = args.constructorArgs();
    expect(scValToNative(signers!)).toEqual([['Delegated', OWNER.publicKey()]]);
    expect(policies!.map()).toEqual([]);
  });

  it('derives the contract IDs the Smart Account Kit published for its deterministic salts', () => {
    // docs/deployments-stellar-accounts-0.8-2026-10-25.md (stellar/smart-account-kit@0efdd609):
    // salt = sha256("smart-account-kit:<commit>:<network>:<role>"), deployer GAAH4OT3….
    const deployer = 'GAAH4OT36RRCCAGKARGPN2HLHT2NOBVFHO4GUHA6CF7UKQ4MMV24WQ4N';
    const salt = (network: string) =>
      createHash('sha256')
        .update(
          `smart-account-kit:ddc327eb92d63709436da3a8455f641c2d5476c5:${network}:spending-limit-policy`,
        )
        .digest();
    expect(salt('mainnet').toString('hex')).toBe(
      '992db11c0d1d639275c1611905884a2145149b29ca3e5115843d4ac8cbd1cd57',
    );
    expect(deriveContractId('mainnet', deployer, salt('mainnet'))).toBe(SA);
    expect(deriveContractId('testnet', deployer, salt('testnet'))).toBe(
      'CC3CEYQAP6NPNFIYSWL5MVZRCPJZGWX4XO7WDEJOUVGO2FZX5OONYPA5',
    );
  });
});

describe('account:fund', () => {
  it('caps mainnet at 5 XLM and needs a positive integer amount', () => {
    expect(MAINNET_FUND_CAP_STROOPS).toBe(50_000_000n);
    expect(parseFundAmount('50000000', 'mainnet')).toBe(50_000_000n);
    expect(() => parseFundAmount('50000001', 'mainnet')).toThrow(/capped at 5 XLM/);
    expect(parseFundAmount('500000000', 'testnet')).toBe(500_000_000n);
    for (const bad of [undefined, '0', '-1', '1.5', '1e7']) {
      expect(() => parseFundAmount(bad, 'testnet')).toThrow(/positive integer/);
    }
  });

  it('calls transfer(from, to, i128) on the native asset contract of the network', () => {
    const fn = buildNativeTransfer('mainnet', OWNER.publicKey(), SA, 12n);
    const call = fn.invokeContract();
    expect(Address.fromScAddress(call.contractAddress()).toString()).toBe(
      'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA',
    );
    expect(call.functionName().toString()).toBe('transfer');
    expect(call.args().map((a) => scValToNative(a) as unknown)).toEqual([
      OWNER.publicKey(),
      SA,
      12n,
    ]);
    expect(call.args()[2]!.switch()).toBe(xdr.ScValType.scvI128());
    const testnet = buildNativeTransfer('testnet', OWNER.publicKey(), SA, 12n).invokeContract();
    expect(Address.fromScAddress(testnet.contractAddress()).toString()).toBe(
      'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
    );
  });
});

describe('prove signing key', () => {
  it('defaults per network', () => {
    expect(resolveProveKeyVar('testnet', undefined, false)).toBe('STELLAR_SECRET_KEY');
    expect(resolveProveKeyVar('mainnet', undefined, false)).toBe('POLICYWRIGHT_MAINNET_SECRET_KEY');
  });

  it('accepts only POLICYWRIGHT_MAINNET_* entries on mainnet and no empty signer set', () => {
    expect(resolveProveKeyVar('mainnet', 'POLICYWRIGHT_MAINNET_DELEGATE_SECRET_KEY', false)).toBe(
      'POLICYWRIGHT_MAINNET_DELEGATE_SECRET_KEY',
    );
    expect(() => resolveProveKeyVar('mainnet', 'POLICYWRIGHT_DELEGATE_SECRET_KEY', false)).toThrow(
      /POLICYWRIGHT_MAINNET_\* entry/,
    );
    expect(() => resolveProveKeyVar('mainnet', undefined, true)).toThrow(/testnet only/);
    expect(resolveProveKeyVar('testnet', 'POLICYWRIGHT_OUTSIDER_SECRET_KEY', true)).toBe(
      'POLICYWRIGHT_OUTSIDER_SECRET_KEY',
    );
  });
});

describe('mainnet refusals before any network call', () => {
  it('account:create, account:fund, prove and the source submit need a confirmation', async () => {
    await expect(
      createSmartAccountFromWasm({ identity: MAINNET_IDENTITY, wasmHash: OZ_073_ACCOUNT }),
    ).rejects.toThrow(/needs a confirmation step/);
    await expect(
      createSmartAccountFromWasm({
        identity: MAINNET_IDENTITY,
        wasmHash: OZ_1E5_ACCOUNT,
        confirm: () => Promise.resolve(true),
      }),
    ).rejects.toThrow(/not an allowed mainnet/);
    await expect(
      fundSmartAccount({ identity: MAINNET_IDENTITY, smartAccount: SA, amount: 1n }),
    ).rejects.toThrow(/needs a confirmation step/);
    await expect(
      prove({
        network: 'mainnet',
        smartAccount: SA,
        signerSecret: OWNER.secret(),
        contextRuleIds: [0],
        contract: SA,
        fnArgs: ['transfer'],
        expect: 'success',
      }),
    ).rejects.toThrow(/needs a confirmation step/);
    await expect(
      submitSourceSigned({
        network: 'mainnet',
        sourceSecret: OWNER.secret(),
        hostFunction: buildNativeTransfer('mainnet', OWNER.publicKey(), SA, 1n),
      }),
    ).rejects.toThrow(/needs a beforeSend confirmation/);
  });

  it('refuses simulated auth that needs an address other than the source', () => {
    const invocation = new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        buildNativeTransfer('testnet', OWNER.publicKey(), SA, 1n).invokeContract(),
      ),
      subInvocations: [],
    });
    const sourceEntry = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: invocation,
    });
    const addressEntry = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
        new xdr.SorobanAddressCredentials({
          address: Address.fromString(SA).toScAddress(),
          nonce: xdr.Int64.fromString('1'),
          signatureExpirationLedger: 1,
          signature: xdr.ScVal.scvVoid(),
        }),
      ),
      rootInvocation: invocation,
    });
    expect(() => requireSourceOnlyAuth([sourceEntry])).not.toThrow();
    expect(() => requireSourceOnlyAuth([sourceEntry, addressEntry])).toThrow(
      /other than the transaction source/,
    );
  });
});
