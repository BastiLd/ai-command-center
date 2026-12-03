import type { Db } from './db'

/** Tiny typed JSON key-value store on the kv table (settings that live on the server). */
export function kvGet<T>(db: Db, key: string, fallback: T): T {
  const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key) as
    { value: string } | undefined
  if (!row) return fallback
  try {
    return { ...fallback, ...(JSON.parse(row.value) as T) }
  } catch {
    return fallback
  }
}

export function kvSet(db: Db, key: string, value: unknown): void {
  db.prepare(
    `INSERT INTO kv (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  ).run(key, JSON.stringify(value))
}
