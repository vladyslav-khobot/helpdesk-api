import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import stylistic from '@stylistic/eslint-plugin';
import unusedImports from "eslint-plugin-unused-imports";

export default defineConfig({
  files: ['src/**/*.ts', 'db/**/*.ts', 'vitest.config.ts'],
  languageOptions: { parser: tseslint.parser },
  plugins: {
    '@typescript-eslint': tseslint.plugin,
    '@stylistic': stylistic,
    "unused-imports": unusedImports,
  },
  rules: {
    '@stylistic/object-curly-spacing': [
      'error',
      'always',
    ],
    '@stylistic/quotes': [
      'error',
      'single',
    ],
    '@stylistic/eol-last': [
      'error',
      'always',
    ],
    '@typescript-eslint/consistent-type-imports': [
      'error',
      {
        fixStyle: 'separate-type-imports',
        prefer: 'type-imports',
      }
    ],
    "@typescript-eslint/no-unused-vars": "off",
    "unused-imports/no-unused-imports": "error",
    "unused-imports/no-unused-vars": [
      "warn",
      {
        "vars": "all",
        "varsIgnorePattern": "^_",
        "args": "after-used",
        "argsIgnorePattern": "^_",
      },
    ]
  },
});
