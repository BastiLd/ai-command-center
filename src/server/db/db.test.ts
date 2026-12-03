import { describe, expect, it } from 'vitest'
import { migrate, openDb } from './index'

describe('db', () => {
  it('applies migrations once and records them', () => {
    const db = openDb(':memory:')
    expect(migrate(db)).toEqual(['0001_init'])
    expect(migrate(db)).toEqual([])
    db.prepare('INSERT INTO kv (key, value) VALUES (?, ?)').run('a', '1')
    expect(db.prepare('SELECT value FROM kv WHERE key = ?').get('a')).toEqual({ value: '1' })
  })

  it('rolls back a failing migration', () => {
    const db = openDb(':memory:')
    expect(() =>
      migrate(db, [
        { id: 'ok', sql: 'CREATE TABLE t (x INTEGER) STRICT;' },
        { id: 'bad', sql: 'CREATE TABLE t (x INTEGER);' },
      ]),
    ).toThrow(/bad failed/)
    const ids = db.prepare('SELECT id FROM _migrations').all()
    expect(ids).toEqual([{ id: 'ok' }])
  })
})
