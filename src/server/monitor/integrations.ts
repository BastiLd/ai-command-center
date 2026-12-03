import type { Db } from '../db'
import { kvGet, kvSet } from '../kv'
import type { Vault } from '../vault/vault'

/**
 * Own devices (Tailscale) and homelab integrations (Fritz!Box, Portainer/Docker, Proxmox,
 * Home Assistant). Read-only. Until something is configured, demo data is shown (decisions).
 */
export type IntegrationType = 'portainer' | 'proxmox' | 'homeassistant' | 'fritzbox'

export interface Integration {
  id: string
  type: IntegrationType
  name: string
  url: string
  /** vault key name holding the token */
  keyName: string
  /** e.g. Portainer endpoint id */
  extra?: string
}

export interface HomelabSettings {
  integrations: Integration[]
  tailnet: string
  demo: boolean
}

export const HOMELAB_KEY = 'homelab.settings'
export const DEFAULT_HOMELAB: HomelabSettings = { integrations: [], tailnet: '-', demo: true }
export const loadHomelab = (db: Db) => kvGet(db, HOMELAB_KEY, DEFAULT_HOMELAB)
export const saveHomelab = (db: Db, s: HomelabSettings) => kvSet(db, HOMELAB_KEY, s)

export interface Device {
  id: string
  name: string
  os: string
  addresses: string[]
  online: boolean
  lastSeen: string | null
  user?: string
  updateAvailable?: boolean
  keyExpiry?: string | null
}

export const DEMO_DEVICES: Device[] = [
  {
    id: 'd1',
    name: 'homeserver',
    os: 'linux',
    addresses: ['100.64.0.1'],
    online: true,
    lastSeen: null,
    updateAvailable: false,
  },
  {
    id: 'd2',
    name: 'laptop',
    os: 'windows',
    addresses: ['100.64.0.2'],
    online: true,
    lastSeen: null,
  },
  {
    id: 'd3',
    name: 'phone',
    os: 'iOS',
    addresses: ['100.64.0.3'],
    online: false,
    lastSeen: new Date(Date.now() - 3 * 3600_000).toISOString(),
  },
  {
    id: 'd4',
    name: 'nas',
    os: 'linux',
    addresses: ['100.64.0.4'],
    online: true,
    lastSeen: null,
    updateAvailable: true,
  },
]

export async function tailscaleDevices(
  vault: Vault,
  tailnet: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ demo: boolean; devices: Device[] }> {
  const key = vault.get('tailscale')
  if (!key) return { demo: true, devices: DEMO_DEVICES }
  const r = await fetchImpl(
    `https://api.tailscale.com/api/v2/tailnet/${encodeURIComponent(tailnet || '-')}/devices?fields=all`,
    {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
    },
  )
  if (!r.ok) throw new Error(`Tailscale HTTP ${r.status}`)
  const j = (await r.json()) as {
    devices: {
      id: string
      hostname: string
      name: string
      os: string
      addresses: string[]
      lastSeen: string
      connectedToControl?: boolean
      user: string
      updateAvailable: boolean
      keyExpiryDisabled: boolean
      expires: string
    }[]
  }
  return {
    demo: false,
    devices: j.devices.map((d) => ({
      id: d.id,
      name: d.hostname || d.name.split('.')[0]!,
      os: d.os,
      addresses: d.addresses,
      online: d.connectedToControl ?? Date.now() - Date.parse(d.lastSeen) < 5 * 60_000,
      lastSeen: d.lastSeen,
      user: d.user,
      updateAvailable: d.updateAvailable,
      keyExpiry: d.keyExpiryDisabled ? null : d.expires,
    })),
  }
}

export interface HomelabSummary {
  id: string
  type: IntegrationType
  name: string
  demo: boolean
  ok: boolean
  error?: string
  items: { name: string; state: string; detail?: string }[]
}

