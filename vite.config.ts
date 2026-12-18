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
      // В dev внешние файлы грузятся через Vite, чтобы не зависеть от CORS
      // бакета. В production код ходит в хранилище напрямую.
      '/vendor/auth-login.js': {
        target: 'https://storage.yandexcloud.net',
        changeOrigin: true,
        rewrite: () => '/computer-hearing/auth-login/auth-login.js',
      },
      '/vendor/auth-admin.js': {
        target: 'https://storage.yandexcloud.net',
        changeOrigin: true,
        rewrite: () => '/computer-hearing/auth-admin/auth-admin.js',
      },
      '/vendor/proxy-admin.js': {
        target: 'https://storage.yandexcloud.net',
        changeOrigin: true,
        rewrite: () => '/computer-hearing/proxy-admin/proxy-admin.js',
      },
      '/vendor/portal.json': {
        target: 'https://storage.yandexcloud.net',
        changeOrigin: true,
        rewrite: () => '/computer-hearing/portal.json',
      },
    },
  },
  test: {
    environment: 'jsdom',
    css: true,
    setupFiles: './src/test-setup.ts',
  },
});
