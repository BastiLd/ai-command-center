/**
 * Provider operations. They only use `fetch` via the context, so they run on the server (with keys,
 * cache and rate limits) and – for `browser: true` operations – directly in the lite edition.
 * All results are plain data; the UI renders them as text.
 */
import { isDomain, isIP, isIPv4, parseUrl } from './detect'

export interface AdapterCtx {
  fetchJson<T = unknown>(url: string, init?: RequestInit): Promise<T>
  fetchText(url: string, init?: RequestInit): Promise<string>
  fetchRaw(url: string, init?: RequestInit): Promise<Response>
  /** decrypted API key, if the provider has one configured */
  key?: string
  params: Record<string, unknown>
}

export class AdapterError extends Error {
  constructor(
    readonly code:
      'bad_input' | 'missing_key' | 'not_found' | 'upstream' | 'rate_limited' | 'unsupported',
    message: string,
    readonly status = 400,
  ) {
    super(message)
  }
}

type Adapter = (input: string, ctx: AdapterCtx) => Promise<unknown>

const enc = encodeURIComponent

function needKey(ctx: AdapterCtx, name: string): string {
  if (!ctx.key) throw new AdapterError('missing_key', `API key "${name}" is not configured`, 412)
  return ctx.key
}

function requireIp(s: string) {
  if (!isIP(s)) throw new AdapterError('bad_input', 'Not an IP address')
}
function requireDomain(s: string) {
  if (!isDomain(s)) throw new AdapterError('bad_input', 'Not a domain')
}

/* ───────────── DNS over HTTPS ───────────── */

export interface DnsAnswer {
  name: string
  type: string
  ttl: number
  data: string
}

const DNS_TYPES: Record<number, string> = {
  1: 'A',
  2: 'NS',
  5: 'CNAME',
  6: 'SOA',
  12: 'PTR',
  15: 'MX',
  16: 'TXT',
  28: 'AAAA',
  33: 'SRV',
  43: 'DS',
  48: 'DNSKEY',
  257: 'CAA',
  65: 'HTTPS',
}

async function doh(
  ctx: AdapterCtx,
  name: string,
  type: string,
): Promise<{ status: number; answers: DnsAnswer[]; dnssec: boolean }> {
  const r = await ctx.fetchJson<{
    Status: number
    AD?: boolean
    Answer?: { name: string; type: number; TTL: number; data: string }[]
  }>(`https://dns.google/resolve?name=${enc(name)}&type=${type}`)
  return {
    status: r.Status,
    dnssec: !!r.AD,
    answers: (r.Answer ?? []).map((a) => ({
      name: a.name.replace(/\.$/, ''),
      type: DNS_TYPES[a.type] ?? String(a.type),
      ttl: a.TTL,
      data: a.data.replace(/^"|"$/g, '').replace(/" "/g, ''),
    })),
  }
}

export function reverseName(ip: string): string {
  if (isIPv4(ip)) return `${ip.split('.').reverse().join('.')}.in-addr.arpa`
  // expand IPv6
  const [head = '', tail = ''] = ip.split('::')
  const h = head ? head.split(':') : []
  const t = tail ? tail.split(':') : []
  const groups = [...h, ...Array(8 - h.length - t.length).fill('0'), ...t].map((g) =>
    g.padStart(4, '0'),
  )
  return `${groups.join('').split('').reverse().join('.')}.ip6.arpa`
}

export interface MailCheck {
  mx: DnsAnswer[]
  spf: string | null
  spfAll: string | null
  dmarc: string | null
  dmarcPolicy: string | null
  mtaSts: string | null
  tlsRpt: string | null
  bimi: string | null
  dnssec: boolean
  findings: { level: 'ok' | 'warn' | 'bad'; code: string }[]
}

