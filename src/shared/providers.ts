import type { InputKind } from './detect'

/**
 * Metadata of every API provider (shared by client and server). The server implements the
 * operations in src/server/tools/providers; `browser: true` operations also run directly from the
 * browser in the lite edition (checked: the service sends CORS headers and needs no key).
 */
export interface ProviderOpMeta {
  kinds: InputKind[]
  /** changes state at the provider (e.g. submits a scan) → always needs confirmation */
  write?: boolean
  /** runs from the browser in the lite edition */
  browser?: boolean
}

export interface ProviderMeta {
  id: string
  name: string
  homepage: string
  /** name of the key in the key vault */
  keyName?: string
  keyRequired?: boolean
  /** where to get a key */
  keyUrl?: string
  /** short terms-of-use note shown in the UI (i18n key) */
  termsKey?: string
  /** provider limits we enforce */
  rate: { perMinute?: number; perDay?: number }
  ops: Record<string, ProviderOpMeta>
}

export const PROVIDERS = {
  internetdb: {
    id: 'internetdb',
    name: 'Shodan InternetDB',
    homepage: 'https://internetdb.shodan.io/',
    termsKey: 'terms.nonCommercial',
    rate: { perMinute: 60 },
    ops: { ip: { kinds: ['ipv4'], browser: true } },
  },
  shodan: {
    id: 'shodan',
    name: 'Shodan',
    homepage: 'https://www.shodan.io/',
    keyName: 'shodan',
    keyRequired: true,
    keyUrl: 'https://account.shodan.io/',
    rate: { perMinute: 60 },
    ops: { host: { kinds: ['ipv4', 'ipv6'] } },
  },
  ripestat: {
    id: 'ripestat',
    name: 'RIPEstat',
    homepage: 'https://stat.ripe.net/',
    rate: { perMinute: 120 },
    ops: {
      overview: { kinds: ['ipv4', 'ipv6', 'cidr', 'asn'], browser: true },
      geoloc: { kinds: ['ipv4', 'ipv6', 'cidr'], browser: true },
    },
  },
  dns: {
    id: 'dns',
    name: 'DNS over HTTPS (Google)',
    homepage: 'https://developers.google.com/speed/public-dns/docs/doh/json',
    rate: { perMinute: 240 },
    ops: {
      records: { kinds: ['domain'], browser: true },
      mail: { kinds: ['domain'], browser: true },
      reverse: { kinds: ['ipv4', 'ipv6'], browser: true },
    },
  },
  rdap: {
    id: 'rdap',
    name: 'RDAP (rdap.org)',
    homepage: 'https://rdap.org/',
    rate: { perMinute: 30 },
    ops: {
      domain: { kinds: ['domain'], browser: true },
      ip: { kinds: ['ipv4', 'ipv6'], browser: true },
    },
  },
  crtsh: {
    id: 'crtsh',
    name: 'crt.sh',
    homepage: 'https://crt.sh/',
    rate: { perMinute: 10 },
    ops: { domain: { kinds: ['domain'] } },
  },
  wayback: {
    id: 'wayback',
    name: 'Wayback Machine',
    homepage: 'https://web.archive.org/',
    rate: { perMinute: 15 },
    ops: {
      closest: { kinds: ['url', 'domain'], browser: true },
      snapshots: { kinds: ['url', 'domain'] },
    },
  },
  pwnedpasswords: {
    id: 'pwnedpasswords',
    name: 'Pwned Passwords',
    homepage: 'https://haveibeenpwned.com/Passwords',
    termsKey: 'terms.kAnonymity',
    rate: { perMinute: 60 },
    ops: { range: { kinds: ['text'], browser: true } },
  },
  hibp: {
    id: 'hibp',
    name: 'Have I Been Pwned',
    homepage: 'https://haveibeenpwned.com/',
    keyName: 'hibp',
    keyRequired: true,
    keyUrl: 'https://haveibeenpwned.com/API/Key',
    termsKey: 'terms.ownAccounts',
    rate: { perMinute: 10 },
    ops: { breaches: { kinds: ['email'] } },
  },
  virustotal: {
    id: 'virustotal',
    name: 'VirusTotal',
    homepage: 'https://www.virustotal.com/',
    keyName: 'virustotal',
    keyRequired: true,
    keyUrl: 'https://www.virustotal.com/gui/my-apikey',
    termsKey: 'terms.virustotal',
    rate: { perMinute: 4, perDay: 500 },
    ops: {
      file: { kinds: ['md5', 'sha1', 'sha256'] },
      url: { kinds: ['url'] },
      domain: { kinds: ['domain'] },
      ip: { kinds: ['ipv4', 'ipv6'] },
    },
  },
  urlscan: {
    id: 'urlscan',
    name: 'urlscan.io',
    homepage: 'https://urlscan.io/',
    keyName: 'urlscan',
    keyRequired: false,
    keyUrl: 'https://urlscan.io/user/profile/',
    termsKey: 'terms.urlscan',
    rate: { perMinute: 20, perDay: 1000 },
    ops: {
      search: { kinds: ['domain', 'url', 'ipv4'] },
      scan: { kinds: ['url'], write: true },
      result: { kinds: ['text'] },
    },
  },
  abusech: {
    id: 'abusech',
    name: 'abuse.ch (URLhaus · ThreatFox · MalwareBazaar)',
    homepage: 'https://abuse.ch/',
    keyName: 'abusech',
    keyRequired: true,
    keyUrl: 'https://auth.abuse.ch/',
    rate: { perMinute: 30 },
    ops: {
      urlhaus: { kinds: ['url', 'domain', 'ipv4'] },
      threatfox: { kinds: ['domain', 'ipv4', 'url', 'md5', 'sha256'] },
      bazaar: { kinds: ['md5', 'sha1', 'sha256'] },
    },
  },
  abuseipdb: {
    id: 'abuseipdb',
    name: 'AbuseIPDB',
    homepage: 'https://www.abuseipdb.com/',
    keyName: 'abuseipdb',
    keyRequired: true,
    keyUrl: 'https://www.abuseipdb.com/account/api',
    rate: { perMinute: 30, perDay: 1000 },
    ops: { check: { kinds: ['ipv4', 'ipv6'] } },
  },
  greynoise: {
    id: 'greynoise',
    name: 'GreyNoise Community',
    homepage: 'https://viz.greynoise.io/',
    keyName: 'greynoise',
    keyRequired: false,
    keyUrl: 'https://viz.greynoise.io/account/api-key',
    rate: { perMinute: 10, perDay: 50 },
    ops: { ip: { kinds: ['ipv4'] } },
  },
  nvd: {
    id: 'nvd',
    name: 'NVD (NIST)',
    homepage: 'https://nvd.nist.gov/',
    keyName: 'nvd',
    keyRequired: false,
    keyUrl: 'https://nvd.nist.gov/developers/request-an-api-key',
    rate: { perMinute: 5 },
    ops: {
      cve: { kinds: ['cve'], browser: true },
      search: { kinds: ['text'], browser: true },
    },
  },
  kev: {
    id: 'kev',
    name: 'CISA KEV',
    homepage: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
    rate: { perMinute: 10 },
    ops: { recent: { kinds: ['text'] }, cve: { kinds: ['cve'] } },
  },
  adsblol: {
    id: 'adsblol',
    name: 'ADSB.lol',
    homepage: 'https://adsb.lol/',
    keyName: 'adsblol',
    keyRequired: false,
    keyUrl: 'https://api.adsb.lol/',
    termsKey: 'terms.odbl',
    rate: { perMinute: 20, perDay: 480 },
    ops: { area: { kinds: ['coordinates'] } },
  },
  embed: {
    id: 'embed',
    name: 'Embed check',
    homepage: 'https://developer.mozilla.org/docs/Web/HTTP/Headers/X-Frame-Options',
    rate: { perMinute: 30 },
    ops: { check: { kinds: ['url'] } },
  },
} as const satisfies Record<string, ProviderMeta>

export type ProviderId = keyof typeof PROVIDERS
export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[]

export function getProvider(id: string): ProviderMeta | undefined {
  return (PROVIDERS as Record<string, ProviderMeta>)[id]
}

/** Result envelope of POST /api/tools/:provider/:op */
export interface ToolResult<T = unknown> {
  provider: string
  op: string
  input: string
  data: T
  cached: boolean
  fetchedAt: string
}

export interface ProviderStatus {
  id: string
  hasKey: boolean
  usedToday: number
  perDay?: number
}
