import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5180,
    // Reachable from other devices of the local network
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:34200',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
