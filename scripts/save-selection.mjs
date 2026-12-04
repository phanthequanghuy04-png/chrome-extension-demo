// Save one selection via the REAL native context menu, with a human
// (or a parent agent) in the loop for the menu-item coordinates:
//   1. launch headed Chromium (fixed profile, so notes accumulate),
//   2. open <url>, select the first paragraph, right-click,
//   3. x11grab the screen to /tmp/menu.png and wait for /tmp/menu-click.txt
//      to appear with "x y" (the "Save selection to Quick Notes" row),
//   4. click there, then print how many saved notes the popup shows.
//
// Usage:
//   DISPLAY=:99 node scripts/save-selection.mjs <url> [fallback-url]
// The relay proxy on 127.0.0.1:18080 must be running (see /tmp/localproxy.py).
import { chromium } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = join(root, 'dist')
const cachedChrome = join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome')
const PROFILE = '/tmp/quick-notes-verify-profile'
const GRAB = '/tmp/menu.png'
const COORDS = '/tmp/menu-click.txt'

const url = process.argv[2]
const fallbackUrl = process.argv[3]
if (!url) throw new Error('usage: save-selection.mjs <url> [fallback-url]')

function x11grab(out) {
  const display = process.env.DISPLAY || ':99'
  spawnSync('ffmpeg', ['-y', '-f', 'x11grab', '-video_size', '1280x800', '-i', display, '-frames:v', '1', out], { stdio: 'pipe' })
}

async function waitForCoords() {
  const deadline = Date.now() + 10 * 60 * 1000
  while (Date.now() < deadline) {
    if (existsSync(COORDS)) {
      const [x, y] = readFileSync(COORDS, 'utf8').trim().split(/\s+/).map(Number)
      if (Number.isFinite(x) && Number.isFinite(y)) return { x, y }
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
  throw new Error('timed out waiting for /tmp/menu-click.txt')
}

const context = await chromium.launchPersistentContext(PROFILE, {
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
await page.goto(url, { timeout: 60000, waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)
const title = await page.title()
console.log('loaded:', url, '-> title:', JSON.stringify(title))
if (/wikimedia error|error/i.test(title) && fallbackUrl) {
  console.log('page is an error page, falling back to', fallbackUrl)
  await page.goto(fallbackUrl, { timeout: 60000, waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2000)
  console.log('fallback title:', JSON.stringify(await page.title()))
}
// Select the first VISIBLE paragraph with real text (Wikipedia's first
// <p> in the DOM is a hidden empty element) and right-click its middle.
const box = await page.evaluate(async () => {
  const p = [...document.querySelectorAll('p')].find(
    (el) => el.offsetParent !== null && el.textContent.trim().length > 80,
  )
  if (!p) return null
  // The page may have scrolled to an anchor (#Extensions): bring the
  // paragraph into the viewport before measuring it.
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
if (!box) throw new Error('no visible paragraph with text found on this page')
const clickX = box.x + box.width / 2
const clickY = box.y + Math.min(box.height / 2, 40)
await page.mouse.click(clickX, clickY, { button: 'right' })
await page.waitForTimeout(700)
if (existsSync(COORDS)) unlinkSync(COORDS)
x11grab(GRAB)
console.log(`right-clicked at ${Math.round(clickX)},${Math.round(clickY)} — menu grabbed to ${GRAB}`)
console.log('WRITE the "Save selection to Quick Notes" row SCREEN coordinates into /tmp/menu-click.txt as "x y"')
console.log('(Screen coords, as seen in the x11grab — NOT Playwright page coords.)')
const { x, y } = await waitForCoords()
console.log('clicking menu item at screen', x, y, 'via xdotool (real XTest events)')
const xclick = spawnSync('xdotool', ['mousemove', String(x), String(y), 'click', '1'], {
  env: { ...process.env, DISPLAY: process.env.DISPLAY || ':99' },
  encoding: 'utf8',
})
console.log(xclick.stdout || '', xclick.stderr || '')
await page.waitForTimeout(1500)

// Verify: open the popup and count notes that carry a source link.
const popup = await context.newPage()
await popup.goto(`chrome-extension://${extensionId}/index.html`)
await popup.waitForSelector('h1')
await popup.waitForTimeout(800)
const sources = await popup.locator('.list li a.source').allTextContents()
const total = await popup.locator('.list li').count()
console.log('notes in popup:', total, '| with source link:', JSON.stringify(sources))
await context.close()
console.log('done')
