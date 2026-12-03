/**
 * Data filter applied to everything sent to an AI provider (decisions: adjustable per provider).
 * - technical: personal data (emails, phone numbers, IBANs, card numbers) is redacted; technical
 *   indicators (IPs, domains, hashes) stay.
 * - pseudonymized: emails, IPs, domains, URLs and MACs are replaced by stable placeholders
 *   (<DOMAIN_1> …). The mapping stays local and is reversed for display and tool execution.
 * - all: nothing is changed.
 */
export type FilterMode = 'technical' | 'pseudonymized' | 'all'

const EMAIL = /[a-z0-9._%+-]{1,64}@(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}/gi
const PHONE = /(?<![\w.])(?:\+|00)\d[\d ()/-]{7,}\d(?![\w.])/g
const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g
const CARD = /\b(?:\d[ -]?){13,19}\b/g
const IPV4 = /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g
const IPV6 = /\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{1,4}\b/gi
const MAC = /\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi
const URL_RE = /\bhttps?:\/\/[^\s"'<>]+/gi
const DOMAIN = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,24})\b/gi

/** file-like suffixes we never treat as domains */
const NOT_TLD = new Set([
  'js',
  'ts',
  'json',
  'md',
  'txt',
  'png',
  'jpg',
  'html',
  'css',
  'exe',
  'dll',
  'py',
  'tsx',
  'mjs',
  'log',
  'pdf',
  'zip',
])

export interface PseudoMap {
  forward: Record<string, string>
  counters: Record<string, number>
}

export const emptyMap = (): PseudoMap => ({ forward: {}, counters: {} })

function placeholder(map: PseudoMap, kind: string, value: string): string {
  const key = value.toLowerCase()
  const existing = map.forward[key]
  if (existing) return existing
  const n = (map.counters[kind] = (map.counters[kind] ?? 0) + 1)
  const p = `<${kind}_${n}>`
  map.forward[key] = p
  return p
}

export function applyFilter(text: string, mode: FilterMode, map: PseudoMap): string {
  if (mode === 'all' || !text) return text
  let out = text.replace(EMAIL, (m) =>
    mode === 'technical' ? '[E-MAIL]' : placeholder(map, 'EMAIL', m),
  )
  out = out.replace(IBAN, '[IBAN]').replace(PHONE, '[TELEFON]')
  out = out.replace(CARD, (m) => (m.replace(/\D/g, '').length >= 13 ? '[KARTE]' : m))
  if (mode === 'technical') return out
  out = out.replace(URL_RE, (m) => placeholder(map, 'URL', m))
  out = out.replace(MAC, (m) => placeholder(map, 'MAC', m))
  out = out.replace(IPV4, (m) => placeholder(map, 'IP', m))
  out = out.replace(IPV6, (m) =>
    m.includes('::') || m.split(':').length >= 3 ? placeholder(map, 'IP', m) : m,
  )
  out = out.replace(DOMAIN, (m) => {
    const tld = m.split('.').at(-1)!.toLowerCase()
    return NOT_TLD.has(tld) ? m : placeholder(map, 'DOMAIN', m)
  })
  return out
}

/** Reverses placeholders (for display and before running tools). */
export function reverseFilter(text: string, map: PseudoMap): string {
  if (!text || !Object.keys(map.forward).length) return text
  const back = new Map(Object.entries(map.forward).map(([k, v]) => [v, k]))
  return text.replace(/<(EMAIL|URL|MAC|IP|DOMAIN)_\d+>/g, (m) => back.get(m) ?? m)
}

export function reverseDeep<T>(value: T, map: PseudoMap): T {
  if (typeof value === 'string') return reverseFilter(value, map) as T
  if (Array.isArray(value)) return value.map((v) => reverseDeep(v, map)) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, reverseDeep(v, map)])) as T
  }
  return value
}
