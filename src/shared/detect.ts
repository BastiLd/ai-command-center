/** Input-type detection for the universal input ("paste anything"). Pure, shared by client & server. */
export type InputKind =
  | 'ipv4'
  | 'ipv6'
  | 'cidr'
  | 'domain'
  | 'url'
  | 'email'
  | 'md5'
  | 'sha1'
  | 'sha256'
  | 'asn'
  | 'username'
  | 'mac'
  | 'coordinates'
  | 'cve'
  | 'text'
  | 'file'
  | 'image'

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
const HEX = (n: number) => new RegExp(`^[a-f0-9]{${n}}$`, 'i')
const DOMAIN =
  /^(?=.{1,253}$)(?!-)(?:[a-z0-9-]{1,63}(?<!-)\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i
const EMAIL = /^[a-z0-9._%+-]{1,64}@((?:[a-z0-9-]{1,63}\.)+[a-z]{2,63})$/i
const MAC = /^([0-9a-f]{2})([:-]?)([0-9a-f]{2})(\2[0-9a-f]{2}){4}$/i
const ASN = /^AS\d{1,10}$/i
const COORDS = /^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/
const CVE = /^CVE-\d{4}-\d{4,}$/i
const USERNAME = /^@?[a-z0-9_.-]{2,32}$/i

export function isIPv4(s: string): boolean {
  return IPV4.test(s)
}

export function isIPv6(s: string): boolean {
  if (!s.includes(':') || s.length > 45) return false
  const [addr = '', ...rest] = s.split('%')
  if (rest.length > 1) return false
  const parts = addr.split('::')
  if (parts.length > 2) return false
  const groups = (p: string) => (p === '' ? [] : p.split(':'))
  const head = groups(parts[0] ?? '')
  const tail = parts.length === 2 ? groups(parts[1] ?? '') : []
  const all = [...head, ...tail]
  const last = all.at(-1) ?? ''
  const v4Tail = isIPv4(last)
  const hexGroups = v4Tail ? all.slice(0, -1) : all
  if (!hexGroups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return false
  const count = hexGroups.length + (v4Tail ? 2 : 0)
  return parts.length === 2 ? count < 8 : count === 8
}

export function isIP(s: string): boolean {
  return isIPv4(s) || isIPv6(s)
}

export function isCidr(s: string): boolean {
  const [ip, bits, ...rest] = s.split('/')
  if (rest.length || !ip || !bits || !/^\d{1,3}$/.test(bits)) return false
  const n = Number(bits)
  return (isIPv4(ip) && n <= 32) || (isIPv6(ip) && n <= 128)
}

export function isDomain(s: string): boolean {
  return DOMAIN.test(s) && !isIPv4(s)
}

export function isEmail(s: string): boolean {
  return EMAIL.test(s)
}

export function isHostname(s: string): boolean {
  return isDomain(s) || isIP(s) || /^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?$/i.test(s)
}

export function parseUrl(s: string): URL | null {
  try {
    const u = new URL(s)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u : null
  } catch {
    return null
  }
}

/** "hxxps://evil[.]com" → "https://evil.com" (common defanging in threat reports). */
export function refang(s: string): string {
  return s
    .trim()
    .replace(/^hxxp/i, 'http')
    .replace(/\[\.\]|\(\.\)|\{\.\}/g, '.')
    .replace(/\[:\]/g, ':')
    .replace(/\[@\]|\(at\)|\[at\]/gi, '@')
}

/** Display form that cannot be clicked accidentally. */
export function defang(s: string): string {
  return s.replace(/^http/i, 'hxxp').replace(/\./g, '[.]')
}

export interface Detection {
  kind: InputKind
  /** normalised value (refanged, trimmed; domain for urls is in `host`) */
  value: string
  host?: string
}

/** Detects all plausible kinds for an input, most specific first. */
export function detect(raw: string): Detection[] {
  const v = refang(raw)
  if (!v || v.length > 2048 || /\s/.test(v.replace(/\s*,\s*|\s*;\s*/, ','))) {
    const coords = v.match(COORDS)
    if (coords) return [{ kind: 'coordinates', value: `${coords[1]},${coords[2]}` }]
    return v ? [{ kind: 'text', value: v }] : []
  }
  const out: Detection[] = []
  const lower = v.toLowerCase()
  if (isIPv4(v)) out.push({ kind: 'ipv4', value: v })
  else if (isIPv6(v)) out.push({ kind: 'ipv6', value: lower })
  else if (isCidr(v)) out.push({ kind: 'cidr', value: lower })
  else if (CVE.test(v)) out.push({ kind: 'cve', value: v.toUpperCase() })
  else if (ASN.test(v)) out.push({ kind: 'asn', value: v.toUpperCase() })
  else if (HEX(64).test(v)) out.push({ kind: 'sha256', value: lower })
  else if (HEX(40).test(v)) out.push({ kind: 'sha1', value: lower })
  else if (HEX(32).test(v)) out.push({ kind: 'md5', value: lower })
  else if (MAC.test(v)) out.push({ kind: 'mac', value: normaliseMac(v) })
  else if (COORDS.test(v)) {
    const m = v.match(COORDS)!
    const lat = Number(m[1])
    const lon = Number(m[2])
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180)
      out.push({ kind: 'coordinates', value: `${lat},${lon}` })
  } else if (isEmail(v)) {
    out.push({ kind: 'email', value: lower, host: lower.split('@')[1]! })
  } else {
    const url = parseUrl(v)
    if (url) {
      out.push({ kind: 'url', value: url.toString(), host: url.hostname })
    } else if (isDomain(v)) {
      out.push({ kind: 'domain', value: lower.replace(/\.$/, '') })
      out.push({ kind: 'url', value: `https://${lower}/`, host: lower })
    } else if (/^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(v) && parseUrl(`https://${v}`)) {
      const u = parseUrl(`https://${v}`)!
      out.push({ kind: 'url', value: u.toString(), host: u.hostname })
    }
  }
  if (out.length === 0 && USERNAME.test(v))
    out.push({ kind: 'username', value: v.replace(/^@/, '') })
  if (out.length === 0) out.push({ kind: 'text', value: v })
  return out
}

export function normaliseMac(s: string): string {
  return (s.replace(/[^0-9a-f]/gi, '').match(/.{2}/g) ?? []).join(':').toLowerCase()
}

/** Value of the first detection matching one of the kinds (e.g. a host for DNS tools). */
export function pick(raw: string, kinds: InputKind[]): string | undefined {
  for (const d of detect(raw)) {
    if (kinds.includes(d.kind)) return d.value
    if (d.host && kinds.includes('domain') && isDomain(d.host)) return d.host
  }
  return undefined
}
