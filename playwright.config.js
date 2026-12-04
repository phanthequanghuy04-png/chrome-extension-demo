import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Use the Chromium already in the Playwright browser cache if present,
// so the e2e run does not need to download a browser.
const cachedChrome = join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome')

export default defineConfig({
  testDir: './e2e',
  timeout: 60 * 1000,
  retries: 0,
  reporter: [['list']],
  use: {
    ...(existsSync(cachedChrome) ? { executablePath: cachedChrome } : {}),
  },
})