export function analyseMail(input: {
  mx: DnsAnswer[]
  txt: string[]
  dmarc: string[]
  mtaSts: string[]
  tlsRpt: string[]
  bimi: string[]
  dnssec: boolean
}): MailCheck {
  const spfs = input.txt.filter((t) => /^v=spf1\b/i.test(t))
  const spf = spfs[0] ?? null
  const spfAll = spf?.match(/([~?+-])all\b/)?.[0] ?? null
  const dmarc = input.dmarc.find((t) => /^v=DMARC1/i.test(t)) ?? null
  const dmarcPolicy = dmarc?.match(/\bp=(\w+)/i)?.[1]?.toLowerCase() ?? null
  const findings: MailCheck['findings'] = []
  findings.push(
    input.mx.length ? { level: 'ok', code: 'mx.present' } : { level: 'warn', code: 'mx.missing' },
  )
  if (!spf) findings.push({ level: 'bad', code: 'spf.missing' })
  else if (spfs.length > 1) findings.push({ level: 'bad', code: 'spf.multiple' })
  else if (spfAll === '+all') findings.push({ level: 'bad', code: 'spf.plusAll' })
  else if (spfAll === '-all') findings.push({ level: 'ok', code: 'spf.hardfail' })
  else findings.push({ level: 'warn', code: 'spf.softfail' })
  if (!dmarc) findings.push({ level: 'bad', code: 'dmarc.missing' })
  else if (dmarcPolicy === 'none') findings.push({ level: 'warn', code: 'dmarc.none' })
  else findings.push({ level: 'ok', code: 'dmarc.enforced' })
  findings.push(
    input.mtaSts.length
      ? { level: 'ok', code: 'mtasts.present' }
      : { level: 'warn', code: 'mtasts.missing' },
  )
  findings.push(
    input.dnssec ? { level: 'ok', code: 'dnssec.on' } : { level: 'warn', code: 'dnssec.off' },
  )
  return {
    mx: input.mx,
    spf,
    spfAll,
    dmarc,
    dmarcPolicy,
    mtaSts: input.mtaSts[0] ?? null,
    tlsRpt: input.tlsRpt[0] ?? null,
    bimi: input.bimi[0] ?? null,
    dnssec: input.dnssec,
    findings,
  }
}

const txtOf = (r: { answers: DnsAnswer[] }) =>
  r.answers.filter((a) => a.type === 'TXT').map((a) => a.data)

/* ───────────── Adapters ───────────── */

