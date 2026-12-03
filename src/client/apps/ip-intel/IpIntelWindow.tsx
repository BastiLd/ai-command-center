import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { ExtLink, JsonTree, ToolCard, ToolInput, ToolLayout } from '@/client/tools/components'
import { Badge, KV } from '@/client/ui'
import { isIP, isIPv4, pick } from '@/shared/detect'

interface InternetDb {
  ip: string
  ports: number[]
  cpes: string[]
  hostnames: string[]
  tags: string[]
  vulns: string[]
  notFound?: boolean
}
interface Rdap {
  name: string | null
  handle: string | null
  range: string | null
  country: string | null
  registrant: string | null
  registered: string | null
  changed: string | null
}

export default function IpIntelWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [target, setTarget] = useState(
    initialInput ? pick(initialInput, ['ipv4', 'ipv6', 'cidr', 'asn']) : undefined,
  )
  const ip = target && isIP(target) ? target : undefined
  const v4 = target && isIPv4(target) ? target : undefined

  return (
    <ToolLayout
      input={
        <ToolInput
          initial={target}
          accepts={['ipv4', 'ipv6', 'cidr', 'asn']}
          onSubmit={setTarget}
          placeholder={t('apps.ip-intel.placeholder')}
        />
      }
    >
      <ToolCard<InternetDb>
        provider="internetdb"
        op="ip"
        input={v4}
        title={t('apps.ip-intel.exposure')}
      >
        {(d) =>
          d.notFound ? (
            <p className="text-xs text-fg-3">{t('apps.ip-intel.noExposure')}</p>
          ) : (
            <KV
              rows={[
                [t('apps.ip-intel.ports'), d.ports.join(', ') || '–'],
                [t('apps.ip-intel.hostnames'), d.hostnames.join(', ') || '–'],
                [t('apps.ip-intel.tags'), d.tags.join(', ') || '–'],
                ['CPE', d.cpes.join(', ') || '–'],
                [
                  t('apps.ip-intel.vulns'),
                  d.vulns.length ? <span className="text-danger">{d.vulns.join(', ')}</span> : '–',
                ],
              ]}
            />
          )
        }
      </ToolCard>
      <ToolCard<{
        prefix: {
          resource?: string
          asns?: { asn: number; holder: string }[]
          announced?: boolean
          block?: { resource: string; desc: string }
        } | null
        network: { asns?: string[]; prefix?: string } | null
        as: { holder?: string; announced?: boolean } | null
      }>
        provider="ripestat"
        op="overview"
        input={target}
        title={t('apps.ip-intel.routing')}
      >
        {(d) => (
          <KV
            rows={[
              [t('apps.ip-intel.prefix'), d.network?.prefix ?? d.prefix?.resource ?? '–'],
              [
                'ASN',
                (d.prefix?.asns ?? []).map((a) => `AS${a.asn} ${a.holder}`).join(' · ') ||
                  (d.network?.asns ?? []).map((a) => `AS${a}`).join(', ') ||
                  d.as?.holder ||
                  '–',
              ],
              [t('apps.ip-intel.announced'), String(d.prefix?.announced ?? d.as?.announced ?? '–')],
              [
                t('apps.ip-intel.block'),
                d.prefix?.block ? `${d.prefix.block.resource} (${d.prefix.block.desc})` : '–',
              ],
            ]}
          />
        )}
      </ToolCard>
      <ToolCard<{
        located_resources?: {
          locations: {
            country: string
            city: string
            latitude: number
            longitude: number
            covered_percentage: number
          }[]
        }[]
      }>
        provider="ripestat"
        op="geoloc"
        input={ip}
        title={t('apps.ip-intel.geo')}
      >
        {(d) => {
          const locs = d.located_resources?.flatMap((r) => r.locations) ?? []
          return locs.length ? (
            <ul className="flex flex-col gap-1 text-[13px]">
              {locs.slice(0, 5).map((l, i) => (
                <li key={i} className="flex items-center gap-2" data-sensitive>
                  {[l.city, l.country].filter(Boolean).join(', ') || '–'}
                  <ExtLink
                    href={`https://www.openstreetmap.org/?mlat=${l.latitude}&mlon=${l.longitude}#map=10/${l.latitude}/${l.longitude}`}
                  >
                    OSM
                  </ExtLink>
                </li>
              ))}
              <li className="text-[11px] text-fg-3">{t('apps.ip-intel.geoNote')}</li>
            </ul>
          ) : (
            <p className="text-xs text-fg-3">{t('tools.notFound')}</p>
          )
        }}
      </ToolCard>
      <ToolCard<Rdap> provider="rdap" op="ip" input={ip} title="RDAP / Whois">
        {(d) => (
          <KV
            rows={[
              [t('apps.ip-intel.netname'), d.name ?? '–'],
              [t('apps.ip-intel.range'), d.range ?? '–'],
              [t('apps.ip-intel.country'), d.country ?? '–'],
              [t('apps.ip-intel.owner'), d.registrant ?? '–'],
              [t('apps.ip-intel.changed'), d.changed?.slice(0, 10) ?? '–'],
            ]}
          />
        )}
      </ToolCard>
      <ToolCard<{ names: string[] }>
        provider="dns"
        op="reverse"
        input={ip}
        title={t('apps.ip-intel.reverse')}
      >
        {(d) => (
          <p className="font-mono text-[13px]" data-sensitive>
            {d.names.join(', ') || '–'}
          </p>
        )}
      </ToolCard>
      <ToolCard<{
        noise?: boolean
        riot?: boolean
        classification?: string
        name?: string
        last_seen?: string
        message?: string
      }>
        provider="greynoise"
        op="ip"
        input={v4}
        title={t('apps.ip-intel.noise')}
      >
        {(d) => (
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <Badge tone={d.noise ? 'warning' : 'neutral'}>
              {d.noise ? t('apps.ip-intel.scanner') : t('apps.ip-intel.notScanner')}
            </Badge>
            {d.riot && <Badge tone="info">{t('apps.ip-intel.benignService')}</Badge>}
            {d.classification && (
              <Badge tone={d.classification === 'malicious' ? 'danger' : 'neutral'}>
                {d.classification}
              </Badge>
            )}
            {d.name && <span>{d.name}</span>}
            {d.last_seen && <span className="text-fg-3">{d.last_seen}</span>}
          </div>
        )}
      </ToolCard>
      <ToolCard<{
        abuseConfidenceScore: number
        totalReports: number
        isp?: string
        usageType?: string
        countryCode?: string
        lastReportedAt?: string
      }>
        provider="abuseipdb"
        op="check"
        input={ip}
        title="AbuseIPDB"
      >
        {(d) => (
          <KV
            rows={[
              [
                t('apps.ip-intel.abuseScore'),
                <Badge
                  key="s"
                  tone={
                    d.abuseConfidenceScore > 50
                      ? 'danger'
                      : d.abuseConfidenceScore > 0
                        ? 'warning'
                        : 'success'
                  }
                >
                  {d.abuseConfidenceScore} %
                </Badge>,
              ],
              [t('apps.ip-intel.reports'), String(d.totalReports)],
              ['ISP', d.isp ?? '–'],
              [t('apps.ip-intel.usage'), d.usageType ?? '–'],
              [t('apps.ip-intel.lastReport'), d.lastReportedAt?.slice(0, 10) ?? '–'],
            ]}
          />
        )}
      </ToolCard>
      <ToolCard<VtSummary> provider="virustotal" op="ip" input={ip} title="VirusTotal">
        {(d) => <VtView d={d} />}
      </ToolCard>
      <ToolCard<unknown> provider="shodan" op="host" input={ip} title="Shodan">
        {(d) => <JsonTree data={d} />}
      </ToolCard>
    </ToolLayout>
  )
}

