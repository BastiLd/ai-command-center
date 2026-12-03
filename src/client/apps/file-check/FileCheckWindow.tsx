import { FileUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { JsonTree, ToolCard, ToolInput, ToolLayout } from '@/client/tools/components'
import { Badge, Button, KV } from '@/client/ui'
import { pick } from '@/shared/detect'
import { digestHex, formatBytes } from '@/shared/hash'
import { md5 } from '@/shared/md5'
import { VtView, type VtSummary } from '../ip-intel/IpIntelWindow'

export default function FileCheckWindow({ initialInput }: AppWindowProps) {
  const { t, i18n } = useTranslation()
  const [hash, setHash] = useState(
    initialInput ? pick(initialInput, ['sha256', 'sha1', 'md5']) : undefined,
  )
  const [file, setFile] = useState<{
    name: string
    size: number
    sha256: string
    sha1: string
    md5: string
  } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const onFile = async (f: File) => {
    const buf = await f.arrayBuffer()
    const [sha256, sha1] = await Promise.all([digestHex('SHA-256', buf), digestHex('SHA-1', buf)])
    setFile({
      name: f.name,
      size: f.size,
      sha256,
      sha1,
      md5: f.size < 200 * 1024 * 1024 ? md5(new Uint8Array(buf)) : '–',
    })
    setHash(sha256)
  }

  return (
    <ToolLayout
      input={
        <div
          className="flex flex-col gap-2"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f) void onFile(f)
          }}
        >
          <ToolInput
            key={hash}
            initial={hash}
            accepts={['sha256', 'sha1', 'md5']}
            onSubmit={setHash}
            placeholder={t('apps.file-check.placeholder')}
          />
          <div className="flex items-center gap-2 text-xs text-fg-3">
            <Button size="sm" onClick={() => inputRef.current?.click()}>
              <FileUp className="size-3.5" /> {t('apps.file-check.chooseFile')}
            </Button>
            {t('apps.file-check.localOnly')}
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])}
            />
          </div>
        </div>
      }
    >
      {file && (
        <section className="rounded-tile border border-line-subtle bg-surface-2 p-3 [grid-column:1/-1]">
          <KV
            rows={[
              [
                t('apps.file-check.file'),
                `${file.name} · ${formatBytes(file.size, i18n.language)}`,
              ],
              ['SHA-256', file.sha256],
              ['SHA-1', file.sha1],
              ['MD5', file.md5],
            ]}
          />
        </section>
      )}
      <ToolCard<VtSummary> provider="virustotal" op="file" input={hash} title="VirusTotal">
        {(d) => <VtView d={d} />}
      </ToolCard>
      <ToolCard<{
        query_status: string
        data?: {
          file_name?: string
          signature?: string
          file_type?: string
          first_seen?: string
          tags?: string[]
        }[]
      }>
        provider="abusech"
        op="bazaar"
        input={hash}
        title="MalwareBazaar"
      >
        {(d) =>
          d.query_status === 'ok' && d.data?.[0] ? (
            <div className="flex flex-col gap-2">
              <Badge tone="danger">{t('apps.file-check.knownMalware')}</Badge>
              <KV
                rows={[
                  [t('apps.file-check.file'), d.data[0].file_name ?? '–'],
                  ['Signature', d.data[0].signature ?? '–'],
                  ['Type', d.data[0].file_type ?? '–'],
                  [t('apps.file-check.firstSeen'), d.data[0].first_seen ?? '–'],
                  ['Tags', (d.data[0].tags ?? []).join(', ') || '–'],
                ]}
              />
            </div>
          ) : (
            <Badge tone="success">{t('apps.file-check.unknown')}</Badge>
          )
        }
      </ToolCard>
      <ToolCard<{ query_status: string; data?: unknown }>
        provider="abusech"
        op="threatfox"
        input={hash}
        title="ThreatFox"
      >
        {(d) =>
          d.query_status === 'ok' ? (
            <JsonTree data={d.data} />
          ) : (
            <Badge tone="success">{t('apps.file-check.unknown')}</Badge>
          )
        }
      </ToolCard>
      <p className="text-xs text-fg-3 [grid-column:1/-1]">{t('apps.file-check.note')}</p>
    </ToolLayout>
  )
}
