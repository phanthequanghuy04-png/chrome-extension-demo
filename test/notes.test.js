import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  createNote,
  sortNotes,
  filterNotes,
  togglePin,
  updateNoteText,
  deleteNote,
  formatDate,
  exportTxt,
  exportJson,
  isQuotaError,
  notesByteSize,
} from '../src/lib/notes.js'
import { loadNotes, saveNotes, setStorageArea } from '../src/lib/storage.js'

const note = (overrides = {}) => ({
  id: overrides.id || 'n1',
  text: overrides.text ?? 'Buy milk',
  title: overrides.title ?? '',
  url: overrides.url ?? '',
  source: overrides.source ?? 'manual',
  pinned: overrides.pinned ?? false,
  createdAt: overrides.createdAt || '2026-12-05T01:00:00.000Z',
})

describe('createNote', () => {
  it('creates a note with text, timestamp and defaults', () => {
    const n = createNote({ text: '  Hello world  ' })
    expect(n).toMatchObject({ text: 'Hello world', source: 'manual', pinned: false })
    expect(n.id).toBeTruthy()
    expect(new Date(n.createdAt).getTime()).not.toBeNaN()
  })

  it('keeps page title + URL for notes saved from a selection', () => {
    const n = createNote({
      text: 'selected words',
      title: 'Chrome extension - Wikipedia',
      url: 'https://en.wikipedia.org/wiki/Chrome_extension',
      source: 'selection',
    })
    expect(n).toMatchObject({
      source: 'selection',
      title: 'Chrome extension - Wikipedia',
      url: 'https://en.wikipedia.org/wiki/Chrome_extension',
    })
  })

  it('returns null for empty or whitespace-only text', () => {
    expect(createNote({ text: '' })).toBeNull()
    expect(createNote({ text: '   ' })).toBeNull()
    expect(createNote({})).toBeNull()
  })
})

describe('sortNotes', () => {
  it('puts pinned notes first, then newest first', () => {
    const old = note({ id: 'old', createdAt: '2026-12-01T00:00:00.000Z' })
    const newer = note({ id: 'new', createdAt: '2026-12-04T00:00:00.000Z' })
    const pinnedOld = note({ id: 'pinned', pinned: true, createdAt: '2026-11-01T00:00:00.000Z' })
    expect(sortNotes([old, newer, pinnedOld]).map((n) => n.id)).toEqual(['pinned', 'new', 'old'])
  })

  it('does not mutate the input array', () => {
    const input = [note({ id: 'a', createdAt: '2026-12-01T00:00:00.000Z' })]
    sortNotes(input)
    expect(input[0].id).toBe('a')
  })
})

describe('filterNotes', () => {
  const notes = [
    note({ id: '1', text: 'Buy milk', title: '', url: '' }),
    note({ id: '2', text: 'Read about extensions', title: 'Chrome extension - Wikipedia', url: 'https://en.wikipedia.org/wiki/Chrome_extension' }),
    note({ id: '3', text: 'Call mom', title: '', url: '' }),
  ]

  it('matches note text case-insensitively', () => {
    expect(filterNotes(notes, 'MILK').map((n) => n.id)).toEqual(['1'])
  })

  it('matches page title and source URL too', () => {
    expect(filterNotes(notes, 'wikipedia').map((n) => n.id)).toEqual(['2'])
  })

  it('returns all notes for an empty query', () => {
    expect(filterNotes(notes, '')).toHaveLength(3)
    expect(filterNotes(notes, '   ')).toHaveLength(3)
  })
})

describe('togglePin / updateNoteText / deleteNote', () => {
  it('toggles pin on one note only', () => {
    const notes = [note({ id: '1' }), note({ id: '2', pinned: true })]
    const next = togglePin(notes, '1')
    expect(next.map((n) => n.pinned)).toEqual([true, true])
    expect(togglePin(next, '2').map((n) => n.pinned)).toEqual([true, false])
  })

  it('updates text and ignores empty edits', () => {
    const notes = [note({ id: '1', text: 'old' })]
    expect(updateNoteText(notes, '1', '  new text  ')[0].text).toBe('new text')
    expect(updateNoteText(notes, '1', '   ')).toBe(notes)
    expect(updateNoteText(notes, 'missing', 'x')).toBe(notes)
  })

  it('deletes one note and leaves the rest', () => {
    const notes = [note({ id: '1' }), note({ id: '2' })]
    expect(deleteNote(notes, '1').map((n) => n.id)).toEqual(['2'])
  })
})

