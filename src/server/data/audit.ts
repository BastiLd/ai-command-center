import { createHash } from 'node:crypto'
import type { Db } from '../db'
import { kvGet, kvSet } from '../kv'

/**
 * Tamper-evident audit log: every entry stores the SHA-256 of (previous hash + its own content).
 * Changing or deleting an entry in the middle breaks the chain, which verify() detects.
 * Pruning keeps the hash of the last removed entry as the new anchor.
 */
const GENESIS = '0'.repeat(64)
const ANCHOR_KEY = 'audit.anchor'

export type AuditActor = 'user' | 'ai' | 'system'

function hashOf(prev: string, ts: string, actor: string, action: string, detail: string) {
  return createHash('sha256').update(`${prev}\n${ts}\n${actor}\n${action}\n${detail}`).digest('hex')
}

export function audit(
  db: Db,
  actor: AuditActor,
  action: string,
  detail: Record<string, unknown> = {},
): void {
  const last = db.prepare('SELECT hash FROM audit ORDER BY id DESC LIMIT 1').get() as
    { hash: string } | undefined
  const prev = last?.hash ?? kvGet(db, ANCHOR_KEY, { hash: GENESIS }).hash
  const ts = new Date().toISOString()
  const d = JSON.stringify(detail)
  db.prepare(
    'INSERT INTO audit (ts, actor, action, detail, prev_hash, hash) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(ts, actor, action, d, prev, hashOf(prev, ts, actor, action, d))
}

export interface VerifyResult {
  ok: boolean
  checked: number
  brokenAt?: number
}

export function verifyAudit(db: Db): VerifyResult {
  let prev = kvGet(db, ANCHOR_KEY, { hash: GENESIS }).hash
  const rows = db
    .prepare('SELECT id, ts, actor, action, detail, prev_hash, hash FROM audit ORDER BY id')
    .all() as {
    id: number
    ts: string
    actor: string
    action: string
    detail: string
    prev_hash: string
    hash: string
  }[]
  for (const r of rows) {
    if (r.prev_hash !== prev || hashOf(prev, r.ts, r.actor, r.action, r.detail) !== r.hash)
      return { ok: false, checked: rows.length, brokenAt: r.id }
    prev = r.hash
  }
  return { ok: true, checked: rows.length }
}

/** Removes entries older than `days`, re-anchoring the chain on the last removed hash. */
export function pruneAudit(db: Db, days: number): number {
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString()
  const last = db
    .prepare('SELECT hash FROM audit WHERE ts < ? ORDER BY id DESC LIMIT 1')
    .get(cutoff) as { hash: string } | undefined
  if (!last) return 0
  db.exec('BEGIN')
  try {
    const n = db.prepare('DELETE FROM audit WHERE ts < ?').run(cutoff).changes
    kvSet(db, ANCHOR_KEY, { hash: last.hash })
    db.exec('COMMIT')
    return Number(n)
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
