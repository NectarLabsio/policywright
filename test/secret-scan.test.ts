/**
 * No Stellar secret seed is committed anywhere in the repository. Scans every
 * tracked text file for strings that decode as valid ed25519 secret seeds
 * (not merely S-prefixed base32), so it needs no knowledge of the real keys.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { StrKey } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';

const SEED_CANDIDATE = /\bS[A-Z2-7]{55}\b/g;
const BINARY = /\.(wasm|png|jpe?g|gif|webp|ico|pdf|mp4|mov|woff2?)$/i;
const MAX_BYTES = 8 * 1024 * 1024;

describe('secret hygiene', () => {
  it('no tracked file contains a valid Stellar secret seed', () => {
    const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
      .split('\0')
      .filter((f) => f.length > 0 && !BINARY.test(f));
    const leaks: string[] = [];
    for (const file of files) {
      let stat;
      try {
        stat = statSync(file);
      } catch {
        continue; // deleted in the working tree
      }
      // Submodule entries are tracked as directories.
      if (!stat.isFile() || stat.size > MAX_BYTES) continue;
      for (const match of readFileSync(file, 'utf8').matchAll(SEED_CANDIDATE)) {
        if (StrKey.isValidEd25519SecretSeed(match[0])) {
          leaks.push(`${file}: ${match[0].slice(0, 4)}…`);
        }
      }
    }
    expect(files.length).toBeGreaterThan(100);
    expect(leaks).toEqual([]);
  });
});
