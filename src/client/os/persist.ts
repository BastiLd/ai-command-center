import { createStore, del, get, set, type UseStore } from 'idb-keyval'

/** Small IndexedDB key-value wrapper. Falls back to memory where IndexedDB is missing (tests). */
let store: UseStore | null = null
const memory = new Map<string, unknown>()

function db(): UseStore | null {
  if (typeof indexedDB === 'undefined') return null
  store ??= createStore('ai-command-center', 'kv')
  return store
}

export async function load<T>(key: string): Promise<T | undefined> {
  const s = db()
  if (!s) return memory.get(key) as T | undefined
  try {
    return await get<T>(key, s)
  } catch {
    return undefined
  }
}

export async function save<T>(key: string, value: T): Promise<void> {
  const s = db()
  if (!s) {
    memory.set(key, value)
    return
  }
  try {
    await set(key, value, s)
  } catch {
    // quota or private mode – keep running without persistence
  }
}

export async function remove(key: string): Promise<void> {
  const s = db()
  if (!s) {
    memory.delete(key)
    return
  }
  await del(key, s).catch(() => {})
}

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined
  return (...a: A) => {
    if (t) clearTimeout(t)
    t = setTimeout(() => fn(...a), ms)
  }
}

/** Ask the browser to keep our storage (helps installed PWAs, esp. on iOS). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
