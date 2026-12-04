// Read back the notes stored in the fixed verify profile by opening
// the popup page and dumping chrome.storage.local. Usage:
//   DISPLAY=:99 node scripts/check-storage.mjs
import { chromium } from '@playwright/test'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = join(root, 'dist')
const cachedChrome = join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome')

const context = await chromium.launchPersistentContext('/tmp/quick-notes-verify-profile', {
  headless: false,
  executablePath: cachedChrome,
  viewport: { width: 1280, height: 800 },
  args: [
    `--disable-extensions-except=${distDir}`,
    `--load-extension=${distDir}`,
    '--no-first-run',
    '--disable-session-crashed-bubble',
    '--window-size=1280,800',
    '--window-position=0,0',
  ],
})
const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 15000 }))
const stored = await worker.evaluate(async () => chrome.storage.local.get(null))
console.log(JSON.stringify(stored, null, 1))
await context.close()
