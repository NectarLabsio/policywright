/**
 * Compose-only synthesis: stock OpenZeppelin policies only, for mainnet, where
 * no Policywright-built contract is deployed.
 */

import { describe, expect, it } from 'vitest';
import { emit } from '../src/emitter.js';
import { pipelineSimulate, pipelineSynthesize } from '../src/pipeline.js';
import { loadRecordedTx } from '../src/sources/recorded.js';
import { synthesize } from '../src/synthesizer.js';
import { DEFAULT_SYNTH_CONFIG } from '../src/types.js';

const SUBSCRIPTION = 'examples/live/2026-12-08/subscription/recorded.json';
const BLEND = 'examples/live/2026-12-08/blend/recorded.json';
const COMPOSE_ONLY = { ...DEFAULT_SYNTH_CONFIG, composeOnly: true };

describe('compose-only synthesis', () => {
  it('emits no generated policy on any rule or in the dry-run spec', () => {
    const tx = loadRecordedTx(SUBSCRIPTION);
    const spec = synthesize(tx, COMPOSE_ONLY, tx.timestamp ?? 0);
    expect(spec.policies.some((p) => p.kind === 'frequency-limit')).toBe(false);
    for (const rule of spec.ozContextRules) {
      expect(rule.policies.every((p) => p.policy.startsWith('stock:'))).toBe(true);
    }
    const transfer = spec.ozContextRules.find((r) => r.name === 'pw:transfer');
    expect(transfer?.policies.map((p) => p.policy)).toEqual(['stock:spending_limit']);
    expect(spec.notes.some((n) => n.startsWith('DELTA: compose-only'))).toBe(true);
  });

  it('renders no Rust policy, and the summary does not mention one', () => {
    const tx = loadRecordedTx(SUBSCRIPTION);
    const artifacts = emit(tx, synthesize(tx, COMPOSE_ONLY, 0));
    expect(artifacts.rustPolicy).toBeNull();
    expect(artifacts.summary).not.toContain('FrequencyLimitPolicy Rust');
    expect(artifacts.summary).toContain('Compose-only: no generated contract.');
    const generated = emit(tx, synthesize(tx, DEFAULT_SYNTH_CONFIG, 0)).summary;
    expect(generated).toContain('FrequencyLimitPolicy Rust is ILLUSTRATIVE');
  });

  it('warns that a rule left without a stock policy is signer-only', () => {
    const tx = loadRecordedTx(BLEND);
    const spec = synthesize(tx, COMPOSE_ONLY, 0);
    const claim = spec.ozContextRules.find((r) => r.name === 'pw:claim');
    expect(claim?.policies).toEqual([]);
    expect(spec.warnings.some((w) => w.includes('rule pw:claim carries no policy'))).toBe(true);
    expect(spec.warnings.some((w) => /limits call frequency/.test(w))).toBe(false);
  });

  it('drops the frequency check from the dry run and says so', () => {
    const result = pipelineSimulate({ inputPath: SUBSCRIPTION, config: { composeOnly: true } });
    const replay = result.results.find((r) => r.label === 'replay recorded flow');
    expect(replay?.decision).toBe('permit');
    expect(replay?.reason).toContain('compose-only: no frequency limit');
    expect(replay?.reason).not.toContain('frequency limits');
  });

  it('leaves the default output unchanged', () => {
    const r = pipelineSynthesize({ inputPath: SUBSCRIPTION });
    expect('composeOnly' in r.config).toBe(false);
    expect(r.artifacts.rustPolicy).not.toBeNull();
    expect(r.spec.policies.some((p) => p.kind === 'frequency-limit')).toBe(true);
  });
});
