import { ImageUp } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { JsonTree } from '@/client/tools/components'
import { Button, ErrorBox, Input, KV, Segmented, Textarea } from '@/client/ui'
import {
  b64decode,
  b64encode,
  decodeJwt,
  hexDecode,
  hexEncode,
  subnet,
  timestampInfo,
} from './convert'

type Tab = 'encode' | 'jwt' | 'subnet' | 'time' | 'qr'

export default function ToolboxWindow() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('encode')
  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <Segmented
        label={t('apps.toolbox.title')}
        value={tab}
        onChange={setTab}
        options={(['encode', 'jwt', 'subnet', 'time', 'qr'] as const).map((v) => ({
          value: v,
          label: t(`apps.toolbox.tabs.${v}`),
        }))}
      />
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'encode' && <Encode />}
        {tab === 'jwt' && <Jwt />}
        {tab === 'subnet' && <Subnet />}
        {tab === 'time' && <Time />}
        {tab === 'qr' && <Qr />}
      </div>
      <p className="text-xs text-fg-3">{t('apps.toolbox.local')}</p>
    </div>
  )
}

function attempt<T>(fn: () => T): { ok: true; v: T } | { ok: false; e: string } {
  try {
    return { ok: true, v: fn() }
  } catch (e) {
    return { ok: false, e: (e as Error).message }
  }
}

function Encode() {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const rows: [string, ReturnType<typeof attempt<string>>][] = [
    ['Base64', attempt(() => b64encode(text))],
    [t('apps.toolbox.b64decoded'), attempt(() => b64decode(text))],
    ['Hex', attempt(() => hexEncode(text))],
    [t('apps.toolbox.hexDecoded'), attempt(() => hexDecode(text))],
    ['URL-encoded', attempt(() => encodeURIComponent(text))],
    [t('apps.toolbox.urlDecoded'), attempt(() => decodeURIComponent(text))],
  ]
  return (
    <div className="flex flex-col gap-3">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('apps.toolbox.input')}
        aria-label={t('apps.toolbox.input')}
        rows={4}
        className="font-mono"
        autoFocus
      />
      {text && (
        <dl className="flex flex-col gap-1.5">
          {rows.map(([k, r]) => (
            <div key={k} className="rounded-control bg-surface-2 px-2.5 py-1.5">
              <dt className="text-xs text-fg-3">{k}</dt>
              <dd className="font-mono text-xs break-all" data-sensitive>
                {r.ok ? r.v : <span className="text-fg-3">–</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

function Jwt() {
  const { t } = useTranslation()
  const [tok, setTok] = useState('')
  const r = useMemo(() => (tok.trim() ? attempt(() => decodeJwt(tok)) : null), [tok])
  return (
    <div className="flex flex-col gap-3">
      <Textarea
        value={tok}
        onChange={(e) => setTok(e.target.value)}
        placeholder="eyJhbGciOi…"
        aria-label="JWT"
        rows={4}
        className="font-mono"
      />
      {r && !r.ok && <ErrorBox>{r.e}</ErrorBox>}
      {r?.ok && (
        <>
          <KV
            rows={[
              [t('apps.toolbox.issued'), r.v.issuedAt ?? '–'],
              [
                t('apps.toolbox.expires'),
                r.v.expires
                  ? `${r.v.expires}${r.v.expired ? ` (${t('apps.toolbox.expired')})` : ''}`
                  : '–',
              ],
            ]}
          />
          <JsonTree data={{ header: r.v.header, payload: r.v.payload }} />
          <p className="text-xs text-fg-3">{t('apps.toolbox.jwtNote')}</p>
        </>
      )}
    </div>
  )
}

function Subnet() {
  const { t } = useTranslation()
  const [cidr, setCidr] = useState('192.168.1.0/24')
  const r = attempt(() => subnet(cidr))
  return (
    <div className="flex flex-col gap-3">
      <Input
        value={cidr}
        onChange={(e) => setCidr(e.target.value)}
        aria-label="CIDR"
        className="font-mono"
      />
      {r.ok ? (
        <KV
          rows={[
            [t('apps.toolbox.network'), `${r.v.network}/${r.v.prefix}`],
            [t('apps.toolbox.netmask'), r.v.netmask],
            ['Wildcard', r.v.wildcard],
            ['Broadcast', r.v.broadcast],
            [t('apps.toolbox.range'), `${r.v.first} – ${r.v.last}`],
            [t('apps.toolbox.hosts'), r.v.hosts.toLocaleString()],
            [t('apps.toolbox.private'), r.v.private ? t('common.yes') : t('common.no')],
          ]}
        />
      ) : (
        <ErrorBox>{r.e}</ErrorBox>
      )}
    </div>
  )
}

function Time() {
  const [v, setV] = useState(() => String(Math.floor(Date.now() / 1000)))
  const r = attempt(() => timestampInfo(v))
  return (
    <div className="flex flex-col gap-3">
      <Input
        value={v}
        onChange={(e) => setV(e.target.value)}
        aria-label="Timestamp"
        className="font-mono"
      />
      {r.ok ? (
        <KV
          rows={[
            ['ISO 8601', r.v.iso],
            ['Unix', String(r.v.unix)],
            ['Local', r.v.local],
          ]}
        />
      ) : (
        <ErrorBox>{r.e}</ErrorBox>
      )}
    </div>
  )
}

function Qr() {
  const { t } = useTranslation()
  const [text, setText] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  const onFile = async (f: File) => {
    setErr(null)
    setText(null)
    try {
      const bmp = await createImageBitmap(f)
      const c = document.createElement('canvas')
      c.width = bmp.width
      c.height = bmp.height
      const ctx = c.getContext('2d')!
      ctx.drawImage(bmp, 0, 0)
      const img = ctx.getImageData(0, 0, c.width, c.height)
      const jsQR = (await import('jsqr')).default
      const code = jsQR(img.data, img.width, img.height)
      if (code) setText(code.data)
      else setErr(t('apps.toolbox.qrNone'))
    } catch (e) {
      setErr((e as Error).message)
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <Button onClick={() => ref.current?.click()} className="self-start">
        <ImageUp className="size-4" /> {t('apps.toolbox.qrChoose')}
      </Button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])}
      />
      {err && <ErrorBox>{err}</ErrorBox>}
      {text !== null && (
        <div className="flex flex-col gap-1">
          <p
            className="rounded-control bg-surface-2 p-2.5 font-mono text-xs break-all"
            data-sensitive
          >
            {text}
          </p>
          <p className="text-xs text-warning">{t('apps.toolbox.qrWarn')}</p>
        </div>
      )}
    </div>
  )
}
