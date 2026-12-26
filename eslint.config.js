import globals from 'globals';

/** Линт JS-модулей: ловит то, что сборщик пропускает (неопределённые имена, присваивание импортам). */
export default [
  {
    files: ['src/**/*.js', 'server/**/*.mjs', 'tools/**/*.mjs'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser, ...globals.node, __g: 'readonly' } },
    rules: { 'no-undef': 'error', 'no-import-assign': 'error', 'no-const-assign': 'error' },
  },
];
