import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist', 'playwright-report', 'test-results', 'delivery'] },
  ...tseslint.configs.recommended,
];
