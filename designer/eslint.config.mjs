// @ts-check
// ESLint for the designer: angular-eslint's recommended rules for the TypeScript and for the
// templates (the inline ones too), and eslint-config-prettier last, so that no rule argues with
// Prettier's layout. `npm run lint` runs it; `npm run format` is Prettier.
// On top: strict equality, const where nothing reassigns, no var, and no unused variables
// (typescript-eslint's rule, which knows types and decorators; tsc's noUnused* cover the same).
import { defineConfig } from 'eslint/config';
import angular from 'angular-eslint';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default defineConfig(
  { ignores: ['dist/', '.angular/', '.firebase/', 'coverage/', 'public/'] },
  {
    files: ['**/*.ts'],
    extends: [angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
      'no-var': 'error',
      '@typescript-eslint/no-unused-vars': 'error',
      // Angular 22 made OnPush the default; its update gave every component ChangeDetectionStrategy.Eager
      // to keep how the designer redraws (the fields change the design object in place). Moving to OnPush
      // is a change of its own, so the recommended rule against Eager is off until then.
      '@angular-eslint/prefer-on-push-component-change-detection': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended],
  },
  prettier,
);
