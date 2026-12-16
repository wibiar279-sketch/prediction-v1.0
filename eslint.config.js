import js from '@eslint/js';
import globals from 'globals';

export default [
    { ignores: ['dist/**', 'node_modules/**'] },
    js.configs.recommended,
    {
        files: ['src/js/**/*.js'],
        languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: globals.browser },
        rules: {
            'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none' }],
            'no-empty': ['error', { allowEmptyCatch: true }],
            eqeqeq: ['error', 'always', { null: 'ignore' }],
            'no-var': 'error',
            'prefer-const': ['error', { destructuring: 'all' }],
        },
    },
    {
        files: ['build.mjs', 'tools/**/*.mjs', 'tests/**/*.mjs', 'eslint.config.js'],
        languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
    },
];
