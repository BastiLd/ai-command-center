import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import {
  AI_SETTINGS_KEY,
  DEFAULT_AI_SETTINGS,
  loadAiSettings,
  runChat,
  type ChatDeps,
} from '../ai/agent'
import { CLAUDE_MODELS } from '../ai/models'
import { apiError } from '../errors'
import { kvSet } from '../kv'

const SettingsBody = z.object({
  provider: z.enum(['claude', 'ollama']).optional(),
  model: z.string().max(80).optional(),
  ollamaModel: z.string().max(120).optional(),
  mode: z.enum(['ask', 'auto-read', 'plan', 'bypass']).optional(),
  effort: z.enum(['low', 'medium', 'high']).optional(),
  filter: z
    .object({
      claude: z.enum(['technical', 'pseudonymized', 'all']).optional(),
      ollama: z.enum(['technical', 'pseudonymized', 'all']).optional(),
    })
    .optional(),
  budgetUsd: z.number().min(0).max(10_000).optional(),
})

export function aiRoutes(deps: ChatDeps) {
  const { db } = deps
  return new Hono()
    .get('/settings', (c) =>
      c.json({
        settings: loadAiSettings(db),
        models: CLAUDE_MODELS,
        defaults: DEFAULT_AI_SETTINGS,
      }),
    )
    .put('/settings', async (c) => {
      const b = SettingsBody.safeParse(await c.req.json().catch(() => null))
      if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid settings')
      const cur = loadAiSettings(db)
      const next = { ...cur, ...b.data, filter: { ...cur.filter, ...(b.data.filter ?? {}) } }
      kvSet(db, AI_SETTINGS_KEY, next)
      return c.json(next)
    })
    .get('/ollama/models', async (c) => {
      try {
        const r = await (deps.fetchImpl ?? fetch)(`${deps.ollamaUrl}/api/tags`, {
          signal: AbortSignal.timeout(3000),
        })
        const j = (await r.json()) as { models?: { name: string; size: number }[] }
        return c.json({
          available: true,
          models: (j.models ?? []).map((m) => ({ name: m.name, size: m.size })),
        })
      } catch {
        return c.json({ available: false, models: [] })
      }
    })
    .get('/conversations', (c) =>
      c.json(
        db
          .prepare(
            'SELECT id, title, provider, model, updated_at AS updatedAt FROM ai_conversations ORDER BY updated_at DESC LIMIT 200',
          )
          .all(),
      ),
    )
    .get('/conversations/:id', (c) => {
      const conv = db
        .prepare('SELECT id, title, provider, model FROM ai_conversations WHERE id = ?')
        .get(c.req.param('id'))
      if (!conv) return apiError(c, 404, 'not_found', 'Unknown conversation')
      const rows = db
        .prepare(
          "SELECT id, role, display, created_at AS at FROM ai_messages WHERE conversation_id = ? AND role != 'tool' ORDER BY id",
        )
        .all(c.req.param('id')) as { id: number; role: string; display: string; at: string }[]
      return c.json({
        ...conv,
        messages: rows.map((r) => ({
          id: r.id,
          role: r.role,
          at: r.at,
          ...(JSON.parse(r.display) as object),
        })),
      })
    })
    .delete('/conversations/:id', (c) =>
      c.json({
        ok:
          db.prepare('DELETE FROM ai_conversations WHERE id = ?').run(c.req.param('id')).changes >
          0,
      }),
    )
    .get('/memory', (c) =>
      c.json(
        db.prepare('SELECT id, text, created_at AS createdAt FROM ai_memory ORDER BY id').all(),
      ),
    )
    .post('/memory', async (c) => {
      const b = z
        .object({ text: z.string().min(2).max(500) })
        .safeParse(await c.req.json().catch(() => null))
      if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { text }')
      db.prepare('INSERT INTO ai_memory (text) VALUES (?)').run(b.data.text)
      return c.json({ ok: true })
    })
    .delete('/memory/:id', (c) =>
      c.json({
        ok:
          db.prepare('DELETE FROM ai_memory WHERE id = ?').run(Number(c.req.param('id'))).changes >
          0,
      }),
    )
    .get('/usage', (c) => {
      const month = new Date().toISOString().slice(0, 7)
      const rows = db
        .prepare(
          'SELECT model, SUM(input_tokens) AS input, SUM(output_tokens) AS output, SUM(cache_read) AS cacheRead, SUM(cost_usd) AS cost FROM ai_usage WHERE substr(created_at, 1, 7) = ? GROUP BY model',
        )
        .all(month)
      const total = (rows as { cost: number }[]).reduce((a, r) => a + (r.cost ?? 0), 0)
      return c.json({ month, total, byModel: rows, budgetUsd: loadAiSettings(db).budgetUsd })
    })
    .post('/approve', async (c) => {
      const b = z
        .object({ id: z.string(), approved: z.boolean() })
        .safeParse(await c.req.json().catch(() => null))
      if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { id, approved }')
      return c.json({ ok: deps.approvals.answer(b.data.id, b.data.approved) })
    })
    .post('/chat', async (c) => {
      const b = z
        .object({ conversationId: z.string().optional(), message: z.string().min(1).max(20_000) })
        .safeParse(await c.req.json().catch(() => null))
      if (!b.success)
        return apiError(c, 400, 'bad_request', 'Expected { message, conversationId? }')
      const controller = new AbortController()
      return streamSSE(c, async (stream) => {
        stream.onAbort(() => controller.abort())
        // writes are chained so events keep their order and all are flushed before the stream ends
        let queue: Promise<void> = Promise.resolve()
        await runChat(
          deps,
          {
            ...(b.data.conversationId ? { conversationId: b.data.conversationId } : {}),
            message: b.data.message,
            signal: controller.signal,
          },
          (e) => {
            queue = queue
              .then(() => stream.writeSSE({ event: e.type, data: JSON.stringify(e) }))
              .catch(() => {})
          },
        )
        await queue
      })
    })
}
