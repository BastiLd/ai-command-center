import { getTheme } from './registry'
import type { ThemeId } from './types'

export interface ApplyThemeOptions {
  /** Click position for a circular View Transition reveal. */
  origin?: { x: number; y: number }
}

function setAttributes(id: ThemeId) {
  const theme = getTheme(id)
  const root = document.documentElement
  root.dataset.theme = theme.id
  root.style.colorScheme = theme.scheme
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  }
  meta.content = theme.themeColor
}

/**
 * Sets `data-theme`, `meta[name=theme-color]` and `color-scheme`. With `options.origin` the change
 * is revealed as a growing circle via the View Transitions API, if supported and motion is not off.
 */
export function applyTheme(id: ThemeId, options: ApplyThemeOptions = {}): void {
  const root = document.documentElement
  const canAnimate =
    options.origin !== undefined &&
    typeof document.startViewTransition === 'function' &&
    root.dataset.motion !== 'off' &&
    root.dataset.theme !== id

  if (!canAnimate || !options.origin) {
    setAttributes(id)
    return
  }

  const { x, y } = options.origin
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  root.dataset.vt = 'theme'
  const transition = document.startViewTransition(() => setAttributes(id))
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: root.dataset.motion === 'full' ? 520 : 380,
          easing: 'cubic-bezier(.16,1,.3,1)',
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
    .catch(() => {})
  transition.finished.finally(() => delete root.dataset.vt)
}