export const ADAPTERS: Record<string, Record<string, Adapter>> = {
  internetdb: {
    async ip(input, ctx) {
      if (!isIPv4(input)) throw new AdapterError('bad_input', 'InternetDB supports IPv4 only')
      const res = await ctx.fetchRaw(`https://internetdb.shodan.io/${input}`)
      if (res.status === 404)
        return {
          ip: input,
          ports: [],
          cpes: [],
          hostnames: [],
          tags: [],
          vulns: [],
          notFound: true,
        }
      if (!res.ok) throw new AdapterError('upstream', `InternetDB HTTP ${res.status}`, 502)
      return res.json()
    },
  },

  shodan: {
    async host(input, ctx) {
      requireIp(input)
      return ctx.fetchJson(
        `https://api.shodan.io/shodan/host/${enc(input)}?minify=true&key=${enc(needKey(ctx, 'shodan'))}`,
      )
    },
  },

  ripestat: {
    async overview(input, ctx) {
      const base = 'https://stat.ripe.net/data'
      const q = `resource=${enc(input)}&sourceapp=ai-command-center`
      const [overview, network] = await Promise.all([
        ctx
          .fetchJson<{ data: unknown }>(`${base}/prefix-overview/data.json?${q}`)
          .catch(() => null),
        /^AS/i.test(input)
          ? Promise.resolve(null)
          : ctx
              .fetchJson<{ data: unknown }>(`${base}/network-info/data.json?${q}`)
              .catch(() => null),
      ])
      const asOverview = /^AS/i.test(input)
        ? await ctx
            .fetchJson<{ data: unknown }>(`${base}/as-overview/data.json?${q}`)
            .catch(() => null)
        : null
      return {
        prefix: overview?.data ?? null,
        network: network?.data ?? null,
        as: asOverview?.data ?? null,
      }
    },
    async geoloc(input, ctx) {
      const r = await ctx.fetchJson<{ data: unknown }>(
        `https://stat.ripe.net/data/maxmind-geo-lite/data.json?resource=${enc(input)}&sourceapp=ai-command-center`,
      )
      return r.data
    },
  },

  dns: {
    async records(input, ctx) {
      requireDomain(input)
      const types = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'CAA', 'SOA']
      const results = await Promise.all(types.map((t) => doh(ctx, input, t).catch(() => null)))
      const records: DnsAnswer[] = []
      let dnssec = false
      results.forEach((r, i) => {
        if (!r) return
        dnssec ||= r.dnssec
        // DoH returns CNAME chains for A/AAAA – keep only the requested type
        records.push(...r.answers.filter((a) => a.type === types[i]))
      })
      return { domain: input, dnssec, records }
    },
    async mail(input, ctx) {
      requireDomain(input)
      const [mx, txt, dmarc, mtaSts, tlsRpt, bimi] = await Promise.all([
        doh(ctx, input, 'MX'),
        doh(ctx, input, 'TXT'),
        doh(ctx, `_dmarc.${input}`, 'TXT'),
        doh(ctx, `_mta-sts.${input}`, 'TXT'),
        doh(ctx, `_smtp._tls.${input}`, 'TXT'),
        doh(ctx, `default._bimi.${input}`, 'TXT'),
      ])
      return analyseMail({
        mx: mx.answers.filter((a) => a.type === 'MX'),
        txt: txtOf(txt),
        dmarc: txtOf(dmarc),
        mtaSts: txtOf(mtaSts),
        tlsRpt: txtOf(tlsRpt),
        bimi: txtOf(bimi),
        dnssec: mx.dnssec || txt.dnssec,
      })
    },
    async reverse(input, ctx) {
      requireIp(input)
      const r = await doh(ctx, reverseName(input), 'PTR')
      return {
        ip: input,
        names: r.answers.filter((a) => a.type === 'PTR').map((a) => a.data.replace(/\.$/, '')),
      }
    },
  },

  rdap: {
    async domain(input, ctx) {
      requireDomain(input)
      return summariseRdap(await ctx.fetchJson(`https://rdap.org/domain/${enc(input)}`))
    },
    async ip(input, ctx) {
      requireIp(input)
      return summariseRdap(await ctx.fetchJson(`https://rdap.org/ip/${enc(input)}`))
    },
  },

  crtsh: {
    async domain(input, ctx) {
      requireDomain(input)
      const rows = await ctx.fetchJson<
        {
          name_value: string
          issuer_name: string
          not_before: string
          not_after: string
          id: number
        }[]
      >(`https://crt.sh/?q=${enc(`%.${input}`)}&output=json&exclude=expired`)
      const names = new Map<string, { firstSeen: string; lastSeen: string; count: number }>()
      for (const r of rows) {
        for (const n of r.name_value.split('\n')) {
          const name = n.trim().toLowerCase()
          if (!name) continue
          const cur = names.get(name)
          if (!cur) names.set(name, { firstSeen: r.not_before, lastSeen: r.not_before, count: 1 })
          else {
            cur.count++
            if (r.not_before < cur.firstSeen) cur.firstSeen = r.not_before
            if (r.not_before > cur.lastSeen) cur.lastSeen = r.not_before
          }
        }
      }
      const issuers = [
        ...new Set(rows.map((r) => r.issuer_name.match(/O=([^,]+)/)?.[1] ?? r.issuer_name)),
      ]
      return {
        domain: input,
        certificates: rows.length,
        issuers,
        names: [...names.entries()]
          .map(([name, v]) => ({ name, ...v }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      }
    },
  },

  wayback: {
    async closest(input, ctx) {
      const r = await ctx.fetchJson<{
        archived_snapshots?: {
          closest?: { url: string; timestamp: string; status: string; available: boolean }
        }
      }>(`https://archive.org/wayback/available?url=${enc(input)}`)
      return r.archived_snapshots?.closest ?? null
    },
    async snapshots(input, ctx) {
      const rows = await ctx.fetchJson<string[][]>(
        `https://web.archive.org/cdx/search/cdx?url=${enc(input)}&output=json&limit=200&collapse=timestamp:6&fl=timestamp,original,statuscode,mimetype`,
      )
      const [, ...data] = rows
      return data.map(([timestamp, original, status, mime]) => ({
        timestamp,
        original,
        status,
        mime,
        url: `https://web.archive.org/web/${timestamp}/${original}`,
      }))
    },
  },

  pwnedpasswords: {
    /** k-anonymity: only the first 5 hex chars of the SHA-1 leave the device */
    async range(input, ctx) {
      if (!/^[0-9a-f]{5}$/i.test(input))
        throw new AdapterError('bad_input', 'Expected a 5-character SHA-1 prefix')
      const text = await ctx.fetchText(
        `https://api.pwnedpasswords.com/range/${input.toUpperCase()}`,
        { headers: { 'Add-Padding': 'true' } },
      )
      return text
        .split(/\r?\n/)
        .map((l) => l.trim().split(':'))
        .filter((p) => p.length === 2 && Number(p[1]) > 0)
        .map(([suffix, count]) => ({ suffix: suffix!, count: Number(count) }))
    },
  },

  hibp: {
    async breaches(input, ctx) {
      const res = await ctx.fetchRaw(
        `https://haveibeenpwned.com/api/v3/breachedaccount/${enc(input)}?truncateResponse=false`,
        { headers: { 'hibp-api-key': needKey(ctx, 'hibp') } },
      )
      if (res.status === 404) return []
      if (!res.ok) throw new AdapterError('upstream', `HIBP HTTP ${res.status}`, 502)
      const list = (await res.json()) as {
        Name: string
        Title: string
        BreachDate: string
        DataClasses: string[]
        PwnCount: number
        Domain: string
      }[]
      return list.map((b) => ({
        name: b.Title || b.Name,
        domain: b.Domain,
        date: b.BreachDate,
        count: b.PwnCount,
        data: b.DataClasses,
      }))
    },
  },

  virustotal: {
    async file(input, ctx) {
      return vt(ctx, `files/${enc(input)}`)
    },
    async url(input, ctx) {
      const id = btoa(input).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
      return vt(ctx, `urls/${id}`)
    },
    async domain(input, ctx) {
      requireDomain(input)
      return vt(ctx, `domains/${enc(input)}`)
    },
    async ip(input, ctx) {
      requireIp(input)
      return vt(ctx, `ip_addresses/${enc(input)}`)
    },
  },

  urlscan: {
    async search(input, ctx) {
      const field = isIP(input) ? 'ip' : isDomain(input) ? 'domain' : 'page.url'
      const q = field === 'page.url' ? `page.url:"${input.replace(/"/g, '')}"` : `${field}:${input}`
      const r = await ctx.fetchJson<{
        results: {
          task: { url: string; time: string; visibility: string }
          page: { domain: string; ip?: string; country?: string; status?: string; title?: string }
          _id: string
          screenshot?: string
          verdicts?: { overall?: { malicious?: boolean } }
        }[]
        total: number
      }>(
        `https://urlscan.io/api/v1/search/?q=${enc(q)}&size=50`,
        ctx.key ? { headers: { 'API-Key': ctx.key } } : {},
      )
      return {
        total: r.total,
        results: r.results.map((x) => ({
          id: x._id,
          url: x.task.url,
          time: x.task.time,
          visibility: x.task.visibility,
          domain: x.page.domain,
          ip: x.page.ip,
          country: x.page.country,
          status: x.page.status,
          title: x.page.title,
          malicious: x.verdicts?.overall?.malicious ?? null,
          link: `https://urlscan.io/result/${x._id}/`,
        })),
      }
    },
    async scan(input, ctx) {
      if (!parseUrl(input)) throw new AdapterError('bad_input', 'Not an http(s) URL')
      const visibility = ['public', 'unlisted', 'private'].includes(String(ctx.params.visibility))
        ? String(ctx.params.visibility)
        : 'private'
      return ctx.fetchJson(`https://urlscan.io/api/v1/scan/`, {
        method: 'POST',
        headers: { 'API-Key': needKey(ctx, 'urlscan'), 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: input, visibility }),
      })
    },
    async result(input, ctx) {
      if (!/^[0-9a-f-]{36}$/i.test(input)) throw new AdapterError('bad_input', 'Not a scan id')
      const res = await ctx.fetchRaw(`https://urlscan.io/api/v1/result/${input}/`)
      if (res.status === 404) return { pending: true }
      if (!res.ok) throw new AdapterError('upstream', `urlscan HTTP ${res.status}`, 502)
      const r = (await res.json()) as {
        page?: unknown
        verdicts?: unknown
        lists?: { ips?: string[]; domains?: string[]; urls?: string[] }
        task?: { screenshotURL?: string; reportURL?: string }
      }
      return {
        pending: false,
        page: r.page,
        verdicts: r.verdicts,
        ips: r.lists?.ips?.slice(0, 50),
        domains: r.lists?.domains?.slice(0, 50),
        report: r.task?.reportURL,
        screenshot: r.task?.screenshotURL,
      }
    },
  },

  abusech: {
    async urlhaus(input, ctx) {
      const key = needKey(ctx, 'abusech')
      const isUrl = !!parseUrl(input)
      const body = new URLSearchParams(isUrl ? { url: input } : { host: input })
      return ctx.fetchJson(`https://urlhaus-api.abuse.ch/v1/${isUrl ? 'url' : 'host'}/`, {
        method: 'POST',
        headers: { 'Auth-Key': key },
        body,
      })
    },
    async threatfox(input, ctx) {
      return ctx.fetchJson('https://threatfox-api.abuse.ch/api/v1/', {
        method: 'POST',
        headers: { 'Auth-Key': needKey(ctx, 'abusech'), 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'search_ioc', search_term: input, exact_match: true }),
      })
    },
    async bazaar(input, ctx) {
      return ctx.fetchJson('https://mb-api.abuse.ch/api/v1/', {
        method: 'POST',
        headers: { 'Auth-Key': needKey(ctx, 'abusech') },
        body: new URLSearchParams({ query: 'get_info', hash: input }),
      })
    },
  },

  abuseipdb: {
    async check(input, ctx) {
      requireIp(input)
      const r = await ctx.fetchJson<{ data: unknown }>(
        `https://api.abuseipdb.com/api/v2/check?ipAddress=${enc(input)}&maxAgeInDays=90`,
        { headers: { Key: needKey(ctx, 'abuseipdb'), Accept: 'application/json' } },
      )
      return r.data
    },
  },

  greynoise: {
    async ip(input, ctx) {
      requireIp(input)
      const res = await ctx.fetchRaw(`https://api.greynoise.io/v3/community/${enc(input)}`, {
        headers: ctx.key ? { key: ctx.key } : {},
      })
      if (res.status === 404)
        return { ip: input, noise: false, riot: false, message: 'not observed' }
      if (res.status === 429)
        throw new AdapterError('rate_limited', 'GreyNoise community limit reached', 429)
      if (!res.ok) throw new AdapterError('upstream', `GreyNoise HTTP ${res.status}`, 502)
      return res.json()
    },
  },

  nvd: {
    async cve(input, ctx) {
      const r = await ctx.fetchJson<{ vulnerabilities: { cve: NvdCve }[] }>(
        `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${enc(input.toUpperCase())}`,
        ctx.key ? { headers: { apiKey: ctx.key } } : {},
      )
      const c = r.vulnerabilities[0]?.cve
      if (!c) throw new AdapterError('not_found', 'CVE not found', 404)
      return summariseCve(c)
    },
    async search(input, ctx) {
      const r = await ctx.fetchJson<{ totalResults: number; vulnerabilities: { cve: NvdCve }[] }>(
        `https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${enc(input)}&resultsPerPage=40`,
        ctx.key ? { headers: { apiKey: ctx.key } } : {},
      )
      return { total: r.totalResults, items: r.vulnerabilities.map((v) => summariseCve(v.cve)) }
    },
  },

  kev: {
    async recent(_input, ctx) {
      const r = await kevCatalog(ctx)
      const days = Number(ctx.params.days ?? 30)
      const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
      return {
        catalogVersion: r.catalogVersion,
        total: r.count,
        items: r.vulnerabilities
          .filter((v) => v.dateAdded >= since)
          .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded)),
      }
    },
    async cve(input, ctx) {
      const r = await kevCatalog(ctx)
      return r.vulnerabilities.find((v) => v.cveID === input.toUpperCase()) ?? null
    },
  },

  adsblol: {
    async area(input, ctx) {
      const [lat, lon] = input.split(',').map(Number)
      if (!Number.isFinite(lat) || !Number.isFinite(lon))
        throw new AdapterError('bad_input', 'Expected "lat,lon"')
      const dist = Math.min(Math.max(Number(ctx.params.dist ?? 25), 1), 250)
      const r = await ctx.fetchJson<{ ac?: Record<string, unknown>[]; now?: number }>(
        `https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${dist}`,
        ctx.key ? { headers: { 'x-api-key': ctx.key } } : {},
      )
      return {
        now: r.now,
        aircraft: (r.ac ?? []).map((a) => ({
          hex: a.hex,
          flight: typeof a.flight === 'string' ? a.flight.trim() : null,
          reg: a.r ?? null,
          type: a.t ?? null,
          alt: a.alt_baro ?? null,
          speed: a.gs ?? null,
          track: a.track ?? null,
          lat: a.lat ?? null,
          lon: a.lon ?? null,
          squawk: a.squawk ?? null,
          dist: a.dst ?? null,
        })),
      }
    },
  },

  embed: {
    async check(input, ctx) {
      if (!parseUrl(input)) throw new AdapterError('bad_input', 'Not an http(s) URL')
      const res = await ctx.fetchRaw(input, { method: 'GET', redirect: 'follow' })
      const xfo = res.headers.get('x-frame-options')
      const csp = res.headers.get('content-security-policy')
      const fa = csp?.match(/frame-ancestors\s+([^;]+)/i)?.[1]?.trim() ?? null
      const blocked = !!xfo || (fa !== null && !/\*/.test(fa))
      void res.body?.cancel()
      return {
        url: input,
        status: res.status,
        xFrameOptions: xfo,
        frameAncestors: fa,
        embeddable: !blocked,
      }
    },
  },
}

