// Recordable demo: opens the popup in a tab and performs a short scripted
// sequence (add note -> pin -> search -> clear) for a screen-recording GIF.
// Run while ffmpeg records the Xvfb screen.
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
    '--proxy-server=http://127.0.0.1:18080',
    '--ignore-certificate-errors',
    `--disable-extensions-except=${distDir}`,
    `--load-extension=${distDir}`,
    '--no-first-run',
    '--disable-session-crashed-bubble',
    '--window-size=1280,800',
    '--window-position=0,0',
  ],
})
const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 15000 }))
const extensionId = new URL(worker.url()).hostname
const page = await context.newPage()
await page.goto(`chrome-extension://${extensionId}/index.html`)
await page.waitForSelector('h1')
await page.waitForTimeout(1500)
// Add a note.
await page.locator('textarea').fill('Demo: fix the hero spacing before Friday')
await page.waitForTimeout(800)
await page.locator('button', { hasText: 'Add note' }).click()
await page.waitForTimeout(1200)
// Pin the new note (first Pin button).
await page.locator('button', { hasText: 'Pin' }).first().click()
await page.waitForTimeout(1200)
// Search for a saved note.
await page.locator('input[placeholder*="Search"]').fill('android')
await page.waitForTimeout(1800)
// Clear the search to show all notes again.
await page.locator('input[placeholder*="Search"]').fill('')
await page.waitForTimeout(1500)
await context.close()
console.log('demo sequence done')
