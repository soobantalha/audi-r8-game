import { defineConfig } from 'vite'
import { gameAssets } from './tools/game-assets.mjs'
export default defineConfig({
  plugins: [gameAssets()],
  base: './',
  build: {
    copyPublicDir: false,
    target: 'es2022',
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: {
        index: 'index.html',
        play: 'play.html',
      },
      output: {
        manualChunks: {
          ui: ['react', 'react-dom/client'],
          engine: ['three'],
        },
      },
    },
  },
  worker: { format: 'es' },
})