const DEMO: Record<IntegrationType, HomelabSummary['items']> = {
  portainer: [
    { name: 'pihole', state: 'running', detail: 'pihole/pihole:latest' },
    { name: 'librespeed', state: 'running', detail: 'linuxserver/librespeed' },
    { name: 'ai-command-center', state: 'running', detail: 'ai-command-center:latest' },
    { name: 'backup-job', state: 'exited', detail: 'restic' },
  ],
  proxmox: [
    { name: 'pve / VM 100 homeassistant', state: 'running', detail: '2 vCPU · 4 GB' },
    { name: 'pve / CT 101 docker', state: 'running', detail: '4 vCPU · 8 GB' },
    { name: 'pve / VM 102 win-test', state: 'stopped' },
  ],
  homeassistant: [
    { name: 'sensor.wohnzimmer_temperatur', state: '21.4 °C' },
    { name: 'binary_sensor.haustuer', state: 'off' },
    { name: 'sensor.internet_download', state: '243 Mbit/s' },
  ],
  fritzbox: [
    { name: 'Internet', state: 'verbunden', detail: 'DSL 250/40 Mbit/s' },
    { name: 'WLAN 2,4 GHz', state: 'an', detail: '12 Geräte' },
    { name: 'WLAN 5 GHz', state: 'an', detail: '7 Geräte' },
    { name: 'FRITZ!OS', state: '8.20', detail: 'aktuell' },
  ],
}

async function fetchJson(url: string, headers: Record<string, string>, fetchImpl: typeof fetch) {
  const r = await fetchImpl(url, { headers, signal: AbortSignal.timeout(10_000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json() as Promise<unknown>
}

export async function homelabSummaries(
  db: Db,
  vault: Vault,
  fetchImpl: typeof fetch = fetch,
): Promise<HomelabSummary[]> {
  const s = loadHomelab(db)
  if (!s.integrations.length) {
    return s.demo
      ? (Object.keys(DEMO) as IntegrationType[]).map((type) => ({
          id: `demo-${type}`,
          type,
          name: type,
          demo: true,
          ok: true,
          items: DEMO[type],
        }))
      : []
  }
  return Promise.all(
    s.integrations.map(async (i): Promise<HomelabSummary> => {
      const base = { id: i.id, type: i.type, name: i.name, demo: false }
      const token = vault.get(i.keyName)
      const url = i.url.replace(/\/$/, '')
      try {
        if (!token) throw new Error(`token "${i.keyName}" missing in key vault`)
        if (i.type === 'portainer') {
          const list = (await fetchJson(
            `${url}/api/endpoints/${encodeURIComponent(i.extra || '1')}/docker/containers/json?all=1`,
            { 'X-API-Key': token },
            fetchImpl,
          )) as { Names: string[]; State: string; Image: string }[]
          return {
            ...base,
            ok: true,
            items: list.map((c) => ({
              name: c.Names[0]?.replace(/^\//, '') ?? '?',
              state: c.State,
              detail: c.Image,
            })),
          }
        }
        if (i.type === 'proxmox') {
          const j = (await fetchJson(
            `${url}/api2/json/cluster/resources?type=vm`,
            { Authorization: `PVEAPIToken=${token}` },
            fetchImpl,
          )) as {
            data: {
              node: string
              vmid: number
              name: string
              status: string
              type: string
              maxmem: number
              maxcpu: number
            }[]
          }
          return {
            ...base,
            ok: true,
            items: j.data.map((v) => ({
              name: `${v.node} / ${v.type === 'lxc' ? 'CT' : 'VM'} ${v.vmid} ${v.name}`,
              state: v.status,
              detail: `${v.maxcpu} vCPU · ${Math.round(v.maxmem / 1024 ** 3)} GB`,
            })),
          }
        }
        if (i.type === 'homeassistant') {
          const states = (await fetchJson(
            `${url}/api/states`,
            { Authorization: `Bearer ${token}` },
            fetchImpl,
          )) as {
            entity_id: string
            state: string
            attributes: { unit_of_measurement?: string; friendly_name?: string }
          }[]
          const wanted = (i.extra ?? '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
          const pick = wanted.length
            ? states.filter((x) => wanted.includes(x.entity_id))
            : states.filter((x) => x.entity_id.startsWith('sensor.')).slice(0, 12)
          return {
            ...base,
            ok: true,
            items: pick.map((x) => ({
              name: x.attributes.friendly_name ?? x.entity_id,
              state: `${x.state}${x.attributes.unit_of_measurement ? ` ${x.attributes.unit_of_measurement}` : ''}`,
            })),
          }
        }
        // Fritz!Box: TR-064 needs SOAP + digest auth; the read-only "online monitor" is not exposed as JSON.
        throw new Error('Fritz!Box support uses demo data until TR-064 is configured')
      } catch (e) {
        return {
          ...base,
          ok: false,
          error: (e as Error).message,
          items: i.type === 'fritzbox' ? DEMO.fritzbox : [],
        }
      }
    }),
  )
}
