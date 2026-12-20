import { defineConfig } from 'vitest/config';

// Tests for pure TypeScript logic only: no Angular TestBed and no DOM.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    setupFiles: ['vitest.setup.ts'],
    // `npm run test:coverage`: every source file counts, also those no test loads.
    coverage: {
      provider: 'v8',
      include: ['src/app/**/*.ts'],
      exclude: ['**/*.spec.ts'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
});
