import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { COMPACT_QUERY, useMediaQuery } from '@/client/lib/useMediaQuery'
import { zoneRect } from '@/client/os/geometry'
import { shellGap, useWindows, visibleRects } from '@/client/os/windows'
import { Window } from './Window'

/** Free / snapping / tiling window area. `insetLeft` is used by the hybrid shell. */
export function DesktopShell({
  className,
  hideEmpty = false,
}: {
  className?: string
  hideEmpty?: boolean
}) {
  const { t } = useTranslation()
  const areaRef = useRef<HTMLDivElement>(null)
  const windows = useWindows((s) => s.windows)
  const focusOrder = useWindows((s) => s.focusOrder)
  const workspaces = useWindows((s) => s.workspaces)
  const active = useWindows((s) => s.active)
  const area = useWindows((s) => s.area)
  const preview = useWindows((s) => s.snapPreview)
  const compact = useMediaQuery(COMPACT_QUERY)

  useLayoutEffect(() => {
    const el = areaRef.current
    if (!el) return
    const update = () => useWindows.getState().setArea({ w: el.clientWidth, h: el.clientHeight })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Keep focus on a visible window when switching workspaces.
  useEffect(() => {
    const s = useWindows.getState()
    const top = [...s.focusOrder].reverse().find((id) => {
      const w = s.windows.find((x) => x.id === id)
      return w && w.workspace === active && !w.minimized
    })
    if (top && s.focusOrder.at(-1) !== top) s.focus(top)
  }, [active])

  const gap = shellGap()
  const rects = visibleRects({ windows, workspaces, area, focusOrder }, active, gap)
  const tiling = workspaces[active]?.tiling ?? false
  const visible = windows.filter((w) => w.workspace === active && !w.minimized)
  const activeId = [...focusOrder].reverse().find((id) => visible.some((w) => w.id === id))

  return (
    <main
      ref={areaRef}
      className={className ?? 'relative min-h-0 flex-1'}
      aria-label={t('shell.desktop.label')}
      data-workspace={active}
      data-tiling={tiling || undefined}
    >
      {visible.length === 0 && !hideEmpty && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center">
          <div className="max-w-sm">
            <p className="text-[15px] font-medium text-fg-2">
              {t('shell.desktop.workspace', { n: active + 1 })}
            </p>
            <p className="mt-1 text-[13px] text-fg-3">{t('shell.desktop.empty')}</p>
          </div>
        </div>
      )}

      {preview && !tiling && (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-window border border-accent bg-accent-subtle transition-all duration-(--dur-1)"
          style={(() => {
            const r = zoneRect(preview, area, gap)
            return { left: r.x, top: r.y, width: r.w, height: r.h, zIndex: 9000 }
          })()}
        />
      )}

      {visible.map((w) => {
        const r = rects[w.id]
        if (!r) return null
        return (
          <Window
            key={w.id}
            win={w}
            rect={r}
            z={10 + focusOrder.indexOf(w.id)}
            active={w.id === activeId}
            tiling={tiling}
            compact={compact}
          />
        )
      })}
    </main>
  )
}
