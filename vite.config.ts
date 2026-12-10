import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // three.js lives in the lazily loaded CarViewer chunk (~650 kB)
    chunkSizeWarningLimit: 800,
  },
  server: {
    proxy: {
      // В dev форма входа грузится через Vite: у S3 CORS открыт только для
      // www.kuronami.fun. В production auth.ts ходит в хранилище напрямую.
      '/vendor/auth-login.js': {
        target: 'https://storage.yandexcloud.net',
        changeOrigin: true,
        rewrite: () => '/computer-hearing/auth-login/auth-login.js',
      },
    },
  },
  test: {
    environment: 'jsdom',
    css: true,
    setupFiles: './src/test-setup.ts',
  },
});
