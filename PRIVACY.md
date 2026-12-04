# Privacy Policy — Quick Notes

**Last updated: 5 December 2026**

Quick Notes is a browser extension by Quang Huy Phan. It helps you capture
quick notes and save selected text from any page, storing everything locally
in your browser.

## What data the extension collects

**None.** Quick Notes does not collect, transmit, sell, or share any personal
data. There is no account, no server, no analytics, and no tracking.

## What is stored, and where

- Your notes (text, page title, source URL, creation time, pinned state)
  are stored in your browser using `chrome.storage.local` by default.
- If you enable **Sync** in Options, notes are stored with
  `chrome.storage.sync` instead, so Chrome can sync them across browsers
  signed in to the same Google account (subject to Chrome's sync quotas,
  about 100 KB total). If your notes exceed the sync quota, Quick Notes
  keeps them in local storage instead of losing them.
- Your storage-area choice is stored in `chrome.storage.local`.

Notes never leave your device except through Chrome's own sync mechanism
(when you turn Sync on) or when you explicitly use **Export .txt / .json**
to download your notes as a file.

## Permissions — why each one is needed

| Permission | Why |
|---|---|
| `storage` | Save your notes in the browser (`chrome.storage.local` / `chrome.storage.sync`). |
| `contextMenus` | Add the “Save selection to Quick Notes” item to the right-click menu. |
| `activeTab` | Let the extension read the text you selected on the tab where you used the context menu — only after you choose the menu item. |
| `scripting` | Run the small content script that reads your selected text, only when you choose the menu item. |

The extension requests **no host permissions** and does not declare a
static content script. It never reads pages on its own: the content script
runs only when you right-click selected text and choose “Save selection to
Quick Notes”, and it only reads the text you selected plus the page title
and URL (so the saved note links back to its source).

The extension does **not** request `tabs`, `history`, `cookies`,
`webRequest`, or `debugger`, and it contains no remote code, no CDN
resources, no `eval()`, and no hard-coded API keys.

## Third parties

Quick Notes talks to no third party. It makes no network requests at all.

## Your control

- Delete one note, or all notes, from the popup or the Options page.
- Export your notes at any time (.txt / .json).
- Uninstalling the extension removes its stored notes from the browser.

## Contact

Questions: open an issue at
https://github.com/phanthequanghuy04-png/chrome-extension-demo
