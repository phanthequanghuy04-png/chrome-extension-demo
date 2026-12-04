// Storage layer for Quick Notes.
//
// - Notes live under STORAGE_KEY in the area chosen in Options
//   (chrome.storage.local by default, chrome.storage.sync if enabled).
// - Settings (which area is active) always live in chrome.storage.local,
//   so the choice itself never counts against the sync quota.
// - When saving to sync hits the sync quota, we fall back to local
//   storage instead of losing the note, and report { fallback: true }.
// - Outside the extension (npm run dev preview) everything falls back
//   to localStorage so the popup can still be previewed in a tab.
import {
  STORAGE_KEY,
  SETTINGS_KEY,
  isQuotaError,
} from './notes.js'

const hasChromeStorage = () =>
  typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local

function localGet(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

function localSet(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

/** Read settings. Defaults to local storage. */
export async function getSettings() {
  if (!hasChromeStorage()) return localGet(SETTINGS_KEY) || { area: 'local' }
  const data = await chrome.storage.local.get(SETTINGS_KEY)
  return data[SETTINGS_KEY] || { area: 'local' }
}

async function saveSettings(settings) {
  if (!hasChromeStorage()) {
    localSet(SETTINGS_KEY, settings)
    return
  }
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings })
}

/** Load notes from the currently selected area. */
export async function loadNotes() {
  const { area } = await getSettings()
  if (!hasChromeStorage()) return { notes: localGet(STORAGE_KEY) || [], area: 'local' }
  const store = area === 'sync' ? chrome.storage.sync : chrome.storage.local
  const data = await store.get(STORAGE_KEY)
  return { notes: data[STORAGE_KEY] || [], area }
}

/**
 * Save notes to the currently selected area.
 * On a sync quota error, falls back to local storage so no note is lost.
 * Returns { area, fallback } where area is where the notes actually landed.
 */
export async function saveNotes(notes) {
  const { area } = await getSettings()
  if (!hasChromeStorage()) {
    localSet(STORAGE_KEY, notes)
    return { area: 'local', fallback: false }
  }
  const store = area === 'sync' ? chrome.storage.sync : chrome.storage.local
  try {
    await store.set({ [STORAGE_KEY]: notes })
    return { area, fallback: false }
  } catch (err) {
    if (area === 'sync' && isQuotaError(err)) {
      // Fall back to local storage so no note is lost, and remember the
      // switch in settings — otherwise the next load would still read
      // from sync and the note would look lost.
      await chrome.storage.local.set({ [STORAGE_KEY]: notes })
      await saveSettings({ area: 'local' })
      return { area: 'local', fallback: true }
    }
    throw err
  }
}

/**
 * Switch the storage area, moving existing notes with it.
 * Returns { ok: true, area } on success, or
 * { ok: false, reason: 'quota' } when sync cannot hold the notes
 * (the notes stay in local storage and the setting is unchanged).
 */
export async function setStorageArea(newArea) {
  const { notes, area: currentArea } = await loadNotes()
  if (newArea === currentArea) return { ok: true, area: currentArea }
  if (!hasChromeStorage()) {
    await saveSettings({ area: newArea })
    return { ok: true, area: newArea }
  }
  const target = newArea === 'sync' ? chrome.storage.sync : chrome.storage.local
  try {
    await target.set({ [STORAGE_KEY]: notes })
  } catch (err) {
    if (newArea === 'sync' && isQuotaError(err)) return { ok: false, reason: 'quota' }
    throw err
  }
  await saveSettings({ area: newArea })
  return { ok: true, area: newArea }
}
