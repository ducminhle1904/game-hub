import { defineConfig } from 'vite';
export default defineConfig({
  root: 'client',
  build: { target: 'es2022', outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: { host: true, port: 5190, strictPort: true, proxy: { '/ws': { target: 'ws://localhost:5191', ws: true } } },
  test: { root: '.', include: ['tests/**/*.test.ts'] },
} as import('vite').UserConfig);
