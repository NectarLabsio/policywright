/**
 * Decoders for committed `prove` captures, shared by the capture tests: the raw
 * RPC body, and the value movements in a transaction's result meta.
 */

import { StrKey, scValToNative, xdr } from '@stellar/stellar-sdk';
import type { ProveCapture } from '../src/install/prove.js';

export function rawOf(c: ProveCapture): {
  diagnosticEventsXdr?: string[];
  events?: string[];
  resultMetaXdr?: string;
} {
  return JSON.parse(c.raw) as ReturnType<typeof rawOf>;
}

/**
 * `token from -> to amount` for every SEP-41 `transfer` event in the result
 * meta, and `token from -> burn amount` for a `burn` (a Stellar Asset Contract
 * paying the asset's issuer emits `burn`, not `transfer`).
 */
export function transfers(c: ProveCapture): string[] {
  const metaXdr = rawOf(c).resultMetaXdr;
  if (metaXdr === undefined) return [];
  const meta = xdr.TransactionMeta.fromXDR(metaXdr, 'base64');
  const contractEvents: xdr.ContractEvent[] =
    meta.switch() === 4
      ? meta
          .v4()
          .operations()
          .flatMap((op) => op.events())
      : (meta.v3().sorobanMeta()?.events() ?? []);
  const out: string[] = [];
  for (const event of contractEvents) {
    const body = event.body().v0();
    const topics = body.topics().map((t) => scValToNative(t) as unknown);
    if (topics[0] !== 'transfer' && topics[0] !== 'burn') continue;
    const id = event.contractId();
    const token =
      id === null ? '?' : StrKey.encodeContract(Buffer.from(id as unknown as Uint8Array));
    const amount = String(scValToNative(body.data()) as bigint);
    const to = topics[0] === 'burn' ? 'burn' : String(topics[2]);
    out.push(`${token} ${String(topics[1])} -> ${to} ${amount}`);
  }
  return out;
}
