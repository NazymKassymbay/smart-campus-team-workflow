import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'node_modules/', 'tools/'] },
  js.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { globals: { ...globals.browser } } },
  // Practice #12: manual copy of the Appsmith JS object — widgets and actions are Appsmith runtime globals
  { files: ['lowcode/**/*.js'], languageOptions: { globals: { StartInput: 'readonly', DurationInput: 'readonly', BlockedSwitch: 'readonly', storeValue: 'readonly', removeValue: 'readonly' } } },
  { files: ['server/**/*.js', '*.config.js', 'src/**/*.test.js'], languageOptions: { globals: { ...globals.node } } },
];
