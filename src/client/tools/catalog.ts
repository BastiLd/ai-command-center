import { create } from 'zustand'
import { load, save } from '@/client/os/persist'
import type { InputKind } from '@/shared/detect'

/**
 * Deep-link catalog: services without a usable API open in a new tab with the input filled in.
 * Placeholders: {value} {domain} {ip} {url} {email} {hash} {username} {lat} {lon} {asn}
 */
export interface LinkTool {
  id: string
  name: string
  category: string
  template: string
  accepts: InputKind[]
  /** i18n key with a short note (terms, privacy) */
  noteKey?: string
  custom?: boolean
}

export const BUILTIN_LINKS: LinkTool[] = [
  // network & exposure
  {
    id: 'shodan',
    name: 'Shodan',
    category: 'network',
    template: 'https://www.shodan.io/host/{ip}',
    accepts: ['ipv4', 'ipv6'],
  },
  {
    id: 'censys',
    name: 'Censys',
    category: 'network',
    template: 'https://platform.censys.io/hosts/{ip}',
    accepts: ['ipv4', 'ipv6'],
  },
  {
    id: 'bgphe',
    name: 'bgp.he.net',
    category: 'network',
    template: 'https://bgp.he.net/ip/{ip}',
    accepts: ['ipv4', 'ipv6'],
  },
  {
    id: 'bgphe-asn',
    name: 'bgp.he.net (ASN)',
    category: 'network',
    template: 'https://bgp.he.net/{asn}',
    accepts: ['asn'],
  },
  {
    id: 'ripestat',
    name: 'RIPEstat',
    category: 'network',
    template: 'https://stat.ripe.net/{value}',
    accepts: ['ipv4', 'ipv6', 'asn', 'cidr', 'domain'],
  },
  {
    id: 'mxtoolbox',
    name: 'MXToolbox',
    category: 'network',
    template: 'https://mxtoolbox.com/SuperTool.aspx?action=mx%3a{domain}&run=toolpage',
    accepts: ['domain'],
  },
  {
    id: 'dnsdumpster',
    name: 'DNSDumpster',
    category: 'network',
    template: 'https://dnsdumpster.com/',
    accepts: ['domain'],
  },
  {
    id: 'securitytrails',
    name: 'SecurityTrails',
    category: 'network',
    template: 'https://securitytrails.com/domain/{domain}/dns',
    accepts: ['domain'],
  },
  {
    id: 'viewdns',
    name: 'ViewDNS (Reverse IP)',
    category: 'network',
    template: 'https://viewdns.info/reverseip/?host={value}&t=1',
    accepts: ['ipv4', 'domain'],
  },
  {
    id: 'crtsh',
    name: 'crt.sh',
    category: 'network',
    template: 'https://crt.sh/?q=%25.{domain}',
    accepts: ['domain'],
  },
  {
    id: 'ssllabs',
    name: 'SSL Labs',
    category: 'network',
    template: 'https://www.ssllabs.com/ssltest/analyze.html?d={domain}&hideResults=on',
    accepts: ['domain'],
    noteKey: 'links.notes.ownOnly',
  },
  {
    id: 'secheaders',
    name: 'securityheaders.com',
    category: 'network',
    template: 'https://securityheaders.com/?q={url}&hide=on&followRedirects=on',
    accepts: ['url', 'domain'],
  },
  {
    id: 'observatory',
    name: 'Mozilla Observatory',
    category: 'network',
    template: 'https://developer.mozilla.org/en-US/observatory/analyze?host={domain}',
    accepts: ['domain'],
  },
  {
    id: 'internetnl',
    name: 'Internet.nl',
    category: 'network',
    template: 'https://internet.nl/site/{domain}/',
    accepts: ['domain'],
  },
  // threat intel
  {
    id: 'vt',
    name: 'VirusTotal',
    category: 'threat-intel',
    template: 'https://www.virustotal.com/gui/search/{value}',
    accepts: ['ipv4', 'ipv6', 'domain', 'url', 'md5', 'sha1', 'sha256'],
  },
  {
    id: 'urlscan',
    name: 'urlscan.io',
    category: 'threat-intel',
    template: 'https://urlscan.io/search/#{value}',
    accepts: ['domain', 'ipv4', 'url'],
  },
  {
    id: 'otx',
    name: 'AlienVault OTX',
    category: 'threat-intel',
    template: 'https://otx.alienvault.com/browse/global/pulses?q={value}',
    accepts: ['ipv4', 'domain', 'md5', 'sha1', 'sha256', 'url'],
  },
  {
    id: 'abuseipdb',
    name: 'AbuseIPDB',
    category: 'threat-intel',
    template: 'https://www.abuseipdb.com/check/{ip}',
    accepts: ['ipv4', 'ipv6'],
  },
  {
    id: 'greynoise',
    name: 'GreyNoise',
    category: 'threat-intel',
    template: 'https://viz.greynoise.io/ip/{ip}',
    accepts: ['ipv4'],
  },
  {
    id: 'bazaar',
    name: 'MalwareBazaar',
    category: 'threat-intel',
    template: 'https://bazaar.abuse.ch/sample/{hash}/',
    accepts: ['sha256'],
  },
  {
    id: 'hybrid',
    name: 'Hybrid Analysis',
    category: 'threat-intel',
    template: 'https://www.hybrid-analysis.com/search?query={hash}',
    accepts: ['md5', 'sha1', 'sha256'],
  },
  {
    id: 'cyberchef',
    name: 'CyberChef',
    category: 'utilities',
    template: 'https://gchq.github.io/CyberChef/#input={b64}',
    accepts: ['text', 'url', 'domain'],
    noteKey: 'links.notes.cyberchef',
  },
  {
    id: 'nvd',
    name: 'NVD',
    category: 'threat-intel',
    template: 'https://nvd.nist.gov/vuln/detail/{value}',
    accepts: ['cve'],
  },
  {
    id: 'osv',
    name: 'OSV.dev',
    category: 'threat-intel',
    template: 'https://osv.dev/vulnerability/{value}',
    accepts: ['cve'],
  },
  // identity (own accounts only)
  {
    id: 'hibp',
    name: 'Have I Been Pwned',
    category: 'identity',
    template: 'https://haveibeenpwned.com/',
    accepts: ['email'],
    noteKey: 'links.notes.ownOnly',
  },
  {
    id: 'whatsmyname',
    name: 'WhatsMyName',
    category: 'identity',
    template: 'https://whatsmyname.app/?q={username}',
    accepts: ['username'],
    noteKey: 'links.notes.people',
  },
  {
    id: 'epieos',
    name: 'Epieos',
    category: 'identity',
    template: 'https://epieos.com/?q={email}',
    accepts: ['email'],
    noteKey: 'links.notes.ownOnly',
  },
  {
    id: 'hunter',
    name: 'Hunter.io',
    category: 'identity',
    template: 'https://hunter.io/search/{domain}',
    accepts: ['domain'],
    noteKey: 'links.notes.people',
  },
  // geo & images
  {
    id: 'osm',
    name: 'OpenStreetMap',
    category: 'geo',
    template: 'https://www.openstreetmap.org/?mlat={lat}&mlon={lon}#map=16/{lat}/{lon}',
    accepts: ['coordinates'],
  },
  {
    id: 'gmaps',
    name: 'Google Maps',
    category: 'geo',
    template: 'https://www.google.com/maps?q={lat},{lon}',
    accepts: ['coordinates'],
  },
  {
    id: 'suncalc',
    name: 'SunCalc',
    category: 'geo',
    template: 'https://www.suncalc.org/#/{lat},{lon},15/null/null/null/null',
    accepts: ['coordinates'],
  },
  {
    id: 'lens',
    name: 'Google Lens',
    category: 'geo',
    template: 'https://lens.google.com/',
    accepts: ['image'],
    noteKey: 'links.notes.images',
  },
  {
    id: 'bing',
    name: 'Bing Visual Search',
    category: 'geo',
    template: 'https://www.bing.com/visualsearch',
    accepts: ['image'],
    noteKey: 'links.notes.images',
  },
  {
    id: 'tineye',
    name: 'TinEye',
    category: 'geo',
    template: 'https://tineye.com/',
    accepts: ['image'],
    noteKey: 'links.notes.images',
  },
  {
    id: 'yandex',
    name: 'Yandex Images',
    category: 'geo',
    template: 'https://yandex.com/images/',
    accepts: ['image'],
    noteKey: 'links.notes.yandex',
  },
  {
    id: 'wayback',
    name: 'Wayback Machine',
    category: 'geo',
    template: 'https://web.archive.org/web/*/{value}',
    accepts: ['url', 'domain'],
  },
  {
    id: 'archiveph',
    name: 'archive.today',
    category: 'geo',
    template: 'https://archive.ph/{value}',
    accepts: ['url', 'domain'],
  },
  // hobby
  {
    id: 'adsbx',
    name: 'ADS-B Exchange',
    category: 'hobby',
    template: 'https://globe.adsbexchange.com/?lat={lat}&lon={lon}&zoom=10',
    accepts: ['coordinates'],
  },
  {
    id: 'adsblol',
    name: 'ADSB.lol',
    category: 'hobby',
    template: 'https://adsb.lol/?lat={lat}&lon={lon}&zoom=10',
    accepts: ['coordinates'],
  },
  {
    id: 'broadcastify',
    name: 'Broadcastify',
    category: 'hobby',
    template: 'https://www.broadcastify.com/listen/',
    accepts: ['text'],
    noteKey: 'links.notes.radio',
  },
  {
    id: 'wigle',
    name: 'WiGLE',
    category: 'hobby',
    template: 'https://wigle.net/map?maplat={lat}&maplon={lon}&mapzoom=15',
    accepts: ['coordinates'],
    noteKey: 'links.notes.wigle',
  },
  {
    id: 'canary',
    name: 'Canarytokens',
    category: 'utilities',
    template: 'https://canarytokens.org/nest/',
    accepts: ['text'],
    noteKey: 'links.notes.canary',
  },
  // admin / status
  {
    id: 'downdetector',
    name: 'Downdetector',
    category: 'homelab',
    template: 'https://downdetector.com/search/?q={value}',
    accepts: ['text', 'domain'],
  },
  {
    id: 'gstatus',
    name: 'Google Admin Toolbox',
    category: 'homelab',
    template: 'https://toolbox.googleapps.com/apps/checkmx/check?domain={domain}',
    accepts: ['domain'],
  },
  {
    id: 'findmy',
    name: 'Apple „Wo ist?“',
    category: 'devices',
    template: 'https://www.icloud.com/find',
    accepts: ['text'],
    noteKey: 'links.notes.ownDevices',
  },
  {
    id: 'findmydevice',
    name: 'Google „Mein Gerät finden“',
    category: 'devices',
    template: 'https://www.google.com/android/find',
    accepts: ['text'],
    noteKey: 'links.notes.ownDevices',
  },
]

