import { Bell, EyeOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { EDITION } from '@/client/lib/edition'
import { notify } from '@/client/os/notify'
import { useSettings } from '@/client/os/settings'
import { useWindows } from '@/client/os/windows'
import { IconButton } from './TopBar'

/** Alert bell (polls the inbox, raises a toast for new alerts) and presentation-mode toggle. */
export function TopBarExtras() {
  const { t } = useTranslation()
  const presentation = useSettings((s) => s.presentation)
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    if (EDITION === 'lite') return
    let lastId = 0
    let alive = true
    const tick = async () => {
      try {
        const r = await api<{
          items: { id: number; title: string; level: string }[]
          unread: number
        }>('/alerts')
        if (!alive) return
        setUnread(r.unread)
        const newest = r.items[0]?.id ?? 0
        if (lastId && newest > lastId)
          for (const a of r.items.filter((x) => x.id > lastId))
            notify({ kind: a.level === 'critical' ? 'danger' : 'warning', title: a.title })
        lastId = Math.max(lastId, newest)
      } catch {
        // offline – try again later
      }
    }
    void tick()
    const id = setInterval(tick, 60_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])
  return (
    <>
      <IconButton
        label={t('presentation.toggle')}
        onClick={() => useSettings.getState().setPresentation(!presentation)}
        pressed={presentation}
        testId="toggle-presentation"
      >
        <EyeOff className="size-4" />
      </IconButton>
      {EDITION === 'full' && (
        <IconButton
          label={t('apps.alerts.title')}
          onClick={() => useWindows.getState().open('alerts')}
          testId="alerts-bell"
        >
          <Bell className="size-4" />
          {unread > 0 && (
            <span className="ml-0.5 rounded-full bg-danger px-1 text-[10px] leading-4 font-semibold text-on-accent tnum">
              {unread}
            </span>
          )}
        </IconButton>
      )}
    </>
  )
}
