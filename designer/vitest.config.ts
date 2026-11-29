import { defineConfig } from 'vitest/config';

// Tests for pure TypeScript logic only: no Angular TestBed and no DOM.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    setupFiles: ['vitest.setup.ts'],
  },
});
