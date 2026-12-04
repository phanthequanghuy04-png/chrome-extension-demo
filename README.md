# Quick Notes — Chrome Extension Demo

**Manifest V3 • React 19 • Vite 8 • Permissions: storage + contextMenus + activeTab + scripting only**

A small productivity Chrome extension by
[Quang Huy Phan](https://github.com/phanthequanghuy04-png).
Click the extension icon and a popup opens where you can jot down quick
notes — or select text on any page, right-click, and save it together with
the page title and link. Notes are stored locally in your browser. There is
no account, no server, and no tracking.

**Status:** working demo, fully tested (Vitest 19/19, Playwright e2e 1/1).
**Not yet on the Chrome Web Store** — publishing needs the one-time $5
developer fee, which has not been paid. Until then, install it from source
(see [Install in Chrome](#install-in-chrome)).

## Links

- **Repository:** https://github.com/phanthequanghuy04-png/chrome-extension-demo
- **Author:** https://github.com/phanthequanghuy04-png
- **Privacy policy:** [PRIVACY.md](PRIVACY.md)

- **Store name:** Quick Notes — Save notes & page links in one click
- **Short description (100 chars):** “Jot quick notes in a popup. Save selected text + page link in one click. Stored locally, no account.”
- **Single purpose:** capture quick notes and save selected text from any page, stored locally in the browser.

## Screenshots

Real screenshots from Chrome 159 (load unpacked, 5 December 2026), all 1280×800.
Demo GIF (real screen recording, 10 s, add note → pin → search):

![Demo: add a note, pin it, search](screenshots/demo.gif)

| | |
|---|---|
| ![Popup with notes](screenshots/01-popup.png) | ![Context menu on a real page](screenshots/02-context-menu.png) |
| *Popup with notes, search, pin, export* | *Right-click menu on Wikipedia — “Save selection to Quick Notes”* |
| ![Saved note with title + URL](screenshots/03-saved-note.png) | ![Options page](screenshots/04-options.png) |
| *Saved selection from the Chromium Blog, with its source link* | *Storage choice (local / sync) and export* |
| ![Loaded unpacked in chrome://extensions](screenshots/05-extensions-page.png) | |
| *Quick Notes loaded unpacked in chrome://extensions* | |

## Features

**Popup (Tier 1)**

- Add a note (button, or `Ctrl`/`Cmd` + `Enter`), edit it inline, delete one note, or clear all
- Search notes (matches text, page title, and source URL)
- Pin a note to the top
- Creation timestamp on every note
- Export all notes as `.txt` or `.json`
- Compact popup (~380px wide)
- Notes persist across popup closes and Chrome restarts (`chrome.storage.local`)

**Beyond popup-only (Tier 2)**

- **Save selection:** select text on any page → right-click → **“Save selection to Quick Notes”** → a new note with the selected text + page title + source URL
- **Keyboard shortcut:** `Ctrl` + `Shift` + `Y` (`Cmd` + `Shift` + `Y` on Mac) opens the popup. Change it at `chrome://extensions/shortcuts`. (Note: `Ctrl+Shift+N` was the first choice, but Chrome reserves it for Incognito — it can never reach an extension, so it is deliberately not used.)
- **Background service worker:** only registers the context menu on install, injects the content script when you pick the menu item, and saves the selection the content script sends back. It keeps no state in memory.
- **Options page:** switch note storage between `chrome.storage.local` (this device only) and `chrome.storage.sync` (follows your Google account). Switching migrates your notes; if sync runs over its quota (~100 KB total, ~8 KB per note), notes stay stored locally instead of being lost.

## Permissions — why each one

| Permission | Why it is needed |
|---|---|
| `storage` | Save notes (`chrome.storage.local` / `chrome.storage.sync`). |
| `contextMenus` | Add “Save selection to Quick Notes” to the right-click menu. |
| `activeTab` | Read the text you selected on the tab where you used the context menu — only after you choose the menu item. |
| `scripting` | Run the small content script that reads your selected text, only when you choose the menu item. |

**What is deliberately NOT requested:** no host permissions (`host_permissions: []`),
no static content script (no `<all_urls>` in the manifest — the content script
is injected on demand with `chrome.scripting.executeScript()`), no `tabs`,
`history`, `cookies`, `webRequest`, or `debugger`. No remote code, no CDN, no
`eval()`, no obfuscation, no hard-coded API keys.

> Content script only reads text you selected when you choose “Save selection”
> from the context menu; it does not read pages automatically and sends no data
> anywhere. See [PRIVACY.md](PRIVACY.md).

## Tech stack

- React 19 + Vite 8, Chrome Extensions Manifest V3
- Plain JavaScript + JSDoc with `@types/chrome` (no framework migration)
- Pure, testable note logic in `src/lib/notes.js`
- Vitest for unit tests, Playwright for load-unpacked end-to-end tests
- No backend, no heavy UI dependency, no CDN

## Project structure

```
chrome-extension-demo/
├── index.html            # Popup entry point
├── options.html          # Options page entry point
├── public/
│   ├── manifest.json     # Manifest V3
│   └── icons/            # Extension icons (16/32/48/128px)
├── scripts/
│   ├── generate-icons.js # Generates the PNG icons with pure Node.js
│   ├── screenshots.mjs   # Headed-Chrome verification + screenshots (phases 1/3)
│   ├── save-selection.mjs# Save a selection via the real context menu (Xvfb + xdotool)
│   ├── check-storage.mjs # Dump chrome.storage from the verify profile
│   └── test-shortcut-sync.mjs # Verify the shortcut + the sync toggle
├── src/
│   ├── App.jsx           # Popup UI (add / edit / delete / search / pin / export)
│   ├── options.jsx       # Options UI (storage area, export, danger zone)
│   ├── main.jsx / options-main.jsx
│   ├── index.css / options.css
│   ├── background.js     # Service worker: context menu + messaging + shortcut
│   ├── content.js        # Reads the selected text, only when invoked
│   └── lib/
│       ├── notes.js      # Pure note logic (tested by Vitest)
│       └── storage.js    # chrome.storage wrapper + sync quota fallback
├── test/
│   └── notes.test.js     # Vitest unit tests
├── e2e/
│   └── extension.spec.js # Playwright load-unpacked test
├── screenshots/          # Real 1280×800 screenshots (see above)
├── store-assets/
│   └── tile-440x280.png  # Small promo tile for the Store listing
├── PRIVACY.md
└── dist/                 # Build output — the loadable extension folder
```

## Development

```bash
npm install
npm run dev      # Preview the popup in a browser tab (uses localStorage fallback)
npm run build    # Build the extension into dist/
npm test         # Vitest unit tests
npm run test:e2e # Playwright load-unpacked test (needs npm run build first)
```

The icons are generated by `scripts/generate-icons.js` (a small Node script that
draws a sticky-note PNG with no image libraries). Regenerate them with:

```bash
node scripts/generate-icons.js
```

## Install in Chrome

No store install yet — load it from source (takes about 2 minutes):

1. Clone this repo and run `npm install`, then `npm run build`.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the `dist/` folder of this project.
5. Click the **Quick Notes** icon in the toolbar to open the popup.

## How to use

1. Type a note in the text box.
2. Click **Add note** (or press `Ctrl`/`Cmd` + `Enter`).
3. Click **Pin** to keep a note on top, **Edit** to change it, or **✕** to delete it.
4. Use the search box to find notes.
5. To save text from a page: select it, right-click, choose **“Save selection to Quick Notes”**.
6. Press `Ctrl` + `Shift` + `Y` to open the popup from anywhere in Chrome.
7. **Export .txt / .json** downloads all notes; **Options** switches storage between local and sync.

## Tested

Tested on **5 December 2026** with **Google Chrome for Testing 159.0.8154.6**
(Chromium 159.0.0.0), load unpacked from `dist/` on a clean profile:

- `npm run build` — passes.
- `npm test` (Vitest) — **19/19 passed** (create/sort/search/pin/edit/delete/export, sync quota fallback, storage migration with mocked `chrome.storage`).
- `npm run test:e2e` (Playwright, headless) — **1/1 passed**: extension loads unpacked, popup adds a note, the note survives a reload, search narrows the list, inline edit, pin, delete, Options page loads, **0 console errors**.
- Headed real-Chrome check (Xvfb): popup add/edit/delete/search/pin/export all work; **export downloaded a real `quick-notes-2026-12-04.txt`** (exported 4 Dec 2026) with correct text, sources and timestamps; notes survive close/reopen.
- **Save selection from 2 real sites:** Wikipedia article “Google Chrome” (redirected from “Chrome extension”) and the Chromium Blog — both notes saved with the correct selected text, page title, and source URL (verified in the popup and in the exported file).
- Keyboard shortcut `Ctrl+Shift+Y` opens the popup (verified with a real keypress; `Ctrl+Shift+N` was rejected because Chrome reserves it for Incognito).
- Options sync toggle migrates notes local → sync (4 notes) and back to local, with the confirmation message.
- No console errors during the headed session. No excess permissions, no remote code, no hard-coded keys.

## Privacy

Quick Notes collects no data. Notes stay in your browser (or in Chrome sync,
only if you turn it on). Full policy: [PRIVACY.md](PRIVACY.md).

## Chrome Web Store — not published yet

Store assets are ready (`store-assets/tile-440x280.png`, 5 screenshots,
128×128 icon, ≤132-character description, privacy policy in this repo).
Publishing needs the one-time **$5 Chrome Web Store developer fee** — that
needs the user's decision first, so nothing has been published or paid.

## License

MIT
