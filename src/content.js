// Quick Notes — content script.
//
// Injected ON DEMAND only: when the user right-clicks selected text and
// picks "Save selection to Quick Notes" from the context menu. It is NOT
// a static content script — there is no <all_urls> match in the manifest,
// no host permission, and nothing runs on pages automatically.
//
// All it does: read the text the user selected, plus the page title and
// URL (so the saved note links back to its source), and send that to the
// background service worker. No data leaves the browser.
(() => {
  try {
    const selection = window.getSelection ? window.getSelection().toString().trim() : ''
    if (!selection) return
    chrome.runtime.sendMessage({
      type: 'QUICK_NOTES_SAVE_SELECTION',
      payload: { text: selection, title: document.title, url: window.location.href },
    })
  } catch (err) {
    console.error('[Quick Notes] Could not read the selection:', err)
  }
})()
