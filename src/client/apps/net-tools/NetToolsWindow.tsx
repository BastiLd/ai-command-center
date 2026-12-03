import { Activity, Power, Radar, ScanLine } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/client/lib/api'
import { confirmAction } from '@/client/os/confirm'
import { isOwnTarget, useOwnTargets } from '@/client/os/own-targets'
import type { AppWindowProps } from '@/client/registry/types'
import { Badge, Button, ErrorBox, Input, Section, Segmented } from '@/client/ui'

type Tab = 'ping' | 'ports' | 'wol' | 'nmap'
const COMMON_PORTS =
  '21,22,23,25,53,80,110,143,443,445,465,587,993,995,1883,3000,3389,5000,5432,8006,8080,8123,8443,9000,9090,32400'

async function guard(host: string, t: (k: string) => string): Promise<boolean> {
  const s = useOwnTargets.getState()
  if (!s.loaded) await s.load()
  const st = useOwnTargets.getState()
  if (!st.warn || isOwnTarget(host, st.targets)) return true
  return confirmAction({
    title: t('apps.net-tools.foreignTitle'),
    body: t('apps.net-tools.foreignBody'),
    details: host,
    confirmLabel: t('apps.net-tools.foreignGo'),
  })
}

export default function NetToolsWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('ping')
  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <Segmented
        label={t('apps.net-tools.title')}
        value={tab}
        onChange={setTab}
        options={(['ping', 'ports', 'wol', 'nmap'] as const).map((v) => ({
          value: v,
          label: t(`apps.net-tools.tabs.${v}`),
        }))}
      />
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'ping' && <Ping initial={initialInput} />}
        {tab === 'ports' && <Ports initial={initialInput} />}
        {tab === 'wol' && <Wol />}
        {tab === 'nmap' && <Nmap initial={initialInput} />}
      </div>
      <p className="text-xs text-fg-3">{t('apps.net-tools.note')}</p>
    </div>
  )
}

function useRunner<T>() {
  const [state, setState] = useState<{ busy: boolean; data?: T; error?: string }>({ busy: false })
  const run = async (fn: () => Promise<T>) => {
    setState({ busy: true })
    try {
      setState({ busy: false, data: await fn() })
    } catch (e) {
      setState({ busy: false, error: e instanceof ApiError ? e.message : String(e) })
    }
  }
  return { state, run }
}

function Row({ children }: { children: ReactNode }) {
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(e) => e.preventDefault()}>
      {children}
    </form>
  )
}

function Ping({ initial }: { initial?: string }) {
  const { t } = useTranslation()
  const [host, setHost] = useState(initial ?? '')
  const { state, run } = useRunner<{
    alive: boolean
    received: number
    sent: number
    avgMs: number | null
    times: number[]
  }>()
  return (
    <Section title={t('apps.net-tools.tabs.ping')}>
      <Row>
        <Input
          value={host}
          onChange={(e) => setHost(e.target.value)}
          placeholder="192.168.1.1"
          aria-label="Host"
          className="min-w-0 flex-1 font-mono"
        />
        <Button
          variant="primary"
          type="submit"
          disabled={!host || state.busy}
          onClick={async () =>
            (await guard(host, t)) &&
            run(() => api('/net/ping', { method: 'POST', body: JSON.stringify({ host }) }))
          }
        >
          <Activity className="size-4" /> Ping
        </Button>
      </Row>
      {state.error && <ErrorBox>{state.error}</ErrorBox>}
      {state.busy && <p className="text-xs text-fg-3">{t('common.loading')}</p>}
      {state.data && (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <Badge tone={state.data.alive ? 'success' : 'danger'}>
            {state.data.alive ? t('apps.net-tools.online') : t('apps.net-tools.offline')}
          </Badge>
          <span className="tnum">
            {state.data.received}/{state.data.sent}
          </span>
          {state.data.avgMs != null && (
            <span className="tnum text-fg-2">Ø {state.data.avgMs} ms</span>
          )}
        </div>
      )}
    </Section>
  )
}

