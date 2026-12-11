import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client',
  server: { host: '127.0.0.1', proxy: { '/api': 'http://127.0.0.1:4000' } },
  build: { outDir: '../dist', emptyOutDir: true },
});
