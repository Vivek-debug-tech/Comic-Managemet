module.exports = {
  root: true,
  env: { browser: true, es2021: true, node: true },
  extends: ['eslint:recommended', 'plugin:react/recommended'],
  parserOptions: { ecmaVersion: 2021, sourceType: 'module' },
  plugins: ['react', 'import'],
  rules: {
    'no-duplicate-imports': 'error',
    'import/no-duplicates': 'error',
    'import/no-unresolved': 'off'
  },
  settings: { react: { version: 'detect' } }
}
