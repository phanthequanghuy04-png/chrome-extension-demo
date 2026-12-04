// Verify the fixed shortcut (Ctrl+Shift+Y) opens the popup and the
// Options sync toggle migrates notes to chrome.storage.sync.
// Run headed under Xvfb; grabs the screen after the shortcut keypress.
import { chromium } from '@playwright/test'
import { spawnSync } from 'node:child_process'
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
console.log('extension id:', extensionId)

const page = await context.newPage()
await page.goto('https://example.com', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)

// 1. Shortcut: real keypress via xdotool.
spawnSync('xdotool', ['key', 'ctrl+shift+y'], { env: { ...process.env, DISPLAY: process.env.DISPLAY || ':99' } })
await page.waitForTimeout(1500)
spawnSync('ffmpeg', ['-y', '-f', 'x11grab', '-video_size', '1280x800', '-i', process.env.DISPLAY || ':99', '-frames:v', '1', '/tmp/shortcut-y.png'], { stdio: 'pipe' })
console.log('grabbed /tmp/shortcut-y.png — the Quick Notes popup should be visible near the toolbar')
await page.keyboard.press('Escape')

// 2. Sync toggle: switch to sync in Options, then read both areas.
const options = await context.newPage()
await options.goto(`chrome-extension://${extensionId}/options.html`)
await options.waitForSelector('h1')
const before = await worker.evaluate(async () => ({
  local: (await chrome.storage.local.get('quickNotes')).quickNotes?.length ?? 0,
  sync: (await chrome.storage.sync.get('quickNotes')).quickNotes?.length ?? 0,
  settings: await chrome.storage.local.get('quickNotesSettings'),
}))
console.log('before toggle:', JSON.stringify(before))
await options.locator('.choice', { hasText: 'Sync across my Chrome browsers' }).locator('input').click()
await options.waitForTimeout(1500)
const after = await worker.evaluate(async () => ({
  local: (await chrome.storage.local.get('quickNotes')).quickNotes?.length ?? 0,
  sync: (await chrome.storage.sync.get('quickNotes')).quickNotes?.length ?? 0,
  settings: await chrome.storage.local.get('quickNotesSettings'),
}))
console.log('after toggle to sync:', JSON.stringify(after))
const msg = await options.locator('.message').textContent().catch(() => '(no message)')
console.log('options message:', msg)
// Switch back to local so the profile ends in its default state.
await options.locator('.choice', { hasText: 'On this device only' }).locator('input').click()
await options.waitForTimeout(1200)
const restored = await worker.evaluate(async () => ({
  local: (await chrome.storage.local.get('quickNotes')).quickNotes?.length ?? 0,
  settings: await chrome.storage.local.get('quickNotesSettings'),
}))
console.log('after toggle back to local:', JSON.stringify(restored))
await context.close()
console.log('done')