function Ports({ initial }: { initial?: string }) {
  const { t } = useTranslation()
  const [host, setHost] = useState(initial ?? '')
  const [ports, setPorts] = useState(COMMON_PORTS)
  const { state, run } = useRunner<{
    results: { port: number; open: boolean; ms: number | null; error?: string }[]
  }>()
  const list = ports
    .split(/[,\s]+/)
    .map(Number)
    .filter((p) => p > 0 && p < 65536)
  return (
    <Section title={t('apps.net-tools.tabs.ports')}>
      <Row>
        <Input
          value={host}
          onChange={(e) => setHost(e.target.value)}
          placeholder="host"
          aria-label="Host"
          className="min-w-0 flex-1 font-mono"
        />
        <Button
          variant="primary"
          type="submit"
          disabled={!host || !list.length || state.busy}
          onClick={async () =>
            (await guard(host, t)) &&
            run(() =>
              api('/net/ports', {
                method: 'POST',
                body: JSON.stringify({ host, ports: list.slice(0, 64) }),
              }),
            )
          }
        >
          <ScanLine className="size-4" /> {t('apps.net-tools.check')}
        </Button>
      </Row>
      <Input
        value={ports}
        onChange={(e) => setPorts(e.target.value)}
        aria-label={t('apps.net-tools.ports')}
        className="font-mono text-xs"
      />
      {state.error && <ErrorBox>{state.error}</ErrorBox>}
      {state.busy && <p className="text-xs text-fg-3">{t('common.loading')}</p>}
      {state.data && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-1 text-[13px]">
          {state.data.results.map((r) => (
            <li
              key={r.port}
              className="flex items-center justify-between rounded-control bg-surface-2 px-2 py-1"
            >
              <span className="font-mono tnum">{r.port}</span>
              <Badge tone={r.open ? 'success' : 'neutral'}>
                {r.open ? t('apps.net-tools.open') : t('apps.net-tools.closed')}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function Wol() {
  const { t } = useTranslation()
  const [mac, setMac] = useState('')
  const [bc, setBc] = useState('255.255.255.255')
  const { state, run } = useRunner<{ sent: boolean; mac: string }>()
  return (
    <Section title={t('apps.net-tools.tabs.wol')}>
      <Row>
        <Input
          value={mac}
          onChange={(e) => setMac(e.target.value)}
          placeholder="00:11:22:33:44:55"
          aria-label="MAC"
          className="min-w-0 flex-1 font-mono"
        />
        <Input
          value={bc}
          onChange={(e) => setBc(e.target.value)}
          aria-label="Broadcast"
          className="w-40 font-mono"
        />
        <Button
          variant="primary"
          type="submit"
          disabled={!mac || state.busy}
          onClick={() =>
            run(() =>
              api('/net/wol', { method: 'POST', body: JSON.stringify({ mac, broadcast: bc }) }),
            )
          }
        >
          <Power className="size-4" /> {t('apps.net-tools.wake')}
        </Button>
      </Row>
      {state.error && <ErrorBox>{state.error}</ErrorBox>}
      {state.data && (
        <Badge tone="success">{t('apps.net-tools.wolSent', { mac: state.data.mac })}</Badge>
      )}
      <p className="text-xs text-fg-3">{t('apps.net-tools.wolNote')}</p>
    </Section>
  )
}

function Nmap({ initial }: { initial?: string }) {
  const { t } = useTranslation()
  const [host, setHost] = useState(initial ?? '')
  const [profile, setProfile] = useState<'quick' | 'standard' | 'ping'>('quick')
  const [available, setAvailable] = useState<boolean | null>(null)
  const { state, run } = useRunner<{
    ports: { port: number; proto: string; state: string; service: string; version: string }[]
    raw: string
  }>()
  useEffect(() => {
    api<{ nmap: boolean }>('/net/capabilities').then(
      (c) => setAvailable(c.nmap),
      () => setAvailable(false),
    )
  }, [])
  if (available === false)
    return <p className="text-[13px] text-fg-2">{t('apps.net-tools.nmapMissing')}</p>
  return (
    <Section title="nmap">
      <Row>
        <Input
          value={host}
          onChange={(e) => setHost(e.target.value)}
          placeholder="192.168.1.10"
          aria-label="Host"
          className="min-w-0 flex-1 font-mono"
        />
        <Button
          variant="primary"
          type="submit"
          disabled={!host || state.busy}
          onClick={async () =>
            (await guard(host, t)) &&
            run(() => api('/net/nmap', { method: 'POST', body: JSON.stringify({ host, profile }) }))
          }
        >
          <Radar className="size-4" /> {t('apps.net-tools.scan')}
        </Button>
      </Row>
      <Segmented
        label="Profile"
        value={profile}
        onChange={setProfile}
        options={(['quick', 'standard', 'ping'] as const).map((v) => ({
          value: v,
          label: t(`apps.net-tools.profiles.${v}`),
        }))}
      />
      {state.error && <ErrorBox>{state.error}</ErrorBox>}
      {state.busy && <p className="text-xs text-fg-3">{t('apps.net-tools.scanning')}</p>}
      {state.data && (
        <>
          <table className="w-full text-left text-[13px]">
            <tbody className="font-mono">
              {state.data.ports.map((p) => (
                <tr key={`${p.port}/${p.proto}`} className="border-t border-line-subtle">
                  <td className="py-1 pr-3 tnum">
                    {p.port}/{p.proto}
                  </td>
                  <td className="py-1 pr-3">{p.state}</td>
                  <td className="py-1 pr-3">{p.service}</td>
                  <td className="py-1 text-fg-2">{p.version}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <details>
            <summary className="cursor-pointer text-xs text-fg-3">
              {t('apps.net-tools.raw')}
            </summary>
            <pre className="mt-1 overflow-auto text-xs whitespace-pre-wrap">{state.data.raw}</pre>
          </details>
        </>
      )}
    </Section>
  )
}
