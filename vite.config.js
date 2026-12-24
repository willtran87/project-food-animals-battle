import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5205,
    strictPort: false,
    host: '127.0.0.1',
    // Git Bash can drop a locked crash file here, and watching it stops the server.
    watch: { ignored: ['**/*.stackdump'] },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('node_modules/three')) return 'vendor-three';
          if (
            /\/src\/titans\/(tortoise|yeti|basilisk|mantis)-model\.js$/.test(norm) ||
            /\/src\/titans\/minion-models-[ab]\.js$/.test(norm)
          ) {
            return 'titan-models';
          }
          if (
            /\/src\/world\/(arena-arch|city-arch|campaign-arenas-[ab]|proving-ground|arena-data.*|campaign-arena-data.*)\.js$/.test(norm)
          ) {
            return 'arena-geo';
          }
          if (
            /\/src\/campaign\/(story-data|comic-data|comic-panel|comic-layers|comic-audio|dossier-data|course-specs).*\.js$/.test(norm)
          ) {
            return 'campaign-story';
          }
        },
      },
    },
  },
});
