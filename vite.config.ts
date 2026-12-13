import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    // Phaser y Three van en archivos aparte: cambian poco y el navegador los guarda en caché
    // entre versiones del juego.
    chunkSizeWarningLimit: 1600,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: { phaser: ['phaser'], three: ['three'] },
      },
    },
  },
});