export function fillTemplate(template: string, kind: InputKind, value: string): string {
  const enc = encodeURIComponent
  let host: string
  try {
    host =
      kind === 'url'
        ? new URL(value).hostname
        : kind === 'email'
          ? (value.split('@')[1] ?? '')
          : value
  } catch {
    host = value
  }
  const [lat = '', lon = ''] = kind === 'coordinates' ? value.split(',') : []
  const map: Record<string, string> = {
    value: enc(value),
    domain: enc(host),
    ip: enc(value),
    url: enc(value),
    email: enc(value),
    hash: enc(value),
    username: enc(value),
    asn: enc(value.toUpperCase()),
    lat: enc(lat.trim()),
    lon: enc(lon.trim()),
    b64: enc(btoa(unescape(encodeURIComponent(value)))),
  }
  return template.replace(/\{(\w+)\}/g, (m, k: string) => map[k] ?? m)
}

export function linksFor(tools: LinkTool[], kind: InputKind): LinkTool[] {
  return tools.filter((t) => t.accepts.includes(kind))
}

const KEY = 'acc.customTools.v1'

export function validateLinkTool(x: unknown): LinkTool | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Partial<LinkTool>
  if (
    typeof o.name !== 'string' ||
    typeof o.template !== 'string' ||
    !/^https?:\/\//i.test(o.template)
  )
    return null
  return {
    id:
      typeof o.id === 'string' && o.id
        ? o.id
        : `custom-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: o.name.slice(0, 60),
    category: typeof o.category === 'string' ? o.category.slice(0, 30) : 'custom',
    template: o.template.slice(0, 1000),
    accepts:
      Array.isArray(o.accepts) && o.accepts.length
        ? (o.accepts.filter((k) => typeof k === 'string') as InputKind[])
        : ['text'],
    custom: true,
  }
}

interface CustomToolsState {
  tools: LinkTool[]
  load(): Promise<void>
  upsert(t: LinkTool): void
  remove(id: string): void
  importJson(text: string): number
}

export const useCustomTools = create<CustomToolsState>()((set, get) => ({
  tools: [],
  async load() {
    const stored = await load<unknown[]>(KEY)
    set({
      tools: Array.isArray(stored)
        ? stored.map(validateLinkTool).filter((t): t is LinkTool => !!t)
        : [],
    })
  },
  upsert(tool) {
    const tools = [...get().tools.filter((t) => t.id !== tool.id), { ...tool, custom: true }]
    set({ tools })
    void save(KEY, tools)
  },
  remove(id) {
    const tools = get().tools.filter((t) => t.id !== id)
    set({ tools })
    void save(KEY, tools)
  },
  importJson(text) {
    const parsed: unknown = JSON.parse(text)
    const list = (Array.isArray(parsed) ? parsed : [parsed])
      .map(validateLinkTool)
      .filter((t): t is LinkTool => !!t)
    const tools = [...get().tools.filter((t) => !list.some((n) => n.id === t.id)), ...list]
    set({ tools })
    void save(KEY, tools)
    return list.length
  },
}))

export const allLinkTools = () => [...BUILTIN_LINKS, ...useCustomTools.getState().tools]
