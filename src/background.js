// Quick Notes — background service worker (Manifest V3, type: module).
//
// This worker does ONLY event-driven work and keeps NO state in memory:
// service workers are killed after ~30s idle, so every note lives in
// chrome.storage (see src/lib/storage.js). No alarms are used — the
// extension has no periodic work; everything below wakes on a user action.
//
// 1. onInstalled — register the "Save selection" context menu item.
// 2. contextMenus.onClicked — inject content.js into the active tab
//    (activeTab + scripting: no static <all_urls> content script, no
//    host permissions). content.js reads ONLY the selected text.
// 3. runtime.onMessage — save the selection note sent by content.js.
// 4. commands.onCommand — open the popup on Ctrl+Shift+Y / Cmd+Shift+Y.
//    (Ctrl+Shift+N is Chrome's own Incognito shortcut and can never reach
//    an extension, so it is deliberately NOT used.)

import { createNote } from './lib/notes.js'
import { loadNotes, saveNotes } from './lib/storage.js'

const MENU_ID = 'quick-notes-save-selection'

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: 'Save selection to Quick Notes',
    contexts: ['selection'],
  })
})

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab || typeof tab.id !== 'number') return
  try {
    // Runs content.js in the page. It reads window.getSelection() and
    // sends the text back via chrome.runtime.sendMessage — nothing else.
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    })
  } catch (err) {
    // Pages like chrome:// or the Web Store block script injection.
    console.error('[Quick Notes] Could not read the selection on this page:', err)
  }
})

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== 'QUICK_NOTES_SAVE_SELECTION') return false
  ;(async () => {
    try {
      const { notes } = await loadNotes()
      const note = createNote({
        text: message.payload && message.payload.text,
        title: message.payload && message.payload.title,
        url: message.payload && message.payload.url,
        source: 'selection',
      })
      if (!note) {
        sendResponse({ ok: false, reason: 'empty-selection' })
        return
      }
      const result = await saveNotes([note, ...notes])
      sendResponse({ ok: true, note, storageArea: result.area, fallback: result.fallback })
    } catch (err) {
      console.error('[Quick Notes] Failed to save selection:', err)
      sendResponse({ ok: false, reason: 'save-failed' })
    }
  })()
  return true // keep the message channel open for the async reply
})

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'open-quick-notes') return
  try {
    // Chrome 110+. On older Chrome this throws and the user can still
    // open the popup by clicking the toolbar icon.
    await chrome.action.openPopup()
  } catch (err) {
    console.warn('[Quick Notes] Could not open popup from shortcut:', err)
  }
})
