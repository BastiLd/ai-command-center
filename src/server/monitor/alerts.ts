import type { Db } from '../db'
import { kvGet, kvSet } from '../kv'
import type { Logger } from '../logger'
import type { ToolRunner } from '../tools/runner'
import type { Vault } from '../vault/vault'
import { checkHttp, checkTls, fetchStatusPages } from './checks'
import { loadHomelab, tailscaleDevices } from './integrations'
import { channelSenders, type AlertMessage } from './notifiers'

export type RuleType =
  'status-page' | 'device-offline' | 'kev-keyword' | 'cert-expiry' | 'http-down'

export interface AlertRule {
  id: string
  type: RuleType
  name: string
  enabled: boolean
  params: {
    pages?: string[]
    names?: string[]
    keywords?: string[]
    hosts?: string[]
    days?: number
    urls?: string[]
  }
  /** extra channels besides the in-app inbox */
  channels: string[]
}

export const RULES_KEY = 'alerts.rules'
export const DEFAULT_RULES: AlertRule[] = [
  {
    id: 'r-status',
    type: 'status-page',
    name: 'Statusseiten',
    enabled: true,
    params: { pages: ['github', 'cloudflare', 'anthropic', 'tailscale'] },
    channels: [],
  },
  {
    id: 'r-devices',
    type: 'device-offline',
    name: 'Geräte offline',
    enabled: false,
    params: { names: [] },
    channels: [],
  },
  {
    id: 'r-kev',
    type: 'kev-keyword',
    name: 'Neue ausgenutzte Lücken',
    enabled: false,
    params: { keywords: ['fritz', 'synology', 'proxmox', 'home assistant'] },
    channels: [],
  },
  {
    id: 'r-cert',
    type: 'cert-expiry',
    name: 'Zertifikat läuft ab',
    enabled: false,
    params: { hosts: [], days: 14 },
    channels: [],
  },
  {
    id: 'r-http',
    type: 'http-down',
    name: 'Website down',
    enabled: false,
    params: { urls: [] },
    channels: [],
  },
]

export const loadRules = (db: Db): AlertRule[] => {
  const r = kvGet<{ rules: AlertRule[] }>(db, RULES_KEY, { rules: DEFAULT_RULES }).rules
  return Array.isArray(r) ? r : DEFAULT_RULES
}

export interface AlertDeps {
  db: Db
  vault: Vault
  runner: ToolRunner
  logger: Logger
  fetchImpl?: typeof fetch
  /** called for every new alert (live update for open clients) */
  onAlert?: (a: AlertMessage & { id: number }) => void
}

type Finding = AlertMessage & { key: string }

async function evaluate(rule: AlertRule, deps: AlertDeps): Promise<Finding[]> {
  const f = deps.fetchImpl ?? fetch
  switch (rule.type) {
    case 'status-page': {
      const pages = await fetchStatusPages(f)
      return pages
        .filter(
          (p) =>
            (rule.params.pages ?? []).includes(p.id) &&
            ['minor', 'major', 'critical'].includes(p.indicator),
        )
        .map((p) => ({
          key: `${p.id}:${p.indicator}:${p.incidents[0]?.name ?? ''}`,
          title: `${p.name}: ${p.description}`,
          body: p.incidents.map((i) => `${i.name} (${i.status})`).join('\n') || p.link,
          level: p.indicator === 'minor' ? 'warning' : 'critical',
        }))
    }
    case 'device-offline': {
      const { demo, devices } = await tailscaleDevices(deps.vault, loadHomelab(deps.db).tailnet, f)
      if (demo) return []
      const names = rule.params.names ?? []
      return devices
        .filter((d) => !d.online && (!names.length || names.includes(d.name)))
        .map((d) => ({
          key: `${d.id}:offline`,
          title: `${d.name} ist offline`,
          body: `Zuletzt gesehen: ${d.lastSeen ?? '–'}`,
          level: 'warning',
        }))
    }
    case 'kev-keyword': {
      const r = await deps.runner.run('kev', 'recent', 'recent', { days: 7 }, { source: 'alerts' })
      const items = (
        r.data as {
          items: {
            cveID: string
            vendorProject: string
            product: string
            vulnerabilityName: string
          }[]
        }
      ).items
      const kws = (rule.params.keywords ?? []).map((k) => k.toLowerCase()).filter(Boolean)
      return items
        .filter((i) => kws.some((k) => `${i.vendorProject} ${i.product}`.toLowerCase().includes(k)))
        .map((i) => ({
          key: i.cveID,
          title: `${i.cveID}: ${i.vendorProject} ${i.product}`,
          body: i.vulnerabilityName,
          level: 'critical',
        }))
    }
    case 'cert-expiry': {
      const out: Finding[] = []
      for (const host of rule.params.hosts ?? []) {
        try {
          const c = await checkTls(host)
          if (c.daysLeft <= (rule.params.days ?? 14))
            out.push({
              key: `${host}:${c.validTo}`,
              title: `Zertifikat für ${host} läuft in ${c.daysLeft} Tagen ab`,
              body: `Gültig bis ${c.validTo} (${c.issuer})`,
              level: c.daysLeft <= 3 ? 'critical' : 'warning',
            })
        } catch (e) {
          out.push({
            key: `${host}:tls-error`,
            title: `TLS-Prüfung für ${host} fehlgeschlagen`,
            body: (e as Error).message,
            level: 'warning',
          })
        }
      }
      return out
    }
    case 'http-down': {
      const res = await Promise.all((rule.params.urls ?? []).map((u) => checkHttp(u, f)))
      return res
        .filter((r) => !r.ok)
        .map((r) => ({
          key: `${r.url}:down`,
          title: `${r.url} nicht erreichbar`,
          body: r.error ?? `HTTP ${r.status}`,
          level: 'critical',
        }))
    }
  }
}

/**
 * Runs all enabled rules. Only findings that were not active in the previous run raise an alert
 * (transition-based, so an outage does not alert every 15 minutes).
 */
export async function runAlertChecks(deps: AlertDeps): Promise<number> {
  const rules = loadRules(deps.db).filter((r) => r.enabled)
  const senders = channelSenders(deps.db, deps.vault, deps.fetchImpl)
  let created = 0
  for (const rule of rules) {
    let findings: Finding[]
    try {
      findings = await evaluate(rule, deps)
    } catch (e) {
      deps.logger.warn('alert rule failed', { rule: rule.id, err: (e as Error).message })
      continue
    }
    const stateKey = `alerts.state.${rule.id}`
    const prev = new Set(kvGet<{ keys: string[] }>(deps.db, stateKey, { keys: [] }).keys)
    for (const f of findings) {
      if (prev.has(f.key)) continue
      const id = Number(
        deps.db
          .prepare('INSERT INTO alerts (rule_id, level, title, body) VALUES (?, ?, ?, ?)')
          .run(rule.id, f.level, f.title, f.body).lastInsertRowid,
      )
      created++
      deps.onAlert?.({ id, title: f.title, body: f.body, level: f.level })
      for (const ch of rule.channels) {
        const send = senders[ch]
        if (send)
          await send(f).catch((e: Error) =>
            deps.logger.warn('alert channel failed', { channel: ch, err: e.message }),
          )
      }
    }
    kvSet(deps.db, stateKey, { keys: findings.map((f) => f.key) })
  }
  return created
}
