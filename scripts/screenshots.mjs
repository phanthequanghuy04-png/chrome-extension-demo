// Manual verification + real screenshots for Quick Notes v2.
// Run headed under Xvfb, e.g.:
//   Xvfb :99 -screen 0 1280x800x24 &
//   DISPLAY=:99 node scripts/screenshots.mjs phase1
//   DISPLAY=:99 node scripts/screenshots.mjs phase2 --menu-x 640 --menu-y 300
//
// phase1: seeds manual notes, screenshots the popup, opens Wikipedia,
//         selects text, right-clicks, and x11grabs the native context menu.
//         (Selection saving itself is scripts/save-selection.mjs, which
//         waits for the menu-item coordinates in /tmp/menu-click.txt.)
// phase3: final pass on the fixed profile (/tmp/quick-notes-verify-profile)
//         used by save-selection.mjs — screenshots the popup with the
//         saved selections, verifies the export download, screenshots the
//         options page and chrome://extensions, renders the 440x280 tile.
import { chromium } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = join(root, 'dist')
const shotsDir = join(root, 'screenshots')
mkdirSync(shotsDir, { recursive: true })
mkdirSync(join(root, 'store-assets'), { recursive: true })

const cachedChrome = join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome')
const phase = process.argv[2] || 'phase1'
const arg = (name) => {
  const i = process.argv.indexOf(name)
  return i >= 0 ? Number(process.argv[i + 1]) : null
}

function x11grab(out) {
  const display = process.env.DISPLAY || ':99'
  const r = spawnSync('ffmpeg', ['-y', '-f', 'x11grab', '-video_size', '1280x800', '-i', display, '-frames:v', '1', out], { stdio: 'pipe' })
  if (r.status !== 0) console.log('ffmpeg grab failed:', r.stderr?.toString().slice(-300))
  else console.log('x11grab ->', out)
}

async function launch() {
  const userDataDir = mkdtempSync(join(tmpdir(), 'quick-notes-shots-'))
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    executablePath: cachedChrome,
    viewport: { width: 1280, height: 800 },
    // The sandbox reaches the internet through an egress proxy (env var).
    // Headed Chromium cannot tunnel to it directly, so tests run via a
    // loopback CONNECT relay on 127.0.0.1:18080 (see /tmp/localproxy.py)
    // started before this script. --ignore-certificate-errors is TEST
    // ONLY: the egress proxy intercepts TLS with a sandbox CA.
    args: [
      '--proxy-server=http://127.0.0.1:18080',
      '--ignore-certificate-errors',
      `--disable-extensions-except=${distDir}`,
      `--load-extension=${distDir}`,
      '--no-first-run',
      '--window-size=1280,800',
      '--window-position=0,0',
    ],
  })
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 15000 }))
  const extensionId = new URL(worker.url()).hostname
  console.log('extension id:', extensionId)
  return { context, extensionId }
}

async function openPopupPage(context, extensionId) {
  const page = await context.newPage()
  await page.goto(`chrome-extension://${extensionId}/index.html`)
  await page.waitForSelector('h1')
  return page
}

async function addNote(page, text) {
  await page.locator('.composer textarea').fill(text)
  await page.locator('button.add').click()
  await page.locator('.list li p', { hasText: text.slice(0, 20) }).waitFor({ timeout: 5000 })
}