export interface VtSummary {
  found: boolean
  stats?: { malicious: number; suspicious: number; harmless: number; undetected: number } | null
  reputation?: number | null
  meaningfulName?: string | null
  typeDescription?: string | null
  link?: string
  tags?: string[] | null
}

export function VtView({ d }: { d: VtSummary }) {
  const { t } = useTranslation()
  if (!d.found) return <p className="text-xs text-fg-3">{t('tools.notFound')}</p>
  const s = d.stats
  const bad = (s?.malicious ?? 0) + (s?.suspicious ?? 0)
  return (
    <div className="flex flex-col gap-2 text-[13px]">
      {s && (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={bad > 0 ? 'danger' : 'success'}>
            {t('apps.vt.detections', {
              bad,
              total: s.malicious + s.suspicious + s.harmless + s.undetected,
            })}
          </Badge>
          {d.reputation != null && <Badge>{t('apps.vt.reputation', { n: d.reputation })}</Badge>}
          {d.tags?.slice(0, 6).map((x) => (
            <Badge key={x}>{x}</Badge>
          ))}
        </div>
      )}
      {d.meaningfulName && (
        <p className="font-mono text-xs" data-sensitive>
          {d.meaningfulName}
        </p>
      )}
      {d.typeDescription && <p className="text-xs text-fg-3">{d.typeDescription}</p>}
      {d.link && <ExtLink href={d.link}>{t('apps.vt.open')}</ExtLink>}
    </div>
  )
}
