import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

// background.js / content.js / lib/*.js are plain extension scripts, not
// bundled by Vite: copy them verbatim into dist/ so the manifest and
// chrome.scripting.executeScript can reference them by stable file names.
function copyExtensionFiles() {
  const files = ['background.js', 'content.js', 'lib/notes.js', 'lib/storage.js']
  return {
    name: 'copy-extension-files',
    closeBundle() {
      for (const file of files) {
        const dest = join('dist', file)
        mkdirSync(dirname(dest), { recursive: true })
        copyFileSync(join('src', file), dest)
      }
    },
  }
}

// Build output goes straight into dist/ as a loadable Chrome extension:
// index.html (popup) + options.html + assets + manifest.json + icons.
export default defineConfig({
  plugins: [react(), copyExtensionFiles()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: 'index.html',
        options: 'options.html',
      },
    },
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.js'],
  },
})
