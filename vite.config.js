import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5205, strictPort: false, host: '127.0.0.1' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three';
        },
      },
    },
  },
});
