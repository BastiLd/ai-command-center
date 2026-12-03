/** Pure helpers for the toolbox (unit-tested). */

export function b64encode(s: string): string {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin)
}

export function b64decode(s: string): string {
  const norm = s.trim().replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '')
  const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4)
  const bin = atob(padded)
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

export const hexEncode = (s: string) =>
  Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, '0')).join(' ')

export function hexDecode(s: string): string {
  const clean = s.replace(/0x|[^0-9a-f]/gi, '')
  if (clean.length % 2) throw new Error('odd length')
  return new TextDecoder().decode(
    Uint8Array.from(clean.match(/.{2}/g) ?? [], (h) => parseInt(h, 16)),
  )
}

export interface JwtParts {
  header: unknown
  payload: unknown
  signature: string
  expires?: string
  issuedAt?: string
  expired?: boolean
}

export function decodeJwt(token: string): JwtParts {
  const parts = token.trim().split('.')
  if (parts.length < 2) throw new Error('not a JWT')
  const header = JSON.parse(b64decode(parts[0]!))
  const payload = JSON.parse(b64decode(parts[1]!)) as Record<string, unknown>
  const date = (v: unknown) =>
    typeof v === 'number' ? new Date(v * 1000).toISOString() : undefined
  const exp = date(payload.exp)
  return {
    header,
    payload,
    signature: parts[2] ?? '',
    ...(exp ? { expires: exp, expired: Date.now() > (payload.exp as number) * 1000 } : {}),
    ...(date(payload.iat) ? { issuedAt: date(payload.iat)! } : {}),
  }
}

const ipToInt = (ip: string) => ip.split('.').reduce((a, o) => (a << 8) + Number(o), 0) >>> 0
const intToIp = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')

export interface SubnetInfo {
  network: string
  broadcast: string
  netmask: string
  wildcard: string
  first: string
  last: string
  hosts: number
  prefix: number
  private: boolean
}

export function subnet(cidr: string): SubnetInfo {
  const m = cidr.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/)
  if (!m) throw new Error('expected a.b.c.d/nn')
  const prefix = Number(m[2])
  if (prefix > 32 || m[1]!.split('.').some((o) => Number(o) > 255)) throw new Error('out of range')
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  const net = (ipToInt(m[1]!) & mask) >>> 0
  const bc = (net | (~mask >>> 0)) >>> 0
  const hosts = prefix >= 31 ? 2 ** (32 - prefix) : 2 ** (32 - prefix) - 2
  const n = intToIp(net)
  return {
    network: n,
    broadcast: intToIp(bc),
    netmask: intToIp(mask),
    wildcard: intToIp(~mask >>> 0),
    first: intToIp(prefix >= 31 ? net : net + 1),
    last: intToIp(prefix >= 31 ? bc : bc - 1),
    hosts,
    prefix,
    private:
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(
        n,
      ),
  }
}

export function timestampInfo(input: string): { iso: string; unix: number; local: string } {
  const s = input.trim()
  let ms: number
  if (/^\d{9,10}$/.test(s)) ms = Number(s) * 1000
  else if (/^\d{12,13}$/.test(s)) ms = Number(s)
  else ms = Date.parse(s)
  if (!Number.isFinite(ms)) throw new Error('not a date')
  const d = new Date(ms)
  return { iso: d.toISOString(), unix: Math.floor(ms / 1000), local: d.toLocaleString() }
}