describe('export', () => {
  const notes = [
    note({ id: '1', text: 'First note', createdAt: '2026-12-04T00:00:00.000Z', pinned: true }),
    note({ id: '2', text: 'Second note', title: 'Example page', url: 'https://example.com', createdAt: '2026-12-05T00:00:00.000Z' }),
  ]

  it('exportTxt includes text, source and timestamp', () => {
    const txt = exportTxt(notes)
    expect(txt).toContain('First note')
    expect(txt).toContain('Second note')
    expect(txt).toContain('Source: Example page (https://example.com)')
    expect(txt).toContain('(pinned)')
  })

  it('exportJson round-trips through JSON.parse', () => {
    const parsed = JSON.parse(exportJson(notes))
    expect(parsed).toHaveLength(2)
    expect(parsed[0].id).toBe('1') // pinned first
    expect(parsed[1].text).toBe('Second note')
  })

  it('formatDate renders a readable timestamp', () => {
    expect(formatDate('2026-12-05T01:30:00.000Z')).toMatch(/Dec 2026/)
    expect(formatDate('not-a-date')).toBe('')
  })
})

describe('sync quota helpers', () => {
  it('detects quota errors and measures payload size', () => {
    expect(isQuotaError(new Error('QUOTA_BYTES_PER_ITEM quota exceeded'))).toBe(true)
    expect(isQuotaError(new Error('something else'))).toBe(false)
    expect(notesByteSize([{ text: 'hi' }])).toBeGreaterThan(0)
  })
})

describe('storage with mocked chrome.storage', () => {
  beforeEach(() => {
    const localStore = {}
    const syncStore = {}
    const areaOf = (store) => ({
      get: vi.fn(async (key) => ({ [key]: store[key] })),
      set: vi.fn(async (obj) => {
        Object.assign(store, obj)
      }),
    })
    const syncArea = areaOf(syncStore)
    // sync.set rejects with a quota error when the test arms it
    let quotaError = null
    syncArea.set = vi.fn(async (obj) => {
      if (quotaError) throw quotaError
      Object.assign(syncStore, obj)
    })
    globalThis.chrome = {
      storage: { local: areaOf(localStore), sync: syncArea },
    }
    globalThis.__armQuotaError = (err) => {
      quotaError = err
    }
    globalThis.__stores = { localStore, syncStore }
  })

  it('saves to local by default and loads the notes back', async () => {
    await saveNotes([note({ id: '1' })])
    const { notes, area } = await loadNotes()
    expect(area).toBe('local')
    expect(notes).toHaveLength(1)
    expect(notes[0].id).toBe('1')
  })

  it('falls back to local storage when sync hits its quota', async () => {
    await setStorageArea('sync')
    globalThis.__armQuotaError(new Error('QUOTA_BYTES quota exceeded'))
    const result = await saveNotes([note({ id: '2' })])
    expect(result).toEqual({ area: 'local', fallback: true })
    // The note still landed somewhere readable:
    const { notes } = await loadNotes()
    expect(notes).toHaveLength(1)
  })

  it('migrates notes when switching area to sync', async () => {
    await saveNotes([note({ id: '3' })])
    const result = await setStorageArea('sync')
    expect(result).toEqual({ ok: true, area: 'sync' })
    const { notes, area } = await loadNotes()
    expect(area).toBe('sync')
    expect(notes[0].id).toBe('3')
  })

  it('refuses the switch to sync when sync is over quota', async () => {
    await saveNotes([note({ id: '4' })])
    globalThis.__armQuotaError(new Error('QUOTA_BYTES_PER_ITEM quota exceeded'))
    const result = await setStorageArea('sync')
    expect(result).toEqual({ ok: false, reason: 'quota' })
    const { area } = await loadNotes()
    expect(area).toBe('local')
  })
})
