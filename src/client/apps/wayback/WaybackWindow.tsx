import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { ExtLink, ToolCard, ToolInput, ToolLayout } from '@/client/tools/components'
import { pick } from '@/shared/detect'

interface Snap {
  timestamp: string
  original: string
  status: string
  mime: string
  url: string
}

const ts = (s: string) =>
  `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}${s.length > 8 ? ` ${s.slice(8, 10)}:${s.slice(10, 12)}` : ''}`

export default function WaybackWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [target, setTarget] = useState(
    initialInput ? pick(initialInput, ['url', 'domain']) : undefined,
  )
  return (
    <ToolLayout
      input={
        <ToolInput
          initial={target}
          accepts={['url', 'domain']}
          onSubmit={setTarget}
          placeholder={t('apps.wayback.placeholder')}
        />
      }
    >
      <ToolCard<{ url: string; timestamp: string; status: string } | null>
        provider="wayback"
        op="closest"
        input={target}
        title={t('apps.wayback.closest')}
      >
        {(d) =>
          d ? (
            <div className="flex flex-col gap-1 text-[13px]">
              <span className="tnum">
                {ts(d.timestamp)} · HTTP {d.status}
              </span>
              <ExtLink href={d.url}>{t('apps.wayback.openSnapshot')}</ExtLink>
            </div>
          ) : (
            <p className="text-xs text-fg-3">{t('apps.wayback.none')}</p>
          )
        }
      </ToolCard>
      {target && (
        <section className="flex flex-col gap-1 rounded-tile border border-line-subtle bg-surface-2 p-3 text-[13px]">
          <h3 className="font-medium">{t('apps.wayback.links')}</h3>
          <ExtLink href={`https://web.archive.org/web/*/${target}*`}>
            {t('apps.wayback.allCaptures')}
          </ExtLink>
          <ExtLink href={`https://web.archive.org/save/${target}`}>
            {t('apps.wayback.saveNow')}
          </ExtLink>
          <ExtLink href={`https://archive.ph/${target}`}>archive.today</ExtLink>
        </section>
      )}
      <ToolCard<Snap[]>
        provider="wayback"
        op="snapshots"
        input={target}
        title={t('apps.wayback.timeline')}
        className="[grid-column:1/-1]"
      >
        {(d) =>
          d.length ? (
            <ol className="flex flex-col gap-0.5 text-[13px]">
              {d
                .slice()
                .reverse()
                .map((s) => (
                  <li
                    key={s.timestamp + s.original}
                    className="flex items-center gap-3 border-t border-line-subtle py-1 first:border-0"
                  >
                    <span className="w-36 flex-none text-fg-2 tnum">{ts(s.timestamp)}</span>
                    <span className="w-10 flex-none text-fg-3 tnum">{s.status}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-xs" data-sensitive>
                      {s.original}
                    </span>
                    <ExtLink href={s.url}>{t('common.open')}</ExtLink>
                  </li>
                ))}
            </ol>
          ) : (
            <p className="text-xs text-fg-3">{t('apps.wayback.none')}</p>
          )
        }
      </ToolCard>
    </ToolLayout>
  )
}
