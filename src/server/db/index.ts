import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { MIGRATIONS, type Migration } from './migrations'

export type Db = DatabaseSync

/** Opens (and creates) the SQLite database. Use ':memory:' in tests. */
export function openDb(file: string): Db {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;')
  return db
}

/** Applies all pending migrations in order, each in its own transaction. Returns applied ids. */
export function migrate(db: Db, migrations: readonly Migration[] = MIGRATIONS): string[] {
  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) STRICT;`)
  const done = new Set(
    (db.prepare('SELECT id FROM _migrations').all() as { id: string }[]).map((r) => r.id),
  )
  const applied: string[] = []
  for (const m of migrations) {
    if (done.has(m.id)) continue
    db.exec('BEGIN')
    try {
      db.exec(m.sql)
      db.prepare('INSERT INTO _migrations (id) VALUES (?)').run(m.id)
      db.exec('COMMIT')
      applied.push(m.id)
    } catch (err) {
      db.exec('ROLLBACK')
      throw new Error(`Migration ${m.id} failed: ${(err as Error).message}`, { cause: err })
    }
  }
  return applied
}
