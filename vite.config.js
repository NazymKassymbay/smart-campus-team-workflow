import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { explainApiPlugin } from './server/vitePlugin.js';

export default defineConfig({
  plugins: [explainApiPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        p12: resolve(import.meta.dirname, 'p12.html'), // Practice #12 single-room page
      },
    },
  },
});
