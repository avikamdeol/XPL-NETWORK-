import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:1317',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/rpc0': {
        target: 'http://127.0.0.1:26657',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/rpc0/, ''),
      },
      '/rpc1': {
        target: 'http://127.0.0.1:26667',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/rpc1/, ''),
      },
      '/rpc2': {
        target: 'http://127.0.0.1:26677',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/rpc2/, ''),
      },
      '/indexer': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/indexer/, ''),
      },
      '/faucet': {
        target: 'http://127.0.0.1:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/faucet/, ''),
      },
    },
  },
  define: {
    global: 'globalThis',
  },
  resolve: {
    alias: {
      buffer: 'buffer',
    },
  },
  optimizeDeps: {
    include: ['buffer'],
  },
});
