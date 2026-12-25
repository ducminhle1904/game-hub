import { defineConfig } from 'vitest/config';
export default defineConfig({
  cacheDir: process.env.NO_HMR ? 'node_modules/.vite-play' : undefined,
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  // NO_HMR=1 PORT=5201: bản chạy ổn định cho máy chơi thử, không tự tải lại khi file đổi
  server: { port: +(process.env.PORT ?? 5200), strictPort: true, ...(process.env.NO_HMR ? { hmr: false } : {}) },
  test: { include: ['tests/**/*.test.ts'] },
});
