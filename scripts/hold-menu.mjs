// Open the context menu on Wikipedia and KEEP the browser alive until
// /tmp/stop-menu.txt appears, so X11 click experiments can run against
// the live menu. Usage: DISPLAY=:99 node scripts/hold-menu.mjs
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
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
await context.waitForEvent('serviceworker', { timeout: 15000 }).catch(() => {})
const page = await context.newPage()
await page.goto('https://en.wikipedia.org/wiki/Chrome_extension', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
const box = await page.evaluate(async () => {
  const p = [...document.querySelectorAll('p')].find(
    (el) => el.offsetParent !== null && el.textContent.trim().length > 80,
  )
  p.scrollIntoView({ block: 'center' })
  await new Promise((r) => setTimeout(r, 400))
  const range = document.createRange()
  range.selectNodeContents(p)
  const sel = window.getSelection()
  sel.removeAllRanges()
  sel.addRange(range)
  const r = p.getBoundingClientRect()
  return { x: r.x, y: r.y, width: r.width, height: r.height }
})
console.log('right-clicking at', Math.round(box.x + box.width / 2), Math.round(box.y + Math.min(box.height / 2, 40)))
await page.mouse.click(box.x + box.width / 2, box.y + Math.min(box.height / 2, 40), { button: 'right' })
await page.waitForTimeout(700)
console.log('menu should be open now — remove /tmp/stop-menu.txt to stop')
console.log('(create it to stop: touch /tmp/stop-menu.txt)')
while (!existsSync('/tmp/stop-menu.txt')) {
  await new Promise((r) => setTimeout(r, 2000))
}
await context.close()
console.log('closed')