/* ───────────── helpers ───────────── */

async function vt(ctx: AdapterCtx, path: string) {
  const res = await ctx.fetchRaw(`https://www.virustotal.com/api/v3/${path}`, {
    headers: { 'x-apikey': needKey(ctx, 'virustotal') },
  })
  if (res.status === 404) return { found: false }
  if (res.status === 429) throw new AdapterError('rate_limited', 'VirusTotal quota exceeded', 429)
  if (!res.ok) throw new AdapterError('upstream', `VirusTotal HTTP ${res.status}`, 502)
  const body = (await res.json()) as {
    data: { id: string; type: string; attributes: Record<string, unknown> }
  }
  const a = body.data.attributes
  return {
    found: true,
    id: body.data.id,
    type: body.data.type,
    stats: a.last_analysis_stats ?? null,
    reputation: a.reputation ?? null,
    names: a.names ?? null,
    meaningfulName: a.meaningful_name ?? null,
    size: a.size ?? null,
    typeDescription: a.type_description ?? null,
    firstSeen: a.first_submission_date ?? null,
    lastAnalysis: a.last_analysis_date ?? null,
    categories: a.categories ?? null,
    country: a.country ?? null,
    asOwner: a.as_owner ?? null,
    tags: a.tags ?? null,
    link: `https://www.virustotal.com/gui/${body.data.type === 'ip_address' ? 'ip-address' : body.data.type}/${body.data.id}`,
  }
}

