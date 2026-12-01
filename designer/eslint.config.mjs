// @ts-check
// ESLint for the designer: angular-eslint's recommended rules for the TypeScript and for the
// templates (the inline ones too), and eslint-config-prettier last, so that no rule argues with
// Prettier's layout. `npm run lint` runs it; `npm run format` is Prettier.
import { defineConfig } from 'eslint/config';
import angular from 'angular-eslint';
import prettier from 'eslint-config-prettier';

export default defineConfig(
  { ignores: ['dist/', '.angular/', '.firebase/', 'coverage/', 'public/'] },
  {
    files: ['**/*.ts'],
    extends: [angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended],
  },
  prettier,
);
