import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // macOS writes AppleDouble (._*) sidecar files on this volume; they are
    // not test modules and fail collection if picked up.
    exclude: ['**/._*', '**/node_modules/**'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'text-summary'],
      // The synthesizer and simulator are the core logic; hold their coverage
      // high. The other floors sit just under the 2026-12-08 measurement for the
      // modules that shape what gets installed or verified (docs/COVERAGE-REPORT.md),
      // so a regression fails CI. The CLI, MCP server and live-RPC glue run in
      // subprocess and live tests that v8 does not attribute; they have no floor.
      thresholds: {
        'src/synthesizer.ts': { lines: 90, functions: 90, branches: 85, statements: 90 },
        'src/simulate.ts': { lines: 90, functions: 90, branches: 85, statements: 90 },
        'src/rust-policy.ts': { lines: 100, functions: 100, branches: 100, statements: 100 },
        'src/emitter.ts': { lines: 85, functions: 100, branches: 58, statements: 85 },
        'src/sources/decode.ts': { lines: 80, functions: 100, branches: 70, statements: 80 },
        'src/install/args.ts': { lines: 75, functions: 100, branches: 40, statements: 75 },
        'src/install/prepare.ts': { lines: 84, functions: 100, branches: 45, statements: 84 },
        'src/verify/diff.ts': { lines: 62, functions: 80, branches: 53, statements: 62 },
      },
    },
  },
});