// Select the first visible paragraph's text on the page, then right-click it.
// (The first <p> in the DOM is often a hidden empty element, e.g. Wikipedia.)
async function selectAndRightClick(page) {
  const box = await page.evaluate(async () => {
    const p = [...document.querySelectorAll('p')].find(
      (el) => el.offsetParent !== null && el.textContent.trim().length > 80,
    )
    if (!p) return null
    // The page may have scrolled to an anchor: bring the paragraph into
    // the viewport before measuring it.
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
  const x = box.x + box.width / 2
  const y = box.y + Math.min(box.height / 2, 40)
  await page.mouse.click(x, y, { button: 'right' })
  await page.waitForTimeout(700)
  return { x, y }
}

if (phase === 'phase1') {
  const { context, extensionId } = await launch()
  const page = await openPopupPage(context, extensionId)
  await addNote(page, 'Call the landlord about the broken heater before Friday')
  await addNote(page, 'Idea: landing page hero with the Hue riverside photo')
  await page.locator('.list li button.pin').first().click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(shotsDir, '01-popup.png') })
  console.log('shot 01-popup.png')

  await page.goto('https://en.wikipedia.org/wiki/Chrome_extension', { waitUntil: 'domcontentloaded' })
  await selectAndRightClick(page)
  x11grab(join(shotsDir, '02-context-menu.png'))
  await page.keyboard.press('Escape')
  await context.close()
  console.log('phase1 done — open screenshots/02-context-menu.png and note the menu item coordinates')
} else if (phase === 'phase3') {
  // Final pass on the FIXED profile used by scripts/save-selection.mjs,
  // so the popup shows the notes saved from real sites + 2 manual notes.
  const userDataDir = '/tmp/quick-notes-verify-profile'
  const context = await chromium.launchPersistentContext(userDataDir, {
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
  console.log('chrome version:', await context.newPage().then(async (p) => {
    const v = await p.evaluate(() => navigator.userAgent)
    await p.close()
    return v
  }))

  const popup = await openPopupPage(context, extensionId)
  const errors = []
  popup.on('pageerror', (e) => errors.push(String(e)))
  popup.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await addNote(popup, 'Call the landlord about the broken heater before Friday')
  await addNote(popup, 'Idea: landing page hero with the Hue riverside photo')
  await popup.locator('.list li a.source').first().waitFor({ timeout: 8000 })
  const sources = await popup.locator('.list li a.source').allTextContents()
  console.log('saved sources:', JSON.stringify(sources, null, 1))
  const count = await popup.locator('.list li').count()
  console.log('total notes in popup:', count)
  await popup.screenshot({ path: join(shotsDir, '03-saved-note.png') })
  console.log('shot 03-saved-note.png')

  // Export: click .txt export and confirm a real download happens.
  const download = popup.waitForEvent('download', { timeout: 10000 })
  await popup.locator('.toolbar button.tool').first().click()
  const dl = await download
  console.log('export download:', dl.suggestedFilename())
  await dl.saveAs(join(tmpdir(), dl.suggestedFilename()))
  console.log('console errors during popup session:', JSON.stringify(errors))

  // Options page.
  await popup.goto(`chrome-extension://${extensionId}/options.html`)
  await popup.waitForSelector('h1')
  await popup.screenshot({ path: join(shotsDir, '04-options.png') })
  console.log('shot 04-options.png')

  // chrome://extensions — the extension listed as loaded unpacked.
  await popup.goto('chrome://extensions')
  await popup.waitForTimeout(1500)
  await popup.screenshot({ path: join(shotsDir, '05-extensions-page.png') })
  console.log('shot 05-extensions-page.png')

  // Store tile 440x280, rendered from real HTML.
  const tile = await context.newPage()
  await tile.setViewportSize({ width: 440, height: 280 })
  await tile.setContent(`<body style="margin:0;width:440px;height:280px;background:#f59e0b;font-family:sans-serif;display:flex;align-items:center;justify-content:center;gap:20px;color:#fff">
    <div style="background:#fffbeb;border-radius:12px;padding:18px 20px;color:#1f2937;box-shadow:0 4px 16px rgba(0,0,0,.2)">
      <div style="font-size:15px;font-weight:700">📝 Quick Notes</div>
      <div style="font-size:12px;margin-top:6px">Save notes &amp; page links<br>in one click</div>
    </div>
    <div style="font-size:15px;line-height:1.5">Save selected text<br>+ page link<br>in one click.<br><b>No account.</b></div></body>`)
  await tile.screenshot({ path: join(root, 'store-assets', 'tile-440x280.png') })
  console.log('store tile rendered')
  await context.close()
  console.log('phase3 done')
} else {
  throw new Error('unknown phase: use phase1 or phase3 (selection saving is scripts/save-selection.mjs)')
}
