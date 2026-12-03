import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { ExtLink, ToolCard, ToolLayout } from '@/client/tools/components'
import { Badge, Button, Input, KV } from '@/client/ui'
import { detect } from '@/shared/detect'

interface Cve {
  id: string
  published: string
  status: string
  description: string
  score: number | null
  severity: string | null
  vector: string | null
  cwe: string[]
  references: string[]
  kev: string | null
}
interface Kev {
  cveID: string
  vendorProject: string
  product: string
  vulnerabilityName: string
  dateAdded: string
  shortDescription: string
  requiredAction: string
  dueDate: string
  knownRansomwareCampaignUse: string
}

const sevTone = (s: string | null) =>
  (s === 'CRITICAL' || s === 'HIGH' ? 'danger' : s === 'MEDIUM' ? 'warning' : 'neutral') as
    'danger' | 'warning' | 'neutral'

export default function CveWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [raw, setRaw] = useState(initialInput ?? '')
  const [query, setQuery] = useState(initialInput ?? '')
  const isCve = detect(query)[0]?.kind === 'cve'
  const id = isCve ? query.toUpperCase() : undefined
  const keyword = !isCve && query.trim().length >= 3 ? query.trim() : undefined

  return (
    <ToolLayout
      input={
        <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), setQuery(raw.trim()))}>
          <Input
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={t('apps.cve.placeholder')}
            aria-label={t('apps.cve.placeholder')}
            className="min-w-0 flex-1"
            autoFocus
          />
          <Button type="submit" variant="primary">
            {t('common.search')}
          </Button>
        </form>
      }
    >
      {id && (
        <ToolCard<Cve> provider="nvd" op="cve" input={id} title={id} className="[grid-column:1/-1]">
          {(c) => <CveView c={c} />}
        </ToolCard>
      )}
      {id && (
        <ToolCard<Kev | null> provider="kev" op="cve" input={id} title={t('apps.cve.kev')}>
          {(k) => (k ? <KevView k={k} /> : <Badge tone="success">{t('apps.cve.notInKev')}</Badge>)}
        </ToolCard>
      )}
      {keyword && (
        <ToolCard<{ total: number; items: Cve[] }>
          provider="nvd"
          op="search"
          input={keyword}
          title={t('apps.cve.results')}
          className="[grid-column:1/-1]"
        >
          {(d) => (
            <ul className="flex flex-col gap-2">
              <li className="text-xs text-fg-3">{t('apps.cve.total', { count: d.total })}</li>
              {d.items.map((c) => (
                <li key={c.id} className="border-t border-line-subtle pt-2">
                  <button
                    type="button"
                    className="font-mono text-[13px] text-accent-text hover:underline"
                    onClick={() => (setRaw(c.id), setQuery(c.id))}
                  >
                    {c.id}
                  </button>{' '}
                  {c.severity && (
                    <Badge tone={sevTone(c.severity)}>
                      {c.severity} {c.score}
                    </Badge>
                  )}
                  <p className="mt-0.5 line-clamp-2 text-xs text-fg-2">{c.description}</p>
                </li>
              ))}
            </ul>
          )}
        </ToolCard>
      )}
      <ToolCard<{ total: number; items: Kev[] }>
        provider="kev"
        op="recent"
        input="recent"
        params={{ days: 30 }}
        title={t('apps.cve.recentKev')}
        className="[grid-column:1/-1]"
      >
        {(d) => (
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {d.items.map((k) => (
              <li
                key={k.cveID}
                className="flex flex-wrap items-baseline gap-2 border-t border-line-subtle pt-1.5 first:border-0"
              >
                <span className="w-24 flex-none text-fg-3 tnum">{k.dateAdded}</span>
                <button
                  type="button"
                  className="font-mono text-accent-text hover:underline"
                  onClick={() => (setRaw(k.cveID), setQuery(k.cveID))}
                >
                  {k.cveID}
                </button>
                <span className="min-w-0 flex-1">
                  {k.vendorProject} {k.product}
                </span>
                {k.knownRansomwareCampaignUse === 'Known' && (
                  <Badge tone="danger">Ransomware</Badge>
                )}
              </li>
            ))}
            {d.items.length === 0 && <li className="text-xs text-fg-3">–</li>}
          </ul>
        )}
      </ToolCard>
    </ToolLayout>
  )
}

function CveView({ c }: { c: Cve }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-2 text-[13px]">
      <div className="flex flex-wrap gap-1.5">
        {c.severity && (
          <Badge tone={sevTone(c.severity)}>
            {c.severity} {c.score}
          </Badge>
        )}
        {c.kev && <Badge tone="danger">KEV {c.kev}</Badge>}
        <Badge>{c.status}</Badge>
        {c.cwe.map((w) => (
          <Badge key={w}>{w}</Badge>
        ))}
      </div>
      <p className="text-fg">{c.description}</p>
      <KV
        rows={[
          [t('apps.cve.published'), c.published.slice(0, 10)],
          ['CVSS', c.vector ?? '–'],
        ]}
      />
      <details>
        <summary className="cursor-pointer text-xs text-fg-3">
          {t('apps.cve.references', { count: c.references.length })}
        </summary>
        <ul className="mt-1 flex flex-col gap-0.5 text-xs">
          {c.references.map((r) => (
            <li key={r}>
              <ExtLink href={r}>{r}</ExtLink>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}

function KevView({ k }: { k: Kev }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-2 text-[13px]">
      <Badge tone="danger">{t('apps.cve.exploited')}</Badge>
      <KV
        rows={[
          [t('apps.cve.product'), `${k.vendorProject} ${k.product}`],
          [t('apps.cve.added'), k.dateAdded],
          [t('apps.cve.action'), k.requiredAction],
          ['Ransomware', k.knownRansomwareCampaignUse],
        ]}
      />
    </div>
  )
}
