import { defineConfig } from 'vitest/config';

// The specs of plain TypeScript logic: Node, no Angular TestBed and no DOM. The component specs
// (*.ui.spec.ts) run with Angular's runner in jsdom (angular.json, "test"); npm test runs both.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    exclude: ['**/*.ui.spec.ts', '**/node_modules/**'],
    setupFiles: ['vitest.setup.ts'],
    // `npm run test:coverage`: every source file counts, also those no test loads.
    coverage: {
      provider: 'v8',
      include: ['src/app/**/*.ts'],
      exclude: ['**/*.spec.ts'],
      reporter: ['json'],
      // scripts/coverage.mjs adds the component specs' run to this one.
      reportsDirectory: 'coverage/node',
    },
  },
});
