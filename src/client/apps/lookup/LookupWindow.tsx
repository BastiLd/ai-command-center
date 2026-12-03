import { ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EDITION } from '@/client/lib/edition'
import { useWindows } from '@/client/os/windows'
import { APPS } from '@/client/registry'
import type { AppWindowProps } from '@/client/registry/types'
import { allLinkTools, fillTemplate, linksFor } from '@/client/tools/catalog'
import { ExtLink, ToolCard } from '@/client/tools/components'
import { Badge, Button, KV, Textarea } from '@/client/ui'
import { detect, defang, type Detection } from '@/shared/detect'

/** Paste anything → detect the type → quick facts, matching apps and deep links. */
export default function LookupWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [raw, setRaw] = useState(initialInput ?? '')
  const [submitted, setSubmitted] = useState(initialInput ?? '')

  // several indicators (one per line) are supported
  const items = useMemo(
    () =>
      submitted
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 20)
        .map((l) => ({ line: l, det: detect(l)[0]! })),
    [submitted],
  )

  return (
    <div className="flex h-full flex-col">
      <form
        className="flex flex-none gap-2 border-b border-line-subtle p-3"
        onSubmit={(e) => (e.preventDefault(), setSubmitted(raw))}
      >
        <Textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              setSubmitted(raw)
            }
          }}
          rows={raw.includes('\n') ? 4 : 1}
          placeholder={t('apps.lookup.placeholder')}
          aria-label={t('apps.lookup.placeholder')}
          className="min-w-0 flex-1 resize-y font-mono"
          autoFocus
          data-testid="lookup-input"
        />
        <Button type="submit" variant="primary" className="self-start">
          {t('apps.lookup.analyse')}
        </Button>
      </form>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {items.length === 0 && <p className="text-[13px] text-fg-3">{t('apps.lookup.hint')}</p>}
        <div className="flex flex-col gap-4">
          {items.map(({ line, det }) => (
            <Item key={line} det={det} />
          ))}
        </div>
      </div>
    </div>
  )
}

function Item({ det }: { det: Detection }) {
  const { t } = useTranslation()
  const apps = APPS.filter(
    (a) => a.editions.includes(EDITION) && a.id !== 'lookup' && a.accepts?.includes(det.kind),
  )
  const links = linksFor(allLinkTools(), det.kind).slice(0, 12)
  const host = det.host
  return (
    <section
      className="flex flex-col gap-2 rounded-tile border border-line-subtle bg-surface-1 p-3"
      data-testid="lookup-item"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="accent">{t(`kinds.${det.kind}`)}</Badge>
        <span className="min-w-0 font-mono text-[13px] break-all" data-sensitive>
          {det.kind === 'url' ? defang(det.value) : det.value}
        </span>
      </div>
      <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
        {det.kind === 'ipv4' && (
          <ToolCard<{ ports: number[]; vulns: string[]; hostnames: string[]; notFound?: boolean }>
            provider="internetdb"
            op="ip"
            input={det.value}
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
                    [t('apps.ip-intel.vulns'), d.vulns.length ? String(d.vulns.length) : '0'],
                  ]}
                />
              )
            }
          </ToolCard>
        )}
        {(det.kind === 'domain' || (det.kind === 'email' && host)) && (
          <ToolCard<{ findings: { level: string; code: string }[] }>
            provider="dns"
            op="mail"
            input={det.kind === 'domain' ? det.value : host}
            title={t('apps.dns.mail')}
          >
            {(d) => (
              <div className="flex flex-wrap gap-1">
                {d.findings.map((f) => (
                  <Badge
                    key={f.code}
                    tone={f.level === 'ok' ? 'success' : f.level === 'warn' ? 'warning' : 'danger'}
                  >
                    {t(`apps.dns.findings.${f.code}`)}
                  </Badge>
                ))}
              </div>
            )}
          </ToolCard>
        )}
        {det.kind === 'domain' && (
          <ToolCard<{ registrar: string | null; registered: string | null; expires: string | null }>
            provider="rdap"
            op="domain"
            input={det.value}
            title="RDAP"
          >
            {(d) => (
              <KV
                rows={[
                  [t('apps.dns.registrar'), d.registrar ?? '–'],
                  [t('apps.dns.registered'), d.registered?.slice(0, 10) ?? '–'],
                  [t('apps.dns.expires'), d.expires?.slice(0, 10) ?? '–'],
                ]}
              />
            )}
          </ToolCard>
        )}
        {det.kind === 'cve' && (
          <ToolCard<{ severity: string | null; score: number | null; description: string }>
            provider="nvd"
            op="cve"
            input={det.value}
            title="NVD"
          >
            {(d) => (
              <p className="line-clamp-4 text-[13px]">
                {d.severity ? `${d.severity} ${d.score} · ` : ''}
                {d.description}
              </p>
            )}
          </ToolCard>
        )}
      </div>
      {apps.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {apps.map((a) => {
            const Icon = a.icon
            return (
              <Button
                key={a.id}
                size="sm"
                onClick={() => useWindows.getState().open(a.id, { initialInput: det.value })}
                data-testid={`lookup-open-${a.id}`}
              >
                <Icon className="size-3.5" /> {t(a.titleKey)} <ArrowRight className="size-3" />
              </Button>
            )
          })}
        </div>
      )}
      {links.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {links.map((l) => (
            <ExtLink key={l.id} href={fillTemplate(l.template, det.kind, det.value)}>
              {l.name}
            </ExtLink>
          ))}
        </div>
      )}
    </section>
  )
}
