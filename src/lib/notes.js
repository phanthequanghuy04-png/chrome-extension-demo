// Pure note logic for Quick Notes — no chrome.* calls in this file,
// so it can be unit-tested in Node with Vitest.
//
// A note:
// {
//   id: string,          // unique, created at add-time
//   text: string,        // the note body (required, non-empty)
//   title: string,       // page title, only for notes saved from a page
//   url: string,         // source page URL, only for notes saved from a page
//   source: 'manual' | 'selection',
//   pinned: boolean,
//   createdAt: string,   // ISO timestamp
// }

export const STORAGE_KEY = 'quickNotes'
export const SETTINGS_KEY = 'quickNotesSettings'

/** Build a new note. Returns null when the text is empty. */
export function createNote({ text, title = '', url = '', source = 'manual' } = {}) {
  const cleanText = (text || '').trim()
  if (!cleanText) return null
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    text: cleanText,
    title: (title || '').trim(),
    url: (url || '').trim(),
    source: source === 'selection' ? 'selection' : 'manual',
    pinned: false,
    createdAt: new Date().toISOString(),
  }
}

/**
 * Display order: pinned notes first, then newest first.
 * Never mutates the input array.
 */
export function sortNotes(notes) {
  return [...(notes || [])].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
    return new Date(b.createdAt) - new Date(a.createdAt)
  })
}

/** Case-insensitive search across text, page title and source URL. */
export function filterNotes(notes, query) {
  const q = (query || '').trim().toLowerCase()
  if (!q) return [...(notes || [])]
  return (notes || []).filter((note) =>
    [note.text, note.title, note.url].some((field) => (field || '').toLowerCase().includes(q)),
  )
}

/** Toggle the pinned flag of one note. Returns a new array. */
export function togglePin(notes, id) {
  return (notes || []).map((note) => (note.id === id ? { ...note, pinned: !note.pinned } : note))
}

/**
 * Replace a note's text. Returns the original array unchanged when the
 * note is missing or the new text is empty.
 */
export function updateNoteText(notes, id, text) {
  const clean = (text || '').trim()
  if (!clean) return notes
  let changed = false
  const next = (notes || []).map((note) => {
    if (note.id !== id) return note
    changed = true
    return { ...note, text: clean }
  })
  return changed ? next : notes
}

/** Remove one note. Returns a new array. */
export function deleteNote(notes, id) {
  return (notes || []).filter((note) => note.id !== id)
}

/** Human-readable timestamp, e.g. "5 Dec 2026, 01:30". */
export function formatDate(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Plain-text export: one note per block, newest first. */
export function exportTxt(notes) {
  const sorted = sortNotes(notes)
  if (sorted.length === 0) return 'Quick Notes — no notes yet.\n'
  return sorted
    .map((note) => {
      const lines = [`- ${note.text}`]
      if (note.title || note.url) {
        lines.push(`  Source: ${note.title || ''}${note.url ? ` (${note.url})` : ''}`)
      }
      lines.push(`  Saved: ${formatDate(note.createdAt)}${note.pinned ? ' (pinned)' : ''}`)
      return lines.join('\n')
    })
    .join('\n\n')
}

/** JSON export: the full note objects, newest first. */
export function exportJson(notes) {
  return JSON.stringify(sortNotes(notes), null, 2)
}

/** True when a chrome.storage error is a sync quota error. */
export function isQuotaError(err) {
  const message = String((err && err.message) || err || '')
  return /QUOTA_BYTES/.test(message)
}

/** Approximate byte size of the notes payload (for the sync quota display). */
export function notesByteSize(notes) {
  return new TextEncoder().encode(JSON.stringify(notes || [])).length
}

/** chrome.storage.sync quota: 102,400 bytes total, 8,192 bytes per item. */
export const SYNC_TOTAL_QUOTA_BYTES = 102400
export const SYNC_ITEM_QUOTA_BYTES = 8192
