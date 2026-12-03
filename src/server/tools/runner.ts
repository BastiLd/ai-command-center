import { createHash } from 'node:crypto'
import { ADAPTERS, AdapterError, type AdapterCtx } from '@/shared/adapters'
import { getProvider, PROVIDER_IDS, type ProviderStatus, type ToolResult } from '@/shared/providers'
import type { Db } from '../db'
import type { Logger } from '../logger'
import type { Vault } from '../vault/vault'

/** Cache lifetime per provider (seconds). Write operations are never cached. */
const TTL: Record<string, number> = {
  internetdb: 3600,
  shodan: 3600,
  ripestat: 3600,
  dns: 300,
  rdap: 6 * 3600,
  crtsh: 3600,
  wayback: 6 * 3600,
  hibp: 6 * 3600,
  virustotal: 1800,
  urlscan: 600,
  abusech: 1800,
  abuseipdb: 1800,
  greynoise: 3600,
  nvd: 6 * 3600,
  kev: 6 * 3600,
  pwnedpasswords: 3600,
  adsblol: 8,
  embed: 3600,
}
const NO_CACHE = new Set(['urlscan.scan', 'urlscan.result'])

export interface ToolCallInfo {
  provider: string
  op: string
  input: string
  ok: boolean
  cached: boolean
  error?: string
  durationMs: number
  source: string
}

export interface ToolRunnerOptions {
  db: Db
  vault: Vault
  logger: Logger
  version: string
  fetchImpl?: typeof fetch
  /** max wait for a free rate-limit slot before rejecting */
  maxQueueMs?: number
  onCall?: (info: ToolCallInfo) => void
}

export class ToolError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

const MAX_BODY = 8 * 1024 * 1024
const TIMEOUT_MS = 20_000

const today = () => new Date().toISOString().slice(0, 10)

