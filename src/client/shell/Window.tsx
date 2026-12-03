import { ExternalLink, Maximize2, Minimize2, Minus, X } from 'lucide-react'
import {
  Component,
  memo,
  Suspense,
  useRef,
  type PointerEvent as RPointerEvent,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import {
  detectSnapZone,
  magnet,
  resizeRect,
  type Rect,
  type ResizeEdge,
} from '@/client/os/geometry'
import { useWindows, visibleRects, type WindowState } from '@/client/os/windows'
import { getApp } from '@/client/registry'

interface Props {
  win: WindowState
  rect: Rect
  z: number
  active: boolean
  tiling: boolean
  compact: boolean
}

const EDGES: ResizeEdge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']
const EDGE_CLASS: Record<ResizeEdge, string> = {
  n: 'top-0 left-2 right-2 h-1.5 cursor-ns-resize',
  s: 'bottom-0 left-2 right-2 h-1.5 cursor-ns-resize',
  e: 'right-0 top-2 bottom-2 w-1.5 cursor-ew-resize',
  w: 'left-0 top-2 bottom-2 w-1.5 cursor-ew-resize',
  ne: 'top-0 right-0 size-3 cursor-nesw-resize',
  nw: 'top-0 left-0 size-3 cursor-nwse-resize',
  se: 'bottom-0 right-0 size-3 cursor-nwse-resize',
  sw: 'bottom-0 left-0 size-3 cursor-nesw-resize',
}

/** Opens an app in its own browser window (multi-monitor). Settings sync via storage events. */
export function popOut(win: WindowState, rect: Rect) {
  const url = new URL(import.meta.env.BASE_URL, location.origin)
  url.searchParams.set('popout', win.appId)
  if (win.initialInput) url.searchParams.set('input', win.initialInput)
  const opened = window.open(
    url.toString(),
    `acc-${win.id}`,
    `popup,width=${Math.round(rect.w)},height=${Math.round(rect.h)}`,
  )
  if (opened) useWindows.getState().close(win.id)
}

function WindowImpl({ win, rect, z, active, tiling, compact }: Props) {
  const { t } = useTranslation()
  const ref = useRef<HTMLElement>(null)
  const app = getApp(win.appId)
  if (!app) return null
  const Icon = app.icon
  const AppWindow = app.Window
  const title = t(app.titleKey)
  const store = useWindows.getState
  const maximized = win.snap === 'maximize'
  const interactive = !tiling && !compact

  const freezeAnimation = (el: HTMLElement) => {
    el.dataset.noanim = '1'
    requestAnimationFrame(() => requestAnimationFrame(() => delete el.dataset.noanim))
  }

  const onTitlePointerDown = (e: RPointerEvent) => {
    if (e.button !== 0 || !interactive) return
    if ((e.target as HTMLElement).closest('button')) return
    const el = ref.current
    const areaEl = el?.parentElement
    if (!el || !areaEl) return
    const box = areaEl.getBoundingClientRect()
    const area = store().area
    const sx = e.clientX
    const sy = e.clientY
    let base: Rect = { ...rect }
    let cur = base
    let moved = false
    let zone: ReturnType<typeof detectSnapZone> = null
    el.setPointerCapture(e.pointerId)

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - sx
      const dy = ev.clientY - sy
      if (!moved) {
        if (Math.hypot(dx, dy) < 4) return
        moved = true
        el.dataset.noanim = '1'
        document.documentElement.dataset.dragging = '1'
        if (win.snap) {
          // un-snap: keep the grab point proportional on the normal-size window
          const ratio = (sx - box.left - rect.x) / rect.w
          base = { ...win.rect, x: sx - box.left - ratio * win.rect.w, y: rect.y }
          el.style.width = `${base.w}px`
          el.style.height = `${base.h}px`
        }
      }
      cur = { ...base, x: base.x + dx, y: base.y + dy }
      el.style.transform = `translate3d(${cur.x - rect.x}px, ${cur.y - rect.y}px, 0)`
      zone = detectSnapZone(ev.clientX - box.left, ev.clientY - box.top, area)
      store().setSnapPreview(zone)
    }
    const onUp = () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      delete document.documentElement.dataset.dragging
      store().setSnapPreview(null)
      if (!moved) return
      el.style.transform = ''
      el.style.width = ''
      el.style.height = ''
      freezeAnimation(el)
      if (zone) {
        store().setRect(win.id, { ...win.rect })
        store().snapTo(win.id, zone)
      } else {
        const s = store()
        const others = Object.entries(visibleRects(s, win.workspace))
          .filter(([id]) => id !== win.id)
          .map(([, r]) => r)
        s.setRect(win.id, magnet(cur, others, area))
      }
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
  }

  const onResizeDown = (edge: ResizeEdge) => (e: RPointerEvent) => {
    if (e.button !== 0 || !interactive) return
    e.stopPropagation()
    const el = ref.current
    if (!el) return
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture(e.pointerId)
    const start = { ...rect }
    const min = app.minSize ?? { w: 280, h: 180 }
    let cur = start
    el.dataset.noanim = '1'
    document.documentElement.dataset.dragging = '1'
    const onMove = (ev: PointerEvent) => {
      cur = resizeRect(start, edge, ev.clientX - e.clientX, ev.clientY - e.clientY, min)
      el.style.left = `${cur.x}px`
      el.style.top = `${cur.y}px`
      el.style.width = `${cur.w}px`
      el.style.height = `${cur.h}px`
    }
    const onUp = () => {
      target.removeEventListener('pointermove', onMove)
      target.removeEventListener('pointerup', onUp)
      target.removeEventListener('pointercancel', onUp)
      delete document.documentElement.dataset.dragging
      freezeAnimation(el)
      store().setRect(win.id, cur)
    }
    target.addEventListener('pointermove', onMove)
    target.addEventListener('pointerup', onUp)
    target.addEventListener('pointercancel', onUp)
  }

  return (
    <section
      ref={ref}
      role="dialog"
      aria-label={title}
      data-window={win.appId}
      data-window-id={win.id}
      data-active={active || undefined}
      onPointerDownCapture={() => !active && store().focus(win.id)}
      style={
        compact
          ? { zIndex: z }
          : { zIndex: z, left: rect.x, top: rect.y, width: rect.w, height: rect.h }
      }
      className={cn(
        'acc-window acc-window-in absolute flex flex-col overflow-hidden border bg-surface-1 shadow-window',
        compact ? 'inset-0 rounded-none border-x-0' : 'rounded-window',
        maximized && !compact && 'rounded-[calc(var(--r-window)*0.6)]',
        active ? 'border-line-strong' : 'border-line',
      )}
    >
      <header
        onPointerDown={onTitlePointerDown}
        onDoubleClick={(e) => {
          if (!interactive || (e.target as HTMLElement).closest('button')) return
          store().toggleMaximize(win.id)
        }}
        className={cn(
          'chrome-ui flex h-(--window-titlebar-h) flex-none touch-none items-center gap-2 border-b border-line-subtle bg-surface-2 pr-1 pl-3',
          !active && 'text-fg-2',
        )}
      >
        <Icon
          className={cn('size-4 flex-none', active ? 'text-accent-text' : 'text-fg-3')}
          aria-hidden
        />
        <h1 className="truncate text-[13px] font-medium">{title}</h1>
        <div className="ml-auto flex items-center">
          {!compact && (
            <TitleButton label={t('shell.window.popout')} onClick={() => popOut(win, rect)}>
              <ExternalLink className="size-3.5" />
            </TitleButton>
          )}
          <TitleButton label={t('shell.window.minimize')} onClick={() => store().minimize(win.id)}>
            <Minus className="size-3.5" />
          </TitleButton>
          {interactive && (
            <TitleButton
              label={t(maximized ? 'shell.window.restore' : 'shell.window.maximize')}
              onClick={() => store().toggleMaximize(win.id)}
            >
              {maximized ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </TitleButton>
          )}
          <TitleButton label={t('shell.window.close')} onClick={() => store().close(win.id)} danger>
            <X className="size-3.5" />
          </TitleButton>
        </div>
      </header>
      <div className="relative min-h-0 flex-1 overflow-auto">
        <AppErrorBoundary
          fallback={<p className="p-4 text-[13px] text-danger">{t('shell.window.failed')}</p>}
        >
          <Suspense
            fallback={<p className="p-4 text-[13px] text-fg-3">{t('shell.window.loading')}</p>}
          >
            <AppWindow
              windowId={win.id}
              {...(win.initialInput !== undefined ? { initialInput: win.initialInput } : {})}
            />
          </Suspense>
        </AppErrorBoundary>
      </div>
      {interactive &&
        !win.snap &&
        EDGES.map((edge) => (
          <div
            key={edge}
            aria-hidden
            onPointerDown={onResizeDown(edge)}
            className={cn('absolute z-10 touch-none', EDGE_CLASS[edge])}
          />
        ))}
    </section>
  )
}

export const Window = memo(WindowImpl)

function TitleButton({
  label,
  onClick,
  children,
  danger,
}: {
  label: string
  onClick: () => void
  children: ReactNode
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'rounded-control p-1.5 text-fg-3',
        danger ? 'hover:bg-danger-subtle hover:text-danger' : 'hover:bg-surface-3 hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}

export class AppErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('[acc] app crashed', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
