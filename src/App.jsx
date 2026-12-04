import { useEffect, useMemo, useState } from 'react'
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
} from './lib/notes.js'
import { loadNotes, saveNotes } from './lib/storage.js'

function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function todayStamp() {
  return new Date().toISOString().slice(0, 10)
}

export default function App() {
  const [notes, setNotes] = useState([])
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [storageArea, setStorageArea] = useState('local')
  const [storageFallback, setStorageFallback] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState('')

  useEffect(() => {
    loadNotes().then(({ notes: saved, area }) => {
      setNotes(saved)
      setStorageArea(area)
      setLoaded(true)
    })
  }, [])

  const persist = (next) => {
    setNotes(next)
    saveNotes(next).then((result) => {
      setStorageArea(result.area)
      setStorageFallback(result.fallback)
    })
  }

  const addNote = () => {
    const note = createNote({ text })
    if (!note) return
    persist([note, ...notes])
    setText('')
  }

  const startEdit = (note) => {
    setEditingId(note.id)
    setEditText(note.text)
  }

  const saveEdit = () => {
    const next = updateNoteText(notes, editingId, editText)
    if (next !== notes) persist(next)
    setEditingId(null)
    setEditText('')
  }

  const visibleNotes = useMemo(
    () => sortNotes(filterNotes(notes, query)),
    [notes, query],
  )

  const openOptions = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage()
    } else {
      window.open('options.html', '_blank')
    }
  }

  return (
    <div className="app">
      <header>
        <h1>📝 Quick Notes</h1>
        <span className="count">
          {notes.length} {notes.length === 1 ? 'note' : 'notes'}
        </span>
      </header>

      <div className="composer">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) addNote()
          }}
          placeholder="Write a quick note… (Ctrl+Enter to save)"
          rows={3}
          autoFocus
        />
        <button className="add" onClick={addNote} disabled={!text.trim()}>
          Add note
        </button>
      </div>

      {notes.length > 0 && (
        <input
          className="search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notes…"
          aria-label="Search notes"
        />
      )}

      {!loaded ? (
        <p className="empty">Loading…</p>
      ) : notes.length === 0 ? (
        <p className="empty">
          No notes yet. Jot down your first one above — or select text on any page,
          right-click and choose “Save selection to Quick Notes”.
        </p>
      ) : visibleNotes.length === 0 ? (
        <p className="empty">No notes match “{query}”.</p>
      ) : (
        <ul className="list">
          {visibleNotes.map((note) => (
            <li key={note.id} className={note.pinned ? 'pinned' : ''}>
              {editingId === note.id ? (
                <div className="editor">
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    rows={3}
                    autoFocus
                  />
                  <div className="editor-actions">
                    <button className="save-edit" onClick={saveEdit} disabled={!editText.trim()}>
                      Save
                    </button>
                    <button
                      className="cancel-edit"
                      onClick={() => {
                        setEditingId(null)
                        setEditText('')
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p>{note.text}</p>
                  {note.url && (
                    <a
                      className="source"
                      href={note.url}
                      target="_blank"
                      rel="noreferrer"
                      title={note.url}
                    >
                      {note.title || note.url}
                    </a>
                  )}
                  <div className="meta">
                    <time title={note.createdAt}>{formatDate(note.createdAt)}</time>
                    <span className="actions">
                      <button
                        className="pin"
                        onClick={() => persist(togglePin(notes, note.id))}
                        title={note.pinned ? 'Unpin note' : 'Pin note to top'}
                      >
                        {note.pinned ? '📌 Pinned' : 'Pin'}
                      </button>
                      <button className="edit" onClick={() => startEdit(note)} title="Edit note">
                        Edit
                      </button>
                      <button
                        className="delete"
                        onClick={() => persist(deleteNote(notes, note.id))}
                        title="Delete note"
                      >
                        ✕
                      </button>
                    </span>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {notes.length > 0 && (
        <div className="toolbar">
          <button
            className="tool"
            onClick={() => download(`quick-notes-${todayStamp()}.txt`, exportTxt(notes), 'text/plain')}
            title="Download all notes as a .txt file"
          >
            Export .txt
          </button>
          <button
            className="tool"
            onClick={() => download(`quick-notes-${todayStamp()}.json`, exportJson(notes), 'application/json')}
            title="Download all notes as a .json file"
          >
            Export .json
          </button>
          <button
            className="tool danger"
            onClick={() => {
              if (window.confirm('Delete all notes?')) persist([])
            }}
          >
            Clear all
          </button>
        </div>
      )}

      <footer>
        {storageFallback ? (
          <span>Sync quota reached — notes saved locally instead.</span>
        ) : (
          <span>Stored {storageArea === 'sync' ? 'in sync (all your Chrome browsers)' : 'locally on this device'}</span>
        )}
        {' · '}
        <button className="link" onClick={openOptions}>
          Options
        </button>
      </footer>
    </div>
  )
}
