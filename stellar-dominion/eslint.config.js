// Static checks that catch the bugs a bundler lets through (e.g. an identifier used without import).
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'tools/**/dist/**', 'node_modules/**'] },
  {
    files: ['src/**/*.js', 'test/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser, ...globals.node } },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', varsIgnorePattern: '^_' }],
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
    },
  },
];
