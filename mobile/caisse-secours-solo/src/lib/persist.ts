import { LEGACY_STORAGE_KEYS, STORAGE_KEYS } from './storage-constants'

const memory = new Map<string, unknown>()
let idb: IDBDatabase | null = null
let useIdb = false

function openIdb(): Promise<IDBDatabase> {
  if (idb) return Promise.resolve(idb)
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('caisse-secours-kv', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('kv')
    }
    req.onsuccess = () => {
      idb = req.result
      resolve(idb)
    }
    req.onerror = () => reject(req.error)
  })
}

function idbGet(key: string): Promise<unknown | undefined> {
  return openIdb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readonly')
    const req = tx.objectStore('kv').get(key)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))
}

function idbSet(key: string, value: unknown): Promise<void> {
  return openIdb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite')
    const req = tx.objectStore('kv').put(value, key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  }))
}

async function migrateAllToIdb(): Promise<void> {
  for (const key of Object.values(STORAGE_KEYS)) {
    const cached = memory.get(key)
    if (cached !== undefined) {
      await idbSet(key, cached)
      continue
    }
    const raw = localStorage.getItem(key)
    if (raw) await idbSet(key, JSON.parse(raw))
  }
}

export async function initPersist(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const probe = await idbGet(STORAGE_KEYS.settings)
    if (probe !== undefined && !localStorage.getItem(STORAGE_KEYS.settings)) {
      useIdb = true
    }
  } catch {
    useIdb = false
  }
}

export async function persistGet<T>(key: string, fallback: T): Promise<T> {
  if (memory.has(key)) return memory.get(key) as T
  try {
    if (useIdb) {
      const value = await idbGet(key)
      if (value !== undefined) {
        memory.set(key, value)
        return value as T
      }
    } else {
      const raw = localStorage.getItem(key)
      if (raw) {
        const value = JSON.parse(raw) as T
        memory.set(key, value)
        return value
      }
    }
  } catch (error) {
    console.error(`persistGet ${key}`, error)
  }
  memory.set(key, fallback)
  return fallback
}

export async function persistSet(key: string, value: unknown): Promise<void> {
  memory.set(key, value)
  if (useIdb) {
    await idbSet(key, value)
    return
  }
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    useIdb = true
    await migrateAllToIdb()
    await idbSet(key, value)
  }
}

export function persistForget(key: string): void {
  memory.delete(key)
}

export async function persistClearAll(): Promise<void> {
  memory.clear()
  useIdb = false
  const keys = [...Object.values(STORAGE_KEYS), ...Object.values(LEGACY_STORAGE_KEYS)]
  for (const key of keys) {
    try {
      localStorage.removeItem(key)
    } catch {
      /* stockage indisponible */
    }
  }
  if (typeof indexedDB === 'undefined') return
  try {
    const db = await openIdb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite')
      const req = tx.objectStore('kv').clear()
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  } catch {
    /* base absente */
  }
}