interface NvdCve {
  id: string
  published: string
  lastModified: string
  vulnStatus: string
  descriptions: { lang: string; value: string }[]
  metrics?: Record<
    string,
    {
      cvssData: { baseScore: number; baseSeverity?: string; vectorString: string }
      baseSeverity?: string
    }[]
  >
  weaknesses?: { description: { value: string }[] }[]
  references?: { url: string }[]
  cisaExploitAdd?: string
}

export function summariseCve(c: NvdCve) {
  const metric =
    c.metrics?.cvssMetricV40?.[0] ??
    c.metrics?.cvssMetricV31?.[0] ??
    c.metrics?.cvssMetricV30?.[0] ??
    c.metrics?.cvssMetricV2?.[0]
  return {
    id: c.id,
    published: c.published,
    modified: c.lastModified,
    status: c.vulnStatus,
    description: c.descriptions.find((d) => d.lang === 'en')?.value ?? '',
    score: metric?.cvssData.baseScore ?? null,
    severity: metric?.cvssData.baseSeverity ?? metric?.baseSeverity ?? null,
    vector: metric?.cvssData.vectorString ?? null,
    cwe: [...new Set((c.weaknesses ?? []).flatMap((w) => w.description.map((d) => d.value)))],
    references: (c.references ?? []).slice(0, 15).map((r) => r.url),
    kev: c.cisaExploitAdd ?? null,
  }
}

