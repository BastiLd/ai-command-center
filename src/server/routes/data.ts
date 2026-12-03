import { Hono } from 'hono'
import { z } from 'zod'
import { audit, verifyAudit } from '../data/audit'
import {
  BACKUP_KEY,
  buildBundle,
  DEFAULT_BACKUP,
  listBackups,
  PASSPHRASE_KEY,
  runBackup,
  snapshot,
  type BackupDeps,
} from '../data/backup'
import { applyRetention, DEFAULT_RETENTION, loadRetention, RETENTION_KEY } from '../data/retention'
import type { Db } from '../db'
import { apiError } from '../errors'
import { kvGet, kvSet } from '../kv'
import type { Logger } from '../logger'
import {
  DEFAULT_RULES,
  loadRules,
  RULES_KEY,
  runAlertChecks,
  type AlertRule,
} from '../monitor/alerts'
import { checkInternet, checkTls, fetchStatusPages } from '../monitor/checks'
import {
  homelabSummaries,
  loadHomelab,
  saveHomelab,
  tailscaleDevices,
} from '../monitor/integrations'
import { channelSenders, CHANNELS_KEY, loadChannels, vapidKeys } from '../monitor/notifiers'
import type { ToolRunner } from '../tools/runner'
import type { Vault } from '../vault/vault'
import { rmSync } from 'node:fs'

export interface DataDeps extends BackupDeps {
  db: Db
  vault: Vault
  runner: ToolRunner
  logger: Logger
  fetchImpl?: typeof fetch
}

const json = async (c: { req: { json(): Promise<unknown> } }) => c.req.json().catch(() => null)

