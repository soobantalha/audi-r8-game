import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 600,
    rollupOptions: { output: { manualChunks: { ui: ['react', 'react-dom/client'], engine: ['three'] } } },
  },
  worker: { format: 'es' },
})
