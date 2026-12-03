import type { Db } from '../db'
import { kvGet } from '../kv'
import { pruneAudit } from './audit'

/** Deletion periods in days (decisions: history 90, log 1 year, cases until you delete them). 0 = keep forever. */
export interface Retention {
  historyDays: number
  auditDays: number
  chatDays: number
  alertDays: number
}

export const DEFAULT_RETENTION: Retention = {
  historyDays: 90,
  auditDays: 365,
  chatDays: 90,
  alertDays: 90,
}
export const RETENTION_KEY = 'data.retention'

export const loadRetention = (db: Db) => kvGet(db, RETENTION_KEY, DEFAULT_RETENTION)

export function applyRetention(db: Db): Record<string, number> {
  const r = loadRetention(db)
  const cutoff = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString()
  const out: Record<string, number> = {}
  if (r.historyDays > 0)
    out.history = Number(
      db.prepare('DELETE FROM history WHERE created_at < ?').run(cutoff(r.historyDays)).changes,
    )
  if (r.chatDays > 0)
    out.chats = Number(
      db.prepare('DELETE FROM ai_conversations WHERE updated_at < ?').run(cutoff(r.chatDays))
        .changes,
    )
  if (r.alertDays > 0)
    out.alerts = Number(
      db.prepare('DELETE FROM alerts WHERE created_at < ?').run(cutoff(r.alertDays)).changes,
    )
  if (r.auditDays > 0) out.audit = pruneAudit(db, r.auditDays)
  db.prepare('DELETE FROM tool_cache WHERE expires_at < ?').run(Date.now())
  return out
}
