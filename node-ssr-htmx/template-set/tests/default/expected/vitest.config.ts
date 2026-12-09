import { defineConfig } from 'vitest/config';

export default defineConfig({
  // tsconfig.json only covers src/; test .tsx files need the same JSX runtime
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
    testTimeout: 120_000,
    hookTimeout: 180_000,
    fileParallelism: false,
    maxWorkers: 1,
    globalSetup: ['./tests/support/global-setup.ts'],
  },
});
