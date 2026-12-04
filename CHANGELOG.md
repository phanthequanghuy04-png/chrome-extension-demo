# Changelog — Quick Notes

## v2.0.0 — "Quick Notes Pro" (5 December 2026)

Second iteration, built on v1 in the same repo. The extension is no longer
popup-only: it now proves all three blocks (popup + content script +
background service worker).

### Added
- Inline edit for notes; search across text, page title, and source URL
- Pin a note to the top; creation timestamp on every note
- Export all notes as `.txt` or `.json`
- Content script + context menu: select text on any page → right-click →
  “Save selection to Quick Notes” → note with selected text + page title + source URL
- Keyboard shortcut `Ctrl+Shift+Y` / `Cmd+Shift+Y` to open the popup
  (`Ctrl+Shift+N` was tried first and rejected: Chrome reserves it for Incognito)
- Background service worker (module): context menu registration, on-demand
  content-script injection, selection saving via messaging
- Options page: switch note storage between `chrome.storage.local` and
  `chrome.storage.sync`, with migration and sync-quota fallback to local
- `PRIVACY.md`; Vitest unit tests (19) and a Playwright load-unpacked test
- Real 1280×800 screenshots and a 440×280 Store tile

### Changed
- Permissions are now `storage`, `contextMenus`, `activeTab`, `scripting`
  (was: `storage` only). No host permissions and no static `<all_urls>`
  content script: the content script is injected on demand when the user
  picks the context menu item.
- Popup widened to ~380px.

### Fixed
- Sync quota fallback: when `chrome.storage.sync` rejects a save, notes now
  land in local storage and the setting is updated, so the note is never
  silently lost.

## v1.0.0 (4 December 2026)

- Initial commit: React + Vite + Manifest V3 popup, add/delete/clear notes,
  `chrome.storage.local` persistence, `storage` permission only.
