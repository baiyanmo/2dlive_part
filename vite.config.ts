import { defineConfig } from 'vite'

export default defineConfig({
  assetsInclude: ['**/*.zip'],
  server: {
    host: true,
    watch: { ignored: ['**/airi/**'] },
  },
  optimizeDeps: {
    entries: ['index.html'],
  },
  build: {
    assetsInlineLimit: 0,
  },
})