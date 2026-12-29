import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Dependencies only point inwards, see docs/spec/architecture.md.
 * Lists for each layer what it must not import.
 */
const libraries = {
    react: ['react', 'react/*', 'react-dom', 'react-dom/*', 'react-i18next', 'i18next'],
    map: ['maplibre-gl', 'maplibre-gl/**'],
    infrastructure: ['peerjs', '@zip.js/*', '@zip.js/**'],
    state: ['zustand', 'zustand/*'],
};
const layer = (...names) => names.flatMap((name) => [`@/${name}`, `@/${name}/**`, `**/../${name}/**`]);

function forbid(files, group, message, ignores = []) {
    return {
        files,
        ignores: ['**/*.test.{ts,tsx}', ...ignores],
        rules: { 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] },
    };
}

export default tseslint.config(
    { ignores: ['dist', 'dist-e2e', 'node_modules', 'playwright-report', 'test-results'] },
    js.configs.recommended,
    {
        files: ['**/*.{ts,tsx}'],
        extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
        languageOptions: { parserOptions: { projectService: true } },
        rules: {
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
            '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
            ],
            '@typescript-eslint/consistent-type-imports': 'error',
            'no-console': 'error',
        },
    },
    { files: ['src/**/*.{ts,tsx}'], languageOptions: { globals: globals.browser } },
    { files: ['src/**/*.tsx', 'src/**/use*.ts'], extends: [reactHooks.configs.flat.recommended] },
    {
        // Callbacks in props are declared as methods, but never use `this`.
        files: ['src/{app,presentation,games}/**/*.{ts,tsx}'],
        rules: { '@typescript-eslint/unbound-method': 'off' },
    },
    { files: ['src/**/*.test.{ts,tsx}'], rules: { '@typescript-eslint/no-non-null-assertion': 'off' } },
    { files: ['scripts/**', '*.config.*', 'e2e/**'], languageOptions: { globals: globals.node } },

    forbid(
        ['src/domain/**'],
        [
            ...libraries.react,
            ...libraries.map,
            ...libraries.infrastructure,
            ...libraries.state,
            ...layer('application', 'infrastructure', 'presentation', 'games', 'app'),
        ],
        'The domain must not depend on anything else.',
    ),
    forbid(
        ['src/application/**'],
        [
            ...libraries.react,
            ...libraries.map,
            ...libraries.infrastructure,
            ...layer('infrastructure', 'presentation', 'games', 'app'),
        ],
        'The application layer may only use the domain.',
    ),
    forbid(
        ['src/infrastructure/**'],
        [...libraries.react, ...libraries.map, ...layer('presentation', 'games', 'app')],
        'The infrastructure may only use application and domain.',
    ),
    forbid(
        ['src/presentation/**'],
        [...libraries.infrastructure, ...libraries.map, ...layer('infrastructure', 'games', 'app')],
        'The presentation may only use application and domain, and only the widget `WorldMap` the map library.',
        ['src/presentation/widgets/WorldMap/**'],
    ),
    forbid(
        ['src/presentation/widgets/WorldMap/**'],
        [...libraries.infrastructure, ...layer('infrastructure', 'games', 'app')],
        'The presentation may only use application and domain.',
    ),
    forbid(
        ['src/games/*/**'],
        [...libraries.infrastructure, ...libraries.map, ...layer('infrastructure', 'games', 'app')],
        'A game may only use domain, application and the common widgets, and no code of other games.',
        ['src/games/*/logic/**'],
    ),
    forbid(
        ['src/games/*/logic/**'],
        [
            ...libraries.react,
            ...libraries.map,
            ...libraries.infrastructure,
            ...libraries.state,
            ...layer('infrastructure', 'presentation', 'games', 'app'),
        ],
        'The logic of a game is plain TypeScript. It may only use domain and application.',
    ),
    prettier,
);
