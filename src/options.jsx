import { useEffect, useState } from 'react'
import { loadNotes, saveNotes, setStorageArea } from './lib/storage.js'
import {
  exportTxt,
  exportJson,
  notesByteSize,
  SYNC_TOTAL_QUOTA_BYTES,
  SYNC_ITEM_QUOTA_BYTES,
} from './lib/notes.js'

function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function Options() {
  const [area, setArea] = useState('local')
  const [noteCount, setNoteCount] = useState(0)
  const [bytes, setBytes] = useState(0)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const refresh = async () => {
    const { notes, area: current } = await loadNotes()
    setArea(current)
    setNoteCount(notes.length)
    setBytes(notesByteSize(notes))
  }

  useEffect(() => {
    refresh().then(() => setLoaded(true))
  }, [])

  const switchArea = async (newArea) => {
    if (newArea === area || busy) return
    setBusy(true)
    setMessage('')
    try {
      const result = await setStorageArea(newArea)
      if (result.ok) {
        setArea(result.area)
        setMessage(
          result.area === 'sync'
            ? 'Notes will now sync across your Chrome browsers (signed in to the same Google account).'
            : 'Notes are now stored only on this device.',
        )
      } else if (result.reason === 'quota') {
        setMessage(
          'Your notes are too large for sync storage (limit ~100 KB total, ~8 KB per note). They stay stored locally.',
        )
      }
      await refresh()
    } catch (err) {
      setMessage(`Could not switch storage: ${err.message || err}`)
    } finally {
      setBusy(false)
    }
  }

  const exportAll = (format) => {
    loadNotes().then(({ notes }) => {
      const stamp = new Date().toISOString().slice(0, 10)
      if (format === 'txt') download(`quick-notes-${stamp}.txt`, exportTxt(notes), 'text/plain')
      else download(`quick-notes-${stamp}.json`, exportJson(notes), 'application/json')
    })
  }

  const clearAll = async () => {
    if (!window.confirm('Delete all notes? This cannot be undone.')) return
    await saveNotes([])
    setMessage('All notes deleted.')
    await refresh()
  }

  if (!loaded) return <main className="options"><p>Loading…</p></main>

  return (
    <main className="options">
      <h1>📝 Quick Notes — Options</h1>
      <p className="intro">
        Quick Notes stores everything in your browser. There is no account,
        no server and no tracking — see the{' '}
        <a href="https://github.com/phanthequanghuy04-png/chrome-extension-demo/blob/master/PRIVACY.md" target="_blank" rel="noreferrer">
          Privacy Policy
        </a>
        .
      </p>

      <section>
        <h2>Where notes are stored</h2>
        <label className="choice">
          <input
            type="radio"
            name="area"
            checked={area === 'local'}
            onChange={() => switchArea('local')}
            disabled={busy}
          />
          <span>
            <strong>On this device only</strong> — <code>chrome.storage.local</code>.
            Notes stay on this computer and survive Chrome restarts.
          </span>
        </label>
        <label className="choice">
          <input
            type="radio"
            name="area"
            checked={area === 'sync'}
            onChange={() => switchArea('sync')}
            disabled={busy}
          />
          <span>
            <strong>Sync across my Chrome browsers</strong> — <code>chrome.storage.sync</code>.
            Notes follow your Google account to other devices. Limit: about{' '}
            {Math.round(SYNC_TOTAL_QUOTA_BYTES / 1024)} KB total and{' '}
            {Math.round(SYNC_ITEM_QUOTA_BYTES / 1024)} KB per note. If your notes
            exceed the limit, Quick Notes keeps them stored locally instead of
            losing them.
          </span>
        </label>
        <p className="status">
          {noteCount} {noteCount === 1 ? 'note' : 'notes'} · about {bytes.toLocaleString()} bytes
          {area === 'sync' && ` of ${SYNC_TOTAL_QUOTA_BYTES.toLocaleString()} bytes sync quota`}
        </p>
        {message && <p className="message">{message}</p>}
      </section>

      <section>
        <h2>Save text from any page</h2>
        <p>
          Select text on any page, right-click and choose{' '}
          <strong>“Save selection to Quick Notes”</strong>. The note keeps the
          selected text plus the page title and link. The extension only reads
          text you selected this way — it never reads pages on its own.
        </p>
        <p>
          Keyboard shortcut: <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Y</kbd>{' '}
          (<kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>Y</kbd> on Mac) opens the popup.
          You can change it at <code>chrome://extensions/shortcuts</code>.
        </p>
      </section>

      <section>
        <h2>Export &amp; danger zone</h2>
        <div className="row">
          <button onClick={() => exportAll('txt')}>Export notes as .txt</button>
          <button onClick={() => exportAll('json')}>Export notes as .json</button>
          <button className="danger" onClick={clearAll} disabled={noteCount === 0}>
            Delete all notes
          </button>
        </div>
      </section>

      <footer>
        Quick Notes v2.0.0 · by Quang Huy Phan ·{' '}
        <a href="https://github.com/phanthequanghuy04-png/chrome-extension-demo" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
    </main>
  )
}
