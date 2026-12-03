import { Download, Play, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/client/lib/api'
import { notify } from '@/client/os/notify'
import { Badge, Button, Input, KV, Section } from '@/client/ui'
import { formatBytes } from '@/shared/hash'

interface Info {
  settings: {
    enabled: boolean
    copyDirs: string[]
    keep: number
    lastRun: string | null
    lastError: string | null
  }
  passphraseSet: boolean
  files: { name: string; size: number; encrypted: boolean }[]
  dir: string
}
interface Retention {
  historyDays: number
  auditDays: number
  chatDays: number
  alertDays: number
}

export default function BackupsWindow() {
  const { t, i18n } = useTranslation()
  const [info, setInfo] = useState<Info | null>(null)
  const [ret, setRet] = useState<Retention | null>(null)
  const [pass, setPass] = useState('')
  const [dir, setDir] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    setInfo(await api<Info>('/backups'))
    setRet(await api<Retention>('/data/retention'))
  }, [])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  if (!info || !ret) return <p className="p-4 text-[13px] text-fg-3">{t('common.loading')}</p>

  const saveSettings = async (p: Partial<Info['settings']>) => {
    await api('/backups/settings', { method: 'PUT', body: JSON.stringify(p) })
    void load()
  }
  const run = async () => {
    setBusy(true)
    try {
      const r = await api<{ encrypted: boolean; copies: string[] }>('/backups/run', {
        method: 'POST',
      })
      notify({ kind: 'success', title: t('apps.backups.done', { copies: r.copies.length }) })
    } catch (e) {
      notify({
        kind: 'danger',
        title: t('apps.backups.failed'),
        body: e instanceof ApiError ? e.message : String(e),
      })
    }
    setBusy(false)
    void load()
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      <Section title={t('apps.backups.status')}>
        <KV
          rows={[
            [
              t('apps.backups.auto'),
              info.settings.enabled ? t('apps.backups.daily') : t('apps.backups.off'),
            ],
            [
              t('apps.backups.last'),
              info.settings.lastRun
                ? new Date(info.settings.lastRun).toLocaleString(i18n.language)
                : '–',
            ],
            [t('apps.backups.folder'), info.dir],
            [
              t('apps.backups.encryption'),
              info.passphraseSet ? t('apps.backups.encOn') : t('apps.backups.encOff'),
            ],
          ]}
        />
        {info.settings.lastError && (
          <p className="text-xs text-danger">{info.settings.lastError}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void run()} disabled={busy}>
            <Play className="size-4" /> {t('apps.backups.runNow')}
          </Button>
          <a
            href="/api/backups/export"
            className={info.passphraseSet ? '' : 'pointer-events-none opacity-45'}
            download
          >
            <Button tabIndex={-1}>
              <Download className="size-4" /> {t('apps.backups.export')}
            </Button>
          </a>
          <Button
            variant="ghost"
            onClick={() => void saveSettings({ enabled: !info.settings.enabled })}
          >
            {info.settings.enabled ? t('apps.backups.disable') : t('apps.backups.enable')}
          </Button>
        </div>
      </Section>

      <Section title={t('apps.backups.passphrase')}>
        <form
          className="flex gap-2"
          onSubmit={async (e) => (
            e.preventDefault(),
            await api('/backups/passphrase', {
              method: 'PUT',
              body: JSON.stringify({ value: pass }),
            }),
            setPass(''),
            notify({ kind: 'success', title: t('apps.backups.passSaved') }),
            void load()
          )}
        >
          <Input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder={t('apps.backups.passPlaceholder')}
            aria-label={t('apps.backups.passphrase')}
            autoComplete="new-password"
            className="min-w-0 flex-1"
          />
          <Button type="submit" disabled={pass.length < 8}>
            {t('common.save')}
          </Button>
        </form>
        <p className="text-xs text-fg-3">{t('apps.backups.passHint')}</p>
      </Section>

      <Section title={t('apps.backups.copies')}>
        <ul className="flex flex-col gap-1">
          {info.settings.copyDirs.map((d) => (
            <li
              key={d}
              className="flex items-center gap-2 rounded-control bg-surface-2 px-3 py-1.5 font-mono text-xs"
            >
              <span className="min-w-0 flex-1 truncate">{d}</span>
              <button
                type="button"
                aria-label={t('common.delete')}
                onClick={() =>
                  void saveSettings({ copyDirs: info.settings.copyDirs.filter((x) => x !== d) })
                }
                className="text-fg-3 hover:text-danger"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => (
            e.preventDefault(),
            dir.trim() &&
              void saveSettings({ copyDirs: [...info.settings.copyDirs, dir.trim()] }).then(() =>
                setDir(''),
              )
          )}
        >
          <Input
            value={dir}
            onChange={(e) => setDir(e.target.value)}
            placeholder="C:\\Users\\…\\OneDrive\\Backups\\ACC"
            aria-label={t('apps.backups.copies')}
            className="min-w-0 flex-1 font-mono"
          />
          <Button type="submit">
            <Plus className="size-4" />
          </Button>
        </form>
        <p className="text-xs text-fg-3">{t('apps.backups.copiesHint')}</p>
      </Section>

      <Section title={t('apps.backups.retention')}>
        <div className="grid gap-2 sm:grid-cols-2">
          {(['historyDays', 'chatDays', 'auditDays', 'alertDays'] as const).map((k) => (
            <label
              key={k}
              className="flex items-center justify-between gap-2 rounded-control bg-surface-2 px-3 py-1.5 text-[13px]"
            >
              <span className="text-fg-2">{t(`apps.backups.ret.${k}`)}</span>
              <span className="flex items-center gap-1">
                <Input
                  type="number"
                  min={0}
                  value={ret[k]}
                  onChange={(e) => setRet({ ...ret, [k]: Number(e.target.value) })}
                  onBlur={async () =>
                    setRet(
                      await api<Retention>('/data/retention', {
                        method: 'PUT',
                        body: JSON.stringify(ret),
                      }),
                    )
                  }
                  className="w-20 text-right"
                  aria-label={t(`apps.backups.ret.${k}`)}
                />
                <span className="text-xs text-fg-3">{t('apps.backups.days')}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-fg-3">{t('apps.backups.retHint')}</p>
      </Section>

      <Section title={t('apps.backups.files')}>
        <ul className="flex flex-col gap-0.5 text-xs">
          {info.files.map((f) => (
            <li key={f.name} className="flex items-center gap-2 font-mono">
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              {f.encrypted && <Badge tone="success">{t('apps.backups.enc')}</Badge>}
              <span className="text-fg-3 tnum">{formatBytes(f.size, i18n.language)}</span>
            </li>
          ))}
          {info.files.length === 0 && <li className="text-fg-3">–</li>}
        </ul>
        <p className="text-xs text-fg-3">{t('apps.backups.restoreHint')}</p>
      </Section>
    </div>
  )
}
