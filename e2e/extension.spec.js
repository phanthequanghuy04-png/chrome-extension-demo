// E2E: load the built extension unpacked in a real Chromium, open the
// popup page, and check that notes can be added and survive a reload.
// Run with: npm run build && npm run test:e2e
import { test, expect, chromium } from '@playwright/test'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const distDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')

// Use the Chromium already in the Playwright browser cache if present,
// so the e2e run does not need to download a browser.
const cachedChrome = join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome')

test('popup loads unpacked, adds a note, and the note survives a reload', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'quick-notes-e2e-'))
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    ...(existsSync(cachedChrome) ? { executablePath: cachedChrome } : {}),
    args: [
      `--disable-extensions-except=${distDir}`,
      `--load-extension=${distDir}`,
      '--no-first-run',
    ],
  })

  // The extension id comes from the background service worker URL.
  const worker = context.serviceWorkers()[0]
    || (await context.waitForEvent('serviceworker', { timeout: 15000 }))
  const extensionId = new URL(worker.url()).hostname
  expect(extensionId).toBeTruthy()

  const errors = []
  const page = await context.newPage()
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  // The popup as a tab (same HTML/JS as the real popup).
  await page.goto(`chrome-extension://${extensionId}/index.html`)
  await expect(page.locator('h1')).toContainText('Quick Notes')

  await page.locator('.composer textarea').fill('E2E note: buy milk')
  await page.locator('button.add').click()
  await expect(page.locator('.list li p').first()).toContainText('E2E note: buy milk')
  await expect(page.locator('.list li time').first()).not.toBeEmpty()

  // Reload: the note must persist (chrome.storage.local).
  await page.reload()
  await expect(page.locator('.list li p').first()).toContainText('E2E note: buy milk')

  // Search narrows the list.
  await page.locator('.search').fill('milk')
  await expect(page.locator('.list li')).toHaveCount(1)
  await page.locator('.search').fill('zzz-no-match')
  await expect(page.locator('.empty')).toContainText('No notes match')
  await page.locator('.search').fill('')

  // Edit the note inline.
  await page.locator('.list li button.edit').click()
  await page.locator('.editor textarea').fill('E2E note: buy oat milk')
  await page.locator('button.save-edit').click()
  await expect(page.locator('.list li p').first()).toContainText('E2E note: buy oat milk')

  // Pin it, then delete it.
  await page.locator('.list li button.pin').click()
  await expect(page.locator('.list li button.pin').first()).toContainText('Pinned')
  await page.locator('.list li button.delete').click()
  await expect(page.locator('.list')).toHaveCount(0)

  // Options page loads.
  await page.goto(`chrome-extension://${extensionId}/options.html`)
  await expect(page.locator('h1')).toContainText('Options')
  await expect(page.locator('.choice')).toHaveCount(2)

  expect(errors).toEqual([])
  await context.close()
})
