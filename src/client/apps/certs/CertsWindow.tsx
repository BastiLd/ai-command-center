import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { ToolCard, ToolInput, ToolLayout } from '@/client/tools/components'
import { Badge, Input } from '@/client/ui'
import { pick } from '@/shared/detect'

interface Ct {
  domain: string
  certificates: number
  issuers: string[]
  names: { name: string; firstSeen: string; lastSeen: string; count: number }[]
}

export default function CertsWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [domain, setDomain] = useState(initialInput ? pick(initialInput, ['domain']) : undefined)
  return (
    <ToolLayout
      input={
        <ToolInput
          initial={domain}
          accepts={['domain']}
          onSubmit={setDomain}
          placeholder={t('apps.certs.placeholder')}
        />
      }
    >
      <ToolCard<Ct>
        provider="crtsh"
        op="domain"
        input={domain}
        title={t('apps.certs.names')}
        className="[grid-column:1/-1]"
      >
        {(d) => <CtTable d={d} />}
      </ToolCard>
    </ToolLayout>
  )
}

function CtTable({ d }: { d: Ct }) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState('')
  const rows = useMemo(
    () => d.names.filter((n) => n.name.includes(filter.toLowerCase())),
    [d, filter],
  )
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-2">
        <Badge>{t('apps.certs.certCount', { count: d.certificates })}</Badge>
        <Badge>{t('apps.certs.nameCount', { count: d.names.length })}</Badge>
        <span className="text-fg-3">{d.issuers.slice(0, 5).join(' · ')}</span>
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t('apps.certs.filter')}
          className="ml-auto h-7 w-48"
        />
      </div>
      <table className="w-full text-left text-[13px]">
        <thead className="text-xs text-fg-3">
          <tr>
            <th className="py-1 pr-3 font-medium">{t('apps.certs.name')}</th>
            <th className="py-1 pr-3 font-medium">{t('apps.certs.first')}</th>
            <th className="py-1 pr-3 font-medium">{t('apps.certs.last')}</th>
            <th className="py-1 font-medium">#</th>
          </tr>
        </thead>
        <tbody className="font-mono" data-sensitive>
          {rows.slice(0, 1000).map((n) => (
            <tr key={n.name} className="border-t border-line-subtle">
              <td className="py-1 pr-3 break-all">{n.name}</td>
              <td className="py-1 pr-3 text-fg-2 tnum">{n.firstSeen.slice(0, 10)}</td>
              <td className="py-1 pr-3 text-fg-2 tnum">{n.lastSeen.slice(0, 10)}</td>
              <td className="py-1 text-fg-3 tnum">{n.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
