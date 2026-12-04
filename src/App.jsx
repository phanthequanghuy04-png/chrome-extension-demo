import { useEffect, useState } from 'react'

const STORAGE_KEY = 'quickNotes'

// chrome.storage.local when running as an extension, localStorage fallback
// so the popup can also be previewed with `npm run dev`.
const store = {
  async get() {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const data = await chrome.storage.local.get(STORAGE_KEY)
      return data[STORAGE_KEY] || []
    }
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []
    } catch {
      return []
    }
  },
  async set(notes) {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [STORAGE_KEY]: notes })
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes))
    }
  },
}

export default function App() {
  const [notes, setNotes] = useState([])
  const [text, setText] = useState('')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    store.get().then((saved) => {
      setNotes(saved)
      setLoaded(true)
    })
  }, [])

  const save = (next) => {
    setNotes(next)
    store.set(next)
  }

  const addNote = () => {
    const value = text.trim()
    if (!value) return
    save([{ id: Date.now(), text: value, createdAt: new Date().toISOString() }, ...notes])
    setText('')
  }

  const deleteNote = (id) => save(notes.filter((n) => n.id !== id))

  const clearAll = () => {
    if (notes.length === 0) return
    if (window.confirm('Delete all notes?')) save([])
  }

  return (
    <div className="app">
      <header>
        <h1>📝 Quick Notes</h1>
        <span className="count">{notes.length} {notes.length === 1 ? 'note' : 'notes'}</span>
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

      {!loaded ? (
        <p className="empty">Loading…</p>
      ) : notes.length === 0 ? (
        <p className="empty">No notes yet. Jot down your first one above!</p>
      ) : (
        <ul className="list">
          {notes.map((note) => (
            <li key={note.id}>
              <p>{note.text}</p>
              <div className="meta">
                <time>{new Date(note.createdAt).toLocaleString()}</time>
                <button className="delete" onClick={() => deleteNote(note.id)} title="Delete note">
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {notes.length > 0 && (
        <button className="clear" onClick={clearAll}>
          Clear all
        </button>
      )}

      <footer>Notes are saved locally in your browser.</footer>
    </div>
  )
}
