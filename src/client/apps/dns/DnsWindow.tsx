import { CheckCircle2, TriangleAlert, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { ToolCard, ToolInput, ToolLayout } from '@/client/tools/components'
import { Badge, KV } from '@/client/ui'
import type { DnsAnswer, MailCheck } from '@/shared/adapters'
import { pick } from '@/shared/detect'

interface Records {
  domain: string
  dnssec: boolean
  records: DnsAnswer[]
}
interface Rdap {
  name: string | null
  status: string[]
  registered: string | null
  changed: string | null
  expires: string | null
  registrar: string | null
  nameservers: string[]
  dnssec: boolean | null
}

const ICON = { ok: CheckCircle2, warn: TriangleAlert, bad: XCircle }
const COLOR = { ok: 'text-success', warn: 'text-warning', bad: 'text-danger' }

export default function DnsWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [domain, setDomain] = useState(initialInput ? pick(initialInput, ['domain']) : undefined)

  return (
    <ToolLayout
      input={
        <ToolInput
          initial={domain}
          accepts={['domain']}
          onSubmit={setDomain}
          placeholder={t('apps.dns.placeholder')}
        />
      }
    >
      <ToolCard<Records>
        provider="dns"
        op="records"
        input={domain}
        title={t('apps.dns.records')}
        className="[grid-column:1/-1]"
      >
        {(d) => (
          <div className="flex flex-col gap-2">
            <div>
              <Badge tone={d.dnssec ? 'success' : 'neutral'}>
                DNSSEC {d.dnssec ? t('common.yes') : t('common.no')}
              </Badge>
            </div>
            <table className="w-full text-left text-[13px]">
              <thead className="text-xs text-fg-3">
                <tr>
                  <th className="py-1 pr-3 font-medium">{t('apps.dns.type')}</th>
                  <th className="py-1 pr-3 font-medium">{t('apps.dns.value')}</th>
                  <th className="py-1 font-medium">TTL</th>
                </tr>
              </thead>
              <tbody className="font-mono" data-sensitive>
                {d.records.map((r, i) => (
                  <tr key={i} className="border-t border-line-subtle align-top">
                    <td className="py-1 pr-3 text-accent-text">{r.type}</td>
                    <td className="py-1 pr-3 break-all">{r.data}</td>
                    <td className="py-1 text-fg-3 tnum">{r.ttl}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolCard>
      <ToolCard<MailCheck> provider="dns" op="mail" input={domain} title={t('apps.dns.mail')}>
        {(d) => (
          <div className="flex flex-col gap-2 text-[13px]">
            <ul className="flex flex-col gap-1">
              {d.findings.map((f) => {
                const Icon = ICON[f.level]
                return (
                  <li key={f.code} className="flex items-start gap-2">
                    <Icon className={`mt-0.5 size-3.5 flex-none ${COLOR[f.level]}`} aria-hidden />
                    {t(`apps.dns.findings.${f.code}`)}
                  </li>
                )
              })}
            </ul>
            <KV
              rows={[
                ['MX', d.mx.map((m) => m.data).join(' · ') || '–'],
                ['SPF', d.spf ?? '–'],
                ['DMARC', d.dmarc ?? '–'],
                ['MTA-STS', d.mtaSts ?? '–'],
                ['TLS-RPT', d.tlsRpt ?? '–'],
              ]}
            />
          </div>
        )}
      </ToolCard>
      <ToolCard<Rdap> provider="rdap" op="domain" input={domain} title="RDAP / Whois">
        {(d) => (
          <KV
            rows={[
              [t('apps.dns.registrar'), d.registrar ?? '–'],
              [t('apps.dns.registered'), d.registered?.slice(0, 10) ?? '–'],
              [t('apps.dns.expires'), d.expires?.slice(0, 10) ?? '–'],
              [t('apps.dns.changed'), d.changed?.slice(0, 10) ?? '–'],
              ['Nameserver', d.nameservers.join(', ') || '–'],
              ['Status', d.status.join(', ') || '–'],
              ['DNSSEC', d.dnssec == null ? '–' : d.dnssec ? t('common.yes') : t('common.no')],
            ]}
          />
        )}
      </ToolCard>
    </ToolLayout>
  )
}
