import { create } from 'zustand'
import { load, save } from './persist'

/**
 * Your own domains, IPs, hosts and mail addresses. Stored only locally (IndexedDB of this browser).
 * Used to warn before active checks against systems that are not yours.
 */
export interface OwnTarget {
  value: string
  label?: string
  kind: 'domain' | 'ip' | 'host' | 'email' | 'cidr'
}

const KEY = 'acc.ownTargets.v1'

interface OwnTargetsState {
  targets: OwnTarget[]
  /** global switch for the "not yours" hint (decisions: can be turned off) */
  warn: boolean
  loaded: boolean
  load(): Promise<void>
  add(t: OwnTarget): void
  remove(value: string): void
  setWarn(on: boolean): void
}

export const useOwnTargets = create<OwnTargetsState>()((set, get) => ({
  targets: [],
  warn: true,
  loaded: false,
  async load() {
    const s = await load<{ targets: OwnTarget[]; warn: boolean }>(KEY)
    set({ targets: s?.targets ?? [], warn: s?.warn ?? true, loaded: true })
  },
  add(t) {
    const targets = [
      ...get().targets.filter((x) => x.value !== t.value.toLowerCase()),
      { ...t, value: t.value.toLowerCase() },
    ]
    set({ targets })
    void save(KEY, { targets, warn: get().warn })
  },
  remove(value) {
    const targets = get().targets.filter((x) => x.value !== value)
    set({ targets })
    void save(KEY, { targets, warn: get().warn })
  },
  setWarn(warn) {
    set({ warn })
    void save(KEY, { targets: get().targets, warn })
  },
}))

const ipToInt = (ip: string) => ip.split('.').reduce((a, o) => (a << 8) + Number(o), 0) >>> 0

/** True if the host is one of your own targets (exact, subdomain, or inside an own IPv4 CIDR). */
export function isOwnTarget(host: string, targets: OwnTarget[]): boolean {
  const h = host.toLowerCase()
  if (
    /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|fe80:)/.test(
      h,
    )
  )
    return true
  return targets.some((t) => {
    if (t.kind === 'cidr' && /^\d+\.\d+\.\d+\.\d+$/.test(h)) {
      const [net = '', bits = '32'] = t.value.split('/')
      const mask = Number(bits) === 0 ? 0 : (0xffffffff << (32 - Number(bits))) >>> 0
      return (ipToInt(h) & mask) >>> 0 === (ipToInt(net) & mask) >>> 0
    }
    return h === t.value || h.endsWith(`.${t.value}`)
  })
}