export function dataRoutes(deps: DataDeps) {
  const { db, vault } = deps
  const app = new Hono()

  /* ── history ── */
  app.get('/history', (c) => {
    const q = (c.req.query('q') ?? '').trim()
    const limit = Math.min(Number(c.req.query('limit') ?? 200), 1000)
    const rows = q
      ? db
          .prepare(
            "SELECT * FROM history WHERE input LIKE ? ESCAPE '\\' OR provider LIKE ? OR op LIKE ? ORDER BY id DESC LIMIT ?",
          )
          .all(`%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`, `%${q}%`, `%${q}%`, limit)
      : db.prepare('SELECT * FROM history ORDER BY id DESC LIMIT ?').all(limit)
    return c.json(rows)
  })
  app.delete('/history', (c) => {
    const n = db.prepare('DELETE FROM history').run().changes
    audit(db, 'user', 'history.clear', { rows: Number(n) })
    return c.json({ ok: true })
  })

  /* ── audit log ── */
  app.get('/audit', (c) =>
    c.json(
      db
        .prepare('SELECT id, ts, actor, action, detail, hash FROM audit ORDER BY id DESC LIMIT ?')
        .all(Math.min(Number(c.req.query('limit') ?? 300), 2000)),
    ),
  )
  app.get('/audit/verify', (c) => c.json(verifyAudit(db)))

  /* ── cases ── */
  const CaseBody = z.object({
    title: z.string().min(1).max(200),
    description: z.string().max(5000).optional(),
    status: z.enum(['open', 'closed']).optional(),
  })
  app.get('/cases', (c) =>
    c.json(
      db
        .prepare(
          'SELECT c.*, (SELECT COUNT(*) FROM case_items i WHERE i.case_id = c.id) AS items FROM cases c ORDER BY (status = ?) DESC, updated_at DESC',
        )
        .all('open'),
    ),
  )
  app.post('/cases', async (c) => {
    const b = CaseBody.safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { title }')
    const id = db
      .prepare('INSERT INTO cases (title, description) VALUES (?, ?)')
      .run(b.data.title, b.data.description ?? '').lastInsertRowid
    return c.json({ id: Number(id) })
  })
  app.get('/cases/:id', (c) => {
    const cs = db.prepare('SELECT * FROM cases WHERE id = ?').get(Number(c.req.param('id')))
    if (!cs) return apiError(c, 404, 'not_found', 'Unknown case')
    const items = (
      db
        .prepare('SELECT * FROM case_items WHERE case_id = ? ORDER BY id')
        .all(Number(c.req.param('id'))) as { content: string }[]
    ).map((i) => ({ ...i, content: JSON.parse(i.content) as unknown }))
    return c.json({ ...cs, items })
  })
  app.patch('/cases/:id', async (c) => {
    const b = CaseBody.partial().safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid body')
    const cur = db.prepare('SELECT * FROM cases WHERE id = ?').get(Number(c.req.param('id'))) as
      { title: string; description: string; status: string } | undefined
    if (!cur) return apiError(c, 404, 'not_found', 'Unknown case')
    db.prepare(
      "UPDATE cases SET title = ?, description = ?, status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
    ).run(
      b.data.title ?? cur.title,
      b.data.description ?? cur.description,
      b.data.status ?? cur.status,
      Number(c.req.param('id')),
    )
    return c.json({ ok: true })
  })
  app.delete('/cases/:id', (c) => {
    const ok =
      db.prepare('DELETE FROM cases WHERE id = ?').run(Number(c.req.param('id'))).changes > 0
    if (ok) audit(db, 'user', 'case.delete', { id: Number(c.req.param('id')) })
    return c.json({ ok })
  })
  app.post('/cases/:id/items', async (c) => {
    const b = z
      .object({
        kind: z.enum(['note', 'indicator', 'result']),
        title: z.string().min(1).max(300),
        content: z.unknown(),
      })
      .safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { kind, title, content }')
    const caseId = Number(c.req.param('id'))
    if (!db.prepare('SELECT 1 FROM cases WHERE id = ?').get(caseId))
      return apiError(c, 404, 'not_found', 'Unknown case')
    const text = JSON.stringify(b.data.content ?? null)
    if (text.length > 500_000) return apiError(c, 413, 'too_large', 'Item too large')
    db.prepare('INSERT INTO case_items (case_id, kind, title, content) VALUES (?, ?, ?, ?)').run(
      caseId,
      b.data.kind,
      b.data.title,
      text,
    )
    db.prepare(
      "UPDATE cases SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
    ).run(caseId)
    return c.json({ ok: true })
  })
  app.delete('/cases/:id/items/:item', (c) =>
    c.json({
      ok:
        db
          .prepare('DELETE FROM case_items WHERE id = ? AND case_id = ?')
          .run(Number(c.req.param('item')), Number(c.req.param('id'))).changes > 0,
    }),
  )

  /* ── retention ── */
  app.get('/data/retention', (c) => c.json(loadRetention(db)))
  app.put('/data/retention', async (c) => {
    const b = z
      .object({
        historyDays: z.number().int().min(0).max(3650),
        auditDays: z.number().int().min(0).max(3650),
        chatDays: z.number().int().min(0).max(3650),
        alertDays: z.number().int().min(0).max(3650),
      })
      .partial()
      .safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid retention')
    const next = { ...DEFAULT_RETENTION, ...loadRetention(db), ...b.data }
    kvSet(db, RETENTION_KEY, next)
    audit(db, 'user', 'retention.update', next)
    return c.json(next)
  })
  app.post('/data/prune', (c) => c.json(applyRetention(db)))

  /* ── backups ── */
  app.get('/backups', (c) =>
    c.json({
      settings: kvGet(db, BACKUP_KEY, DEFAULT_BACKUP),
      passphraseSet: vault.has(PASSPHRASE_KEY),
      files: listBackups(deps.backupsDir),
      dir: deps.backupsDir,
    }),
  )
  app.put('/backups/settings', async (c) => {
    const b = z
      .object({
        enabled: z.boolean().optional(),
        copyDirs: z.array(z.string().min(2).max(500)).max(5).optional(),
        keep: z.number().int().min(1).max(365).optional(),
      })
      .safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid settings')
    const next = { ...kvGet(db, BACKUP_KEY, DEFAULT_BACKUP), ...b.data }
    kvSet(db, BACKUP_KEY, next)
    audit(db, 'user', 'backup.settings', {
      enabled: next.enabled,
      copyDirs: next.copyDirs.length,
      keep: next.keep,
    })
    return c.json(next)
  })
  app.put('/backups/passphrase', async (c) => {
    const b = z.object({ value: z.string().min(8).max(500) }).safeParse(await json(c))
    if (!b.success)
      return apiError(c, 400, 'bad_request', 'Passphrase must have at least 8 characters')
    vault.set(PASSPHRASE_KEY, b.data.value)
    audit(db, 'user', 'backup.passphrase')
    return c.json({ ok: true })
  })
  app.post('/backups/run', (c) => {
    try {
      return c.json(runBackup(deps))
    } catch (e) {
      return apiError(c, 500, 'backup_failed', (e as Error).message)
    }
  })
  app.get('/backups/export', (c) => {
    const snap = snapshot(db, deps.backupsDir)
    const bundle = buildBundle(deps, snap)
    rmSync(snap, { force: true })
    if (!bundle) return apiError(c, 412, 'no_passphrase', 'Set a backup passphrase first')
    audit(db, 'user', 'backup.export')
    c.header('Content-Type', 'application/octet-stream')
    c.header(
      'Content-Disposition',
      `attachment; filename="ai-command-center-${new Date().toISOString().slice(0, 10)}.accbak"`,
    )
    return c.body(new Uint8Array(bundle))
  })

  /* ── devices & homelab ── */
  app.get('/devices', async (c) => {
    try {
      return c.json(await tailscaleDevices(vault, loadHomelab(db).tailnet, deps.fetchImpl))
    } catch (e) {
      return apiError(c, 502, 'tailscale', (e as Error).message)
    }
  })
  app.get('/homelab', async (c) => c.json(await homelabSummaries(db, vault, deps.fetchImpl)))
  app.get('/homelab/settings', (c) => c.json(loadHomelab(db)))
  app.put('/homelab/settings', async (c) => {
    const Integration = z.object({
      id: z.string().min(1).max(40),
      type: z.enum(['portainer', 'proxmox', 'homeassistant', 'fritzbox']),
      name: z.string().min(1).max(60),
      url: z.string().url(),
      keyName: z.string().regex(/^[a-z0-9_-]{2,40}$/),
      extra: z.string().max(500).optional(),
    })
    const b = z
      .object({
        integrations: z.array(Integration).max(20).optional(),
        tailnet: z.string().max(120).optional(),
        demo: z.boolean().optional(),
      })
      .safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid homelab settings')
    const next = { ...loadHomelab(db), ...b.data }
    saveHomelab(db, next)
    audit(db, 'user', 'homelab.settings', { integrations: next.integrations.length })
    return c.json(next)
  })

  /* ── status ── */
  app.get('/status/pages', async (c) => c.json(await fetchStatusPages(deps.fetchImpl)))
  app.get('/status/internet', async (c) => c.json(await checkInternet(deps.fetchImpl)))
  app.post('/status/tls', async (c) => {
    const b = z.object({ host: z.string().regex(/^[a-z0-9.-]{1,253}$/i) }).safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { host }')
    try {
      return c.json(await checkTls(b.data.host))
    } catch (e) {
      return apiError(c, 502, 'tls', (e as Error).message)
    }
  })

  /* ── alerts ── */
  app.get('/alerts', (c) =>
    c.json({
      items: db.prepare('SELECT * FROM alerts ORDER BY id DESC LIMIT 200').all(),
      unread: (db.prepare('SELECT COUNT(*) AS n FROM alerts WHERE read = 0').get() as { n: number })
        .n,
    }),
  )
  app.post(
    '/alerts/read-all',
    (c) => (db.prepare('UPDATE alerts SET read = 1').run(), c.json({ ok: true })),
  )
  app.post(
    '/alerts/:id/read',
    (c) => (
      db.prepare('UPDATE alerts SET read = 1 WHERE id = ?').run(Number(c.req.param('id'))),
      c.json({ ok: true })
    ),
  )
  app.get('/alerts/rules', (c) => c.json(loadRules(db)))
  app.put('/alerts/rules', async (c) => {
    const Rule = z.object({
      id: z.string().min(1).max(40),
      type: z.enum(['status-page', 'device-offline', 'kev-keyword', 'cert-expiry', 'http-down']),
      name: z.string().min(1).max(80),
      enabled: z.boolean(),
      params: z.object({
        pages: z.array(z.string()).optional(),
        names: z.array(z.string()).optional(),
        keywords: z.array(z.string()).optional(),
        hosts: z.array(z.string()).optional(),
        days: z.number().int().min(1).max(365).optional(),
        urls: z.array(z.string().url()).optional(),
      }),
      channels: z.array(z.enum(['push', 'ntfy', 'telegram', 'discord', 'email'])),
    })
    const b = z
      .array(Rule)
      .max(50)
      .safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid rules')
    kvSet(db, RULES_KEY, { rules: b.data as AlertRule[] })
    audit(db, 'user', 'alerts.rules', { count: b.data.length })
    return c.json(b.data)
  })
  app.post(
    '/alerts/rules/reset',
    (c) => (kvSet(db, RULES_KEY, { rules: DEFAULT_RULES }), c.json(DEFAULT_RULES)),
  )
  app.get('/alerts/channels', (c) =>
    c.json({
      ...loadChannels(db),
      secrets: {
        telegram: vault.has('telegram'),
        discord: vault.has('discord'),
        ntfy: vault.has('ntfy'),
        smtp: vault.has('smtp'),
      },
    }),
  )
  app.put('/alerts/channels', async (c) => {
    const body = (await json(c)) as Record<string, unknown> | null
    if (!body || typeof body !== 'object')
      return apiError(c, 400, 'bad_request', 'Invalid channels')
    const cur = loadChannels(db)
    const next = {
      push: typeof body.push === 'boolean' ? body.push : cur.push,
      ntfy: { ...cur.ntfy, ...(body.ntfy as object) },
      telegram: { ...cur.telegram, ...(body.telegram as object) },
      discord: { ...cur.discord, ...(body.discord as object) },
      email: { ...cur.email, ...(body.email as object) },
    }
    kvSet(db, CHANNELS_KEY, next)
    audit(db, 'user', 'alerts.channels')
    return c.json(next)
  })
  app.post('/alerts/test', async (c) => {
    const b = z
      .object({ channel: z.enum(['push', 'ntfy', 'telegram', 'discord', 'email', 'app']) })
      .safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { channel }')
    const msg = {
      title: 'Test-Alarm',
      body: 'AI Command Center: Dieser Kanal funktioniert.',
      level: 'info' as const,
    }
    if (b.data.channel === 'app') {
      db.prepare('INSERT INTO alerts (rule_id, level, title, body) VALUES (?, ?, ?, ?)').run(
        'test',
        'info',
        msg.title,
        msg.body,
      )
      return c.json({ ok: true })
    }
    const send = channelSenders(db, vault, deps.fetchImpl)[b.data.channel]
    if (!send)
      return apiError(c, 412, 'not_configured', 'Channel is not enabled or misses its secret')
    try {
      await send(msg)
      return c.json({ ok: true })
    } catch (e) {
      return apiError(c, 502, 'send_failed', (e as Error).message)
    }
  })
  app.post('/alerts/run', async (c) => c.json({ created: await runAlertChecks(deps) }))
  app.get('/push/vapid', (c) => c.json({ publicKey: vapidKeys(db, vault).publicKey }))
  app.post('/push/subscribe', async (c) => {
    const b = z
      .object({
        endpoint: z.string().url(),
        keys: z.object({ p256dh: z.string(), auth: z.string() }),
      })
      .passthrough()
      .safeParse(await json(c))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid subscription')
    db.prepare('INSERT OR REPLACE INTO push_subscriptions (endpoint, data) VALUES (?, ?)').run(
      b.data.endpoint,
      JSON.stringify(b.data),
    )
    return c.json({ ok: true })
  })
  app.delete('/push/subscribe', async (c) => {
    const b = z.object({ endpoint: z.string() }).safeParse(await json(c))
    if (b.success)
      db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(b.data.endpoint)
    return c.json({ ok: true })
  })

  return app
}
