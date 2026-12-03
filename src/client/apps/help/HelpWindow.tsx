import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Segmented } from '@/client/ui'
import { Markdown } from '@/client/ui/Markdown'
import handbuch from '../../../../docs/handbuch.md?raw'
import keys from '../../../../docs/api-schluessel.md?raw'
import legal from '../../../../docs/rechtliches.md?raw'
import tailscale from '../../../../docs/tailscale.md?raw'

const DOCS = { manual: handbuch, keys, tailscale, legal } as const
type Doc = keyof typeof DOCS

/** In-app documentation (German, bundled from docs/). Relative links become plain text. */
const prepare = (md: string) =>
  md
    .replace(/\[([^\]]+)\]\((?!https?:)[^)]+\)/g, '$1')
    .replace(/^> ?/gm, '')
    .replace(/<(https?:\/\/[^>]+)>/g, '$1')

export default function HelpWindow() {
  const { t } = useTranslation()
  const [doc, setDoc] = useState<Doc>('manual')
  return (
    <div className="flex h-full flex-col">
      <div className="flex-none border-b border-line-subtle px-3 py-2">
        <Segmented
          label={t('apps.help.title')}
          value={doc}
          onChange={setDoc}
          options={(Object.keys(DOCS) as Doc[]).map((d) => ({
            value: d,
            label: t(`apps.help.docs.${d}`),
          }))}
        />
      </div>
      <article className="min-h-0 flex-1 overflow-auto p-5 text-[13px] leading-relaxed">
        <Markdown text={prepare(DOCS[doc])} />
      </article>
    </div>
  )
}
