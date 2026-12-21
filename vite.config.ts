import { defineConfig } from 'vite';

// The web UI lives in web/. Its data comes from `npm run data` (scripts/build-web-data.mjs).
export default defineConfig({
  root: 'web',
  base: './', // relative paths, so dist/ can be hosted from any folder
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1300 }, // MapLibre alone is ~1 MB
});
