/**
 * `simulate` must not print a self-contradicting report as if it were a
 * review. A recording that itself calls `set_admin` makes the harness's
 * "call to an unseen function" row permit — the scenario deviates from its
 * expected decision, and the CLI has to say so and exit 2.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pipelineVerifyScenarios, recordedTxToJson } from '../src/pipeline.js';
import { call, contractId, flow, makeTx, token } from './helpers.js';

const pool = contractId('pool');
const recording = makeTx({
  calls: [call(pool, 'claim'), call(pool, 'set_admin')],
  flows: [flow(token(contractId('tkn')), 'out', 100n)],
});

describe('dry-run deviations are surfaced, never dropped', () => {
  it('pipelineVerifyScenarios names the deviating scenario', () => {
    const { ok, failures } = pipelineVerifyScenarios({
      recordedTx: JSON.parse(recordedTxToJson(recording)) as unknown,
    });
    expect(ok).toBe(false);
    // The pool rule has no function-narrowing policy, so the harness expects a
    // flag; the recording scoped set_admin, so the call is permitted instead.
    expect(failures.join('\n')).toMatch(/call to an unseen function.*expected flag\/scope/);
  });

  it('the CLI prints the deviation and exits 2', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pw-sim-'));
    const input = join(dir, 'recording.json');
    writeFileSync(input, recordedTxToJson(recording));

    const run = spawnSync('npx', ['tsx', 'src/cli.ts', 'simulate', '--input', input], {
      encoding: 'utf8',
    });

    expect(run.status).toBe(2);
    expect(run.stdout).toMatch(/1 scenario\(s\) did not behave as the harness expected/);
    expect(run.stdout).toMatch(/call to an unseen function/);
  });

  it('the golden fixture has no deviations and exits 0', () => {
    const run = spawnSync('npx', ['tsx', 'src/cli.ts', 'simulate'], { encoding: 'utf8' });
    expect(run.status).toBe(0);
    expect(run.stdout).not.toMatch(/did not behave/);
  });
});
