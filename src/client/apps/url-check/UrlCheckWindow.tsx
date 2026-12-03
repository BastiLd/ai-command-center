import { Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { confirmAction } from '@/client/os/confirm'
import type { AppWindowProps } from '@/client/registry/types'
import { ExtLink, JsonTree, ToolCard, ToolInput, ToolLayout } from '@/client/tools/components'
import { runTool, ToolCallError } from '@/client/tools/run'
import { Badge, Button, ErrorBox, KV, Segmented } from '@/client/ui'
import { defang, pick } from '@/shared/detect'
import { VtView, type VtSummary } from '../ip-intel/IpIntelWindow'

interface SearchResult {
  total: number
  results: {
    id: string
    url: string
    time: string
    visibility: string
    domain: string
    ip?: string
    country?: string
    status?: string
    title?: string
    malicious: boolean | null
    link: string
  }[]
}

export default function UrlCheckWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [url, setUrl] = useState(initialInput ? pick(initialInput, ['url']) : undefined)
  const host = url ? new URL(url).hostname : undefined

  return (
    <ToolLayout
      input={
        <ToolInput
          initial={url}
          accepts={['url']}
          onSubmit={setUrl}
          placeholder={t('apps.url-check.placeholder')}
        />
      }
    >
      {url && (
        <section className="rounded-tile border border-warning/30 bg-warning-subtle p-3 text-xs text-fg-2 [grid-column:1/-1]">
          {t('apps.url-check.safety')}{' '}
          <span className="font-mono" data-sensitive>
            {defang(url)}
          </span>
        </section>
      )}
      <ToolCard<SearchResult>
        provider="urlscan"
        op="search"
        input={host}
        title={t('apps.url-check.history')}
        className="[grid-column:1/-1]"
      >
        {(d) =>
          d.results.length ? (
            <ul className="flex flex-col gap-1 text-[13px]">
              {d.results.slice(0, 20).map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center gap-2 border-t border-line-subtle py-1 first:border-0"
                >
                  <span className="text-fg-3 tnum">{r.time.slice(0, 10)}</span>
                  {r.malicious && <Badge tone="danger">{t('apps.url-check.malicious')}</Badge>}
                  <span className="min-w-0 flex-1 truncate font-mono text-xs" data-sensitive>
                    {r.url}
                  </span>
                  <span className="text-xs text-fg-3">
                    {[r.ip, r.country].filter(Boolean).join(' · ')}
                  </span>
                  <ExtLink href={r.link}>{t('common.open')}</ExtLink>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-fg-3">{t('apps.url-check.noHistory')}</p>
          )
        }
      </ToolCard>
      {url && <ScanCard url={url} />}
      <ToolCard<{
        query_status: string
        threat?: string
        url_status?: string
        tags?: string[]
        urls?: unknown[]
      }>
        provider="abusech"
        op="urlhaus"
        input={url}
        title="URLhaus"
      >
        {(d) => (
          <div className="flex flex-wrap gap-1.5 text-[13px]">
            <Badge tone={d.query_status === 'ok' ? 'danger' : 'success'}>
              {d.query_status === 'ok' ? t('apps.url-check.listed') : t('apps.url-check.notListed')}
            </Badge>
            {d.threat && <Badge tone="danger">{d.threat}</Badge>}
            {d.url_status && <Badge>{d.url_status}</Badge>}
            {d.tags?.map((x) => (
              <Badge key={x}>{x}</Badge>
            ))}
          </div>
        )}
      </ToolCard>
      <ToolCard<VtSummary> provider="virustotal" op="url" input={url} title="VirusTotal">
        {(d) => <VtView d={d} />}
      </ToolCard>
      <ToolCard<{ query_status: string; data?: unknown }>
        provider="abusech"
        op="threatfox"
        input={host}
        title="ThreatFox"
      >
        {(d) =>
          d.query_status === 'ok' ? (
            <JsonTree data={d.data} />
          ) : (
            <Badge tone="success">{t('apps.url-check.notListed')}</Badge>
          )
        }
      </ToolCard>
      <ToolCard<{
        status: number
        xFrameOptions: string | null
        frameAncestors: string | null
        embeddable: boolean
      }>
        provider="embed"
        op="check"
        input={url}
        title={t('apps.url-check.embed')}
        auto={false}
      >
        {(d) => (
          <KV
            rows={[
              ['HTTP', String(d.status)],
              ['X-Frame-Options', d.xFrameOptions ?? '–'],
              ['frame-ancestors', d.frameAncestors ?? '–'],
              [t('apps.url-check.embeddable'), d.embeddable ? t('common.yes') : t('common.no')],
            ]}
          />
        )}
      </ToolCard>
    </ToolLayout>
  )
}

function ScanCard({ url }: { url: string }) {
  const { t } = useTranslation()
  const [visibility, setVisibility] = useState<'private' | 'unlisted' | 'public'>('private')
  const [scan, setScan] = useState<{ uuid: string; result?: string } | null>(null)
  const [result, setResult] = useState<{
    pending: boolean
    verdicts?: { overall?: { malicious?: boolean; score?: number } }
    page?: { ip?: string; country?: string; server?: string; title?: string }
    screenshot?: string
    report?: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!scan || (result && !result.pending)) return
    const timer = setTimeout(async () => {
      try {
        const r = await runTool<NonNullable<typeof result>>('urlscan', 'result', scan.uuid)
        setResult(r.data)
      } catch (e) {
        setError((e as Error).message)
      }
    }, 10_000)
    return () => clearTimeout(timer)
  }, [scan, result])

  const submit = async () => {
    const ok = await confirmAction({
      title: t('apps.url-check.confirmTitle'),
      body: t(`apps.url-check.confirmBody.${visibility}`),
      details: url,
      confirmLabel: t('apps.url-check.submit'),
      danger: visibility === 'public',
    })
    if (!ok) return
    setError(null)
    setResult(null)
    try {
      const r = await runTool<{ uuid: string; result: string }>('urlscan', 'scan', url, {
        visibility,
      })
      setScan(r.data)
    } catch (e) {
      setError(
        e instanceof ToolCallError && e.code === 'missing_key'
          ? t('tools.missingKey', { name: 'urlscan.io' })
          : (e as Error).message,
      )
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-tile border border-line-subtle bg-surface-2 p-3">
      <h3 className="text-[13px] font-medium">{t('apps.url-check.sandbox')}</h3>
      <Segmented
        label={t('apps.url-check.visibility')}
        value={visibility}
        onChange={setVisibility}
        options={(['private', 'unlisted', 'public'] as const).map((v) => ({
          value: v,
          label: t(`apps.url-check.vis.${v}`),
        }))}
      />
      <Button onClick={() => void submit()} variant="primary" className="self-start">
        <Send className="size-4" /> {t('apps.url-check.submit')}
      </Button>
      {error && <ErrorBox>{error}</ErrorBox>}
      {scan && (!result || result.pending) && (
        <p className="text-xs text-fg-3">{t('apps.url-check.waiting')}</p>
      )}
      {result && !result.pending && (
        <div className="flex flex-col gap-2 text-[13px]">
          <Badge tone={result.verdicts?.overall?.malicious ? 'danger' : 'success'}>
            {result.verdicts?.overall?.malicious
              ? t('apps.url-check.malicious')
              : t('apps.url-check.noVerdict')}
          </Badge>
          <KV
            rows={[
              ['IP', result.page?.ip ?? '–'],
              [t('apps.ip-intel.country'), result.page?.country ?? '–'],
              ['Server', result.page?.server ?? '–'],
              [t('apps.url-check.pageTitle'), result.page?.title ?? '–'],
            ]}
          />
          {result.report && <ExtLink href={result.report}>{t('apps.url-check.report')}</ExtLink>}
        </div>
      )}
    </section>
  )
}
