import { connect } from 'node:tls'

/** Public status pages (Atlassian Statuspage JSON API, keyless). */
export const STATUS_PAGES: { id: string; name: string; url: string }[] = [
  { id: 'github', name: 'GitHub', url: 'https://www.githubstatus.com/api/v2/summary.json' },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    url: 'https://www.cloudflarestatus.com/api/v2/summary.json',
  },
  { id: 'anthropic', name: 'Anthropic', url: 'https://status.anthropic.com/api/v2/summary.json' },
  { id: 'discord', name: 'Discord', url: 'https://discordstatus.com/api/v2/summary.json' },
  { id: 'dropbox', name: 'Dropbox', url: 'https://status.dropbox.com/api/v2/summary.json' },
  { id: 'tailscale', name: 'Tailscale', url: 'https://status.tailscale.com/api/v2/summary.json' },
]

export interface StatusPageResult {
  id: string
  name: string
  indicator: 'none' | 'minor' | 'major' | 'critical' | 'maintenance' | 'unknown'
  description: string
  incidents: { name: string; status: string; updated: string }[]
  link: string
}

export async function fetchStatusPages(
  fetchImpl: typeof fetch = fetch,
): Promise<StatusPageResult[]> {
  return Promise.all(
    STATUS_PAGES.map(async (p) => {
      try {
        const r = await fetchImpl(p.url, {
          signal: AbortSignal.timeout(8000),
          headers: { Accept: 'application/json' },
        })
        const j = (await r.json()) as {
          status?: { indicator?: string; description?: string }
          incidents?: { name: string; status: string; updated_at: string }[]
          page?: { url?: string }
        }
        return {
          id: p.id,
          name: p.name,
          indicator: (j.status?.indicator ?? 'unknown') as StatusPageResult['indicator'],
          description: j.status?.description ?? '',
          incidents: (j.incidents ?? [])
            .slice(0, 3)
            .map((i) => ({ name: i.name, status: i.status, updated: i.updated_at })),
          link: j.page?.url ?? p.url.replace(/\/api\/v2\/summary\.json$/, ''),
        }
      } catch {
        return {
          id: p.id,
          name: p.name,
          indicator: 'unknown' as const,
          description: 'unreachable',
          incidents: [],
          link: p.url.replace(/\/api\/v2\/summary\.json$/, ''),
        }
      }
    }),
  )
}

/** TLS certificate of a host (expiry for own domains). */
export function checkTls(
  host: string,
  port = 443,
): Promise<{
  host: string
  validTo: string
  daysLeft: number
  issuer: string
  subject: string
  authorized: boolean
}> {
  return new Promise((resolve, reject) => {
    const s = connect(
      { host, port, servername: host, timeout: 8000, rejectUnauthorized: false },
      () => {
        const c = s.getPeerCertificate()
        const validTo = new Date(c.valid_to)
        resolve({
          host,
          validTo: validTo.toISOString(),
          daysLeft: Math.floor((validTo.getTime() - Date.now()) / 86_400_000),
          issuer: String(c.issuer?.O ?? c.issuer?.CN ?? ''),
          subject: String(c.subject?.CN ?? ''),
          authorized: s.authorized,
        })
        s.end()
      },
    )
    s.on('timeout', () => (s.destroy(), reject(new Error('timeout'))))
    s.on('error', reject)
  })
}

/** HTTP(S) reachability check. */
export async function checkHttp(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ url: string; ok: boolean; status: number | null; ms: number; error?: string }> {
  const started = Date.now()
  try {
    const r = await fetchImpl(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
    })
    void r.body?.cancel()
    return { url, ok: r.status < 400, status: r.status, ms: Date.now() - started }
  } catch (e) {
    return { url, ok: false, status: null, ms: Date.now() - started, error: (e as Error).message }
  }
}

/** Internet connectivity + latency (HTTP to Cloudflare and Google). */
export async function checkInternet(fetchImpl: typeof fetch = fetch) {
  const targets = ['https://1.1.1.1/cdn-cgi/trace', 'https://www.google.com/generate_204']
  const results = await Promise.all(targets.map((t) => checkHttp(t, fetchImpl)))
  const ok = results.some((r) => r.ok)
  return {
    online: ok,
    latencyMs: ok ? Math.min(...results.filter((r) => r.ok).map((r) => r.ms)) : null,
    results,
  }
}