export function createToolRunner(opts: ToolRunnerOptions) {
  const { db, vault, logger } = opts
  const doFetch = opts.fetchImpl ?? fetch
  const maxQueueMs = opts.maxQueueMs ?? 20_000
  const minuteLog = new Map<string, number[]>()

  const getCache = db.prepare(
    'SELECT value, fetched_at FROM tool_cache WHERE key = ? AND expires_at > ?',
  )
  const putCache = db.prepare(
    'INSERT OR REPLACE INTO tool_cache (key, value, fetched_at, expires_at) VALUES (?, ?, ?, ?)',
  )
  const usage = db.prepare('SELECT count FROM rate_usage WHERE provider = ? AND day = ?')
  const bump = db.prepare(
    `INSERT INTO rate_usage (provider, day, count) VALUES (?, ?, 1)
     ON CONFLICT(provider, day) DO UPDATE SET count = count + 1`,
  )

  async function fetchRaw(url: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers)
    if (!headers.has('User-Agent')) headers.set('User-Agent', `AI-Command-Center/${opts.version}`)
    if (!headers.has('Accept'))
      headers.set('Accept', 'application/json, text/plain;q=0.8, */*;q=0.5')
    try {
      return await doFetch(url, { ...init, headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
    } catch (err) {
      const e = err as Error
      throw new AdapterError(
        'upstream',
        e.name === 'TimeoutError' ? 'Upstream timeout' : `Upstream unreachable: ${e.message}`,
        504,
      )
    }
  }

  async function readLimited(res: Response): Promise<string> {
    const len = Number(res.headers.get('content-length') ?? 0)
    if (len > MAX_BODY) throw new AdapterError('upstream', 'Upstream response too large', 502)
    const text = await res.text()
    if (text.length > MAX_BODY)
      throw new AdapterError('upstream', 'Upstream response too large', 502)
    return text
  }

  function ctxFor(key: string | undefined, params: Record<string, unknown>): AdapterCtx {
    return {
      key,
      params,
      fetchRaw,
      async fetchText(url, init) {
        const res = await fetchRaw(url, init)
        if (!res.ok)
          throw new AdapterError(
            res.status === 429 ? 'rate_limited' : 'upstream',
            `Upstream HTTP ${res.status}`,
            res.status === 429 ? 429 : 502,
          )
        return readLimited(res)
      },
      async fetchJson<T>(url: string, init?: RequestInit) {
        const res = await fetchRaw(url, init)
        if (res.status === 404) throw new AdapterError('not_found', 'Not found at provider', 404)
        if (res.status === 429)
          throw new AdapterError('rate_limited', 'Provider rate limit reached', 429)
        if (res.status === 401 || res.status === 403)
          throw new AdapterError(
            'missing_key',
            `Provider rejected the request (HTTP ${res.status}) – check the API key`,
            412,
          )
        if (!res.ok) throw new AdapterError('upstream', `Upstream HTTP ${res.status}`, 502)
        const text = await readLimited(res)
        try {
          return JSON.parse(text) as T
        } catch {
          throw new AdapterError('upstream', 'Upstream returned invalid JSON', 502)
        }
      },
    }
  }

  /** Waits for a free per-minute slot (queue) or throws when it would take too long. */
  async function acquire(provider: string, perMinute?: number, perDay?: number) {
    if (perDay) {
      const used = (usage.get(provider, today()) as { count: number } | undefined)?.count ?? 0
      if (used >= perDay)
        throw new ToolError(429, 'daily_limit', `Daily limit for ${provider} reached (${perDay})`)
    }
    if (perMinute) {
      for (;;) {
        const now = Date.now()
        const log = (minuteLog.get(provider) ?? []).filter((t) => now - t < 60_000)
        if (log.length < perMinute) {
          log.push(now)
          minuteLog.set(provider, log)
          break
        }
        const wait = 60_000 - (now - log[0]!) + 25
        if (wait > maxQueueMs) {
          throw new ToolError(
            429,
            'rate_limited',
            `Rate limit for ${provider}: try again in ${Math.ceil(wait / 1000)} s`,
          )
        }
        await new Promise((r) => setTimeout(r, wait))
      }
    }
    bump.run(provider, today())
  }

  async function run(
    provider: string,
    op: string,
    rawInput: string,
    params: Record<string, unknown> = {},
    callMeta: { source?: string } = {},
  ): Promise<ToolResult> {
    const source = callMeta.source ?? 'ui'
    const meta = getProvider(provider)
    const adapter = ADAPTERS[provider]?.[op]
    if (!meta || !adapter || !meta.ops[op])
      throw new ToolError(404, 'unknown_tool', `Unknown tool ${provider}.${op}`)
    const input = rawInput.trim()
    if (!input || input.length > 2048)
      throw new ToolError(400, 'bad_input', 'Input missing or too long')
    const key = meta.keyName ? vault.get(meta.keyName) : undefined
    if (meta.keyRequired && !key)
      throw new ToolError(412, 'missing_key', `API key "${meta.keyName}" is not configured`)

    const write = !!meta.ops[op]?.write
    const cacheable = !write && !NO_CACHE.has(`${provider}.${op}`)
    const cacheKey = createHash('sha256')
      .update(JSON.stringify([provider, op, input, params]))
      .digest('hex')
    const started = Date.now()
    if (cacheable && params.fresh !== true) {
      const hit = getCache.get(cacheKey, Date.now()) as
        { value: string; fetched_at: number } | undefined
      if (hit) {
        opts.onCall?.({ provider, op, input, ok: true, cached: true, durationMs: 0, source })
        return {
          provider,
          op,
          input,
          data: JSON.parse(hit.value),
          cached: true,
          fetchedAt: new Date(hit.fetched_at).toISOString(),
        }
      }
    }

    await acquire(provider, meta.rate.perMinute, meta.rate.perDay)
    try {
      const { fresh: _fresh, ...adapterParams } = params
      const data = await adapter(input, ctxFor(key, adapterParams))
      const now = Date.now()
      if (cacheable)
        putCache.run(
          cacheKey,
          JSON.stringify(data ?? null),
          now,
          now + (TTL[provider] ?? 900) * 1000,
        )
      opts.onCall?.({
        provider,
        op,
        input,
        ok: true,
        cached: false,
        durationMs: now - started,
        source,
      })
      return { provider, op, input, data, cached: false, fetchedAt: new Date(now).toISOString() }
    } catch (err) {
      const e =
        err instanceof AdapterError
          ? err
          : new AdapterError('upstream', (err as Error).message, 502)
      // never log the input (may be personal data) – provider/op/code only
      logger.warn('tool call failed', { provider, op, code: e.code })
      opts.onCall?.({
        source,
        provider,
        op,
        input,
        ok: false,
        cached: false,
        error: e.code,
        durationMs: Date.now() - started,
      })
      throw new ToolError(e.status, e.code, e.message)
    }
  }

  function status(): ProviderStatus[] {
    return PROVIDER_IDS.map((id) => {
      const meta = getProvider(id)!
      return {
        id,
        hasKey: meta.keyName ? vault.has(meta.keyName) : false,
        usedToday: (usage.get(id, today()) as { count: number } | undefined)?.count ?? 0,
        ...(meta.rate.perDay ? { perDay: meta.rate.perDay } : {}),
      }
    })
  }

  function pruneCache() {
    db.prepare('DELETE FROM tool_cache WHERE expires_at < ?').run(Date.now())
  }

  return { run, status, pruneCache }
}

export type ToolRunner = ReturnType<typeof createToolRunner>
