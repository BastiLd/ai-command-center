import { spawn, spawnSync } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { Socket } from 'node:net'
import { isHostname, isIP, normaliseMac } from '@/shared/detect'

/**
 * Detection-only network tools. Targets are validated strictly and passed as separate argv
 * entries (never through a shell). No exploit or brute-force functionality.
 */
export class NetError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export function validateHost(host: string): string {
  const h = host.trim().toLowerCase()
  if (!h || h.length > 253 || h.startsWith('-') || !isHostname(h))
    throw new NetError('bad_host', 'Invalid host')
  return h
}

function runCmd(
  cmd: string,
  args: string[],
  timeoutMs: number,
): Promise<{ code: number | null; out: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { windowsHide: true, shell: false })
    let out = ''
    const add = (b: Buffer) => {
      if (out.length < 200_000) out += b.toString('utf8')
    }
    child.stdout.on('data', add)
    child.stderr.on('data', add)
    const timer = setTimeout(() => child.kill(), timeoutMs)
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(new NetError('spawn_failed', e.message))
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code, out })
    })
  })
}

export interface PingResult {
  host: string
  alive: boolean
  sent: number
  received: number
  times: number[]
  avgMs: number | null
  raw: string
}

export function parsePing(out: string, sent: number): Omit<PingResult, 'host' | 'raw'> {
  const times = [...out.matchAll(/(?:time|Zeit)[=<]\s*([\d.,]+)\s*ms/gi)].map((m) =>
    Number(m[1]!.replace(',', '.')),
  )
  const received = times.length
  return {
    alive: received > 0,
    sent,
    received,
    times,
    avgMs: received ? Math.round((times.reduce((a, b) => a + b, 0) / received) * 10) / 10 : null,
  }
}

export async function ping(hostRaw: string, count = 4): Promise<PingResult> {
  const host = validateHost(hostRaw)
  const n = Math.min(Math.max(Math.trunc(count), 1), 10)
  const args =
    process.platform === 'win32'
      ? ['-n', String(n), '-w', '2000', host]
      : ['-c', String(n), '-W', '2', host]
  const { out } = await runCmd('ping', args, 30_000)
  return { host, ...parsePing(out, n), raw: out.slice(0, 4000) }
}

export async function checkPort(
  host: string,
  port: number,
  timeoutMs = 2500,
): Promise<{ port: number; open: boolean; ms: number | null; error?: string }> {
  return new Promise((resolve) => {
    const started = Date.now()
    const s = new Socket()
    const done = (open: boolean, error?: string) => {
      s.destroy()
      resolve({ port, open, ms: open ? Date.now() - started : null, ...(error ? { error } : {}) })
    }
    s.setTimeout(timeoutMs)
    s.once('connect', () => done(true))
    s.once('timeout', () => done(false, 'timeout'))
    s.once('error', (e: NodeJS.ErrnoException) => done(false, e.code ?? 'error'))
    s.connect(port, host)
  })
}

export async function checkPorts(hostRaw: string, ports: number[]) {
  const host = validateHost(hostRaw)
  const list = [...new Set(ports.map((p) => Math.trunc(p)))]
    .filter((p) => p > 0 && p < 65536)
    .slice(0, 64)
  if (!list.length) throw new NetError('bad_ports', 'No valid ports')
  const results: Awaited<ReturnType<typeof checkPort>>[] = []
  // small batches – this is a check, not a scanner
  for (let i = 0; i < list.length; i += 8) {
    results.push(...(await Promise.all(list.slice(i, i + 8).map((p) => checkPort(host, p)))))
  }
  return { host, results }
}

export function magicPacket(mac: string): Buffer {
  const norm = normaliseMac(mac)
  if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(norm))
    throw new NetError('bad_mac', 'Invalid MAC address')
  const bytes = Buffer.from(norm.replace(/:/g, ''), 'hex')
  return Buffer.concat([Buffer.alloc(6, 0xff), ...Array.from({ length: 16 }, () => bytes)])
}

export async function wakeOnLan(
  mac: string,
  broadcast = '255.255.255.255',
  port = 9,
): Promise<{ sent: true; mac: string }> {
  if (!isIP(broadcast)) throw new NetError('bad_broadcast', 'Invalid broadcast address')
  const packet = magicPacket(mac)
  await new Promise<void>((resolve, reject) => {
    const sock = createSocket('udp4')
    sock.once('error', (e) => {
      sock.close()
      reject(new NetError('send_failed', e.message))
    })
    sock.bind(() => {
      sock.setBroadcast(true)
      sock.send(packet, port, broadcast, (err) => {
        sock.close()
        if (err) reject(new NetError('send_failed', err.message))
        else resolve()
      })
    })
  })
  return { sent: true, mac: normaliseMac(mac) }
}

let nmapPath: string | null | undefined
export function nmapAvailable(): string | null {
  if (nmapPath !== undefined) return nmapPath
  const probe = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['nmap'], {
    encoding: 'utf8',
    windowsHide: true,
  })
  nmapPath = probe.status === 0 ? probe.stdout.split(/\r?\n/)[0]?.trim() || null : null
  return nmapPath
}

/** Service/version detection only (`-sV`). No scripts, no OS fingerprinting, no aggressive timing. */
export const NMAP_PROFILES = {
  quick: ['-sV', '-Pn', '--top-ports', '100', '-T3'],
  standard: ['-sV', '-Pn', '--top-ports', '1000', '-T3'],
  ping: ['-sn'],
} as const
export type NmapProfile = keyof typeof NMAP_PROFILES

export interface NmapPort {
  port: number
  proto: string
  state: string
  service: string
  version: string
}

export function parseNmap(out: string): NmapPort[] {
  const ports: NmapPort[] = []
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/^(\d+)\/(tcp|udp)\s+(\S+)\s+(\S+)\s*(.*)$/)
    if (m)
      ports.push({
        port: Number(m[1]),
        proto: m[2]!,
        state: m[3]!,
        service: m[4]!,
        version: m[5]!.trim(),
      })
  }
  return ports
}

export async function nmap(hostRaw: string, profile: NmapProfile = 'quick') {
  const bin = nmapAvailable()
  if (!bin) throw new NetError('nmap_missing', 'nmap is not installed')
  const host = validateHost(hostRaw.replace(/\/\d{1,3}$/, ''))
  const args = [...(NMAP_PROFILES[profile] ?? NMAP_PROFILES.quick), host]
  const { out, code } = await runCmd(bin, args, 5 * 60_000)
  return { host, profile, exitCode: code, ports: parseNmap(out), raw: out.slice(0, 20_000) }
}
