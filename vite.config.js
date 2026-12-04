import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build output goes straight into dist/ as a loadable Chrome extension:
// index.html (popup) + assets + manifest.json + icons.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: 'index.html',
    },
  },
})