interface KevItem {
  cveID: string
  vendorProject: string
  product: string
  vulnerabilityName: string
  dateAdded: string
  shortDescription: string
  requiredAction: string
  dueDate: string
  knownRansomwareCampaignUse: string
}

async function kevCatalog(ctx: AdapterCtx) {
  return ctx.fetchJson<{ catalogVersion: string; count: number; vulnerabilities: KevItem[] }>(
    'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json',
  )
}

function summariseRdap(r: unknown) {
  const o = r as {
    ldhName?: string
    handle?: string
    name?: string
    status?: string[]
    events?: { eventAction: string; eventDate: string }[]
    nameservers?: { ldhName: string }[]
    entities?: {
      roles?: string[]
      vcardArray?: [string, [string, unknown, string, unknown][]]
      handle?: string
    }[]
    startAddress?: string
    endAddress?: string
    country?: string
    secureDNS?: { delegationSigned?: boolean }
    port43?: string
  }
  const ev = (a: string) => o.events?.find((e) => e.eventAction === a)?.eventDate ?? null
  const entity = (role: string) => {
    const e = o.entities?.find((x) => x.roles?.includes(role))
    const fn = e?.vcardArray?.[1]?.find((f) => f[0] === 'fn')?.[3]
    return typeof fn === 'string' ? fn : (e?.handle ?? null)
  }
  return {
    name: o.ldhName ?? o.name ?? o.handle ?? null,
    handle: o.handle ?? null,
    status: o.status ?? [],
    registered: ev('registration'),
    changed: ev('last changed'),
    expires: ev('expiration'),
    registrar: entity('registrar'),
    registrant: entity('registrant'),
    nameservers: (o.nameservers ?? []).map((n) => n.ldhName.toLowerCase()),
    dnssec: o.secureDNS?.delegationSigned ?? null,
    range: o.startAddress ? `${o.startAddress} – ${o.endAddress}` : null,
    country: o.country ?? null,
    whoisServer: o.port43 ?? null,
  }
}
