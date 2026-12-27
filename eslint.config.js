import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// These rules enforce the subject's constraints, not just style.
const noThis = {
  selector: 'ThisExpression:not(ClassDeclaration[superClass.name=/Error$/] ThisExpression)',
  message: 'The subject forbids `this` here, except in Error subclasses.',
}
const noForbiddenElements = {
  selector: 'JSXOpeningElement[name.name=/^(table|canvas|svg)$/]',
  message: 'The subject forbids <table>, <canvas> and <svg>.',
}

export default defineConfig(
  globalIgnores(['dist', 'coverage', 'art', 'test-results', 'playwright-report']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/client/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-restricted-syntax': ['error', noThis, noForbiddenElements],
      'no-restricted-imports': ['error', { patterns: ['**/server/**'] }],
    },
  },
  {
    files: ['src/shared/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', noThis],
      'no-restricted-imports': ['error', { patterns: ['**/server/**', '**/client/**'] }],
      'no-restricted-globals': ['error', 'Date', 'performance', 'setTimeout', 'setInterval'],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Shared code is pure: pass randomness in.' },
      ],
    },
  },
  {
    files: ['src/server/**/*.ts', 'e2e/**/*.ts', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
)
