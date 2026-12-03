/** Pure window-geometry helpers (no DOM, no React) – unit-tested. */

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Size {
  w: number
  h: number
}

export type SnapZone =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'maximize'

export const SNAP_ZONES: readonly SnapZone[] = [
  'left',
  'right',
  'top',
  'bottom',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'maximize',
]

/** Rectangle a snap zone occupies inside the desktop area. */
export function zoneRect(zone: SnapZone, area: Size, gap = 8): Rect {
  const hw = (area.w - gap * 3) / 2
  const hh = (area.h - gap * 3) / 2
  const fullW = area.w - gap * 2
  const fullH = area.h - gap * 2
  const r = (x: number, y: number, w: number, h: number) => ({
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(w),
    h: Math.round(h),
  })
  switch (zone) {
    case 'maximize':
      return r(gap, gap, fullW, fullH)
    case 'left':
      return r(gap, gap, hw, fullH)
    case 'right':
      return r(gap * 2 + hw, gap, hw, fullH)
    case 'top':
      return r(gap, gap, fullW, hh)
    case 'bottom':
      return r(gap, gap * 2 + hh, fullW, hh)
    case 'top-left':
      return r(gap, gap, hw, hh)
    case 'top-right':
      return r(gap * 2 + hw, gap, hw, hh)
    case 'bottom-left':
      return r(gap, gap * 2 + hh, hw, hh)
    case 'bottom-right':
      return r(gap * 2 + hw, gap * 2 + hh, hw, hh)
  }
}

/**
 * Which snap zone a pointer position (relative to the desktop area) triggers while dragging.
 * Edges within `threshold` px; corners take precedence; the top edge maximizes.
 */
export function detectSnapZone(
  px: number,
  py: number,
  area: Size,
  threshold = 12,
  corner = 64,
): SnapZone | null {
  const nearL = px <= threshold
  const nearR = px >= area.w - threshold
  const nearT = py <= threshold
  const nearB = py >= area.h - threshold
  const inTopBand = py <= corner
  const inBottomBand = py >= area.h - corner
  const inLeftBand = px <= corner
  const inRightBand = px >= area.w - corner
  if ((nearL && inTopBand) || (nearT && inLeftBand)) return 'top-left'
  if ((nearR && inTopBand) || (nearT && inRightBand)) return 'top-right'
  if ((nearL && inBottomBand) || (nearB && inLeftBand)) return 'bottom-left'
  if ((nearR && inBottomBand) || (nearB && inRightBand)) return 'bottom-right'
  if (nearL) return 'left'
  if (nearR) return 'right'
  if (nearT) return 'maximize'
  return null
}

/** Keeps a window reachable: at least `keep` px of the title bar stay inside the area. */
export function clampRect(rect: Rect, area: Size, min: Size = { w: 240, h: 160 }, keep = 64): Rect {
  const w = Math.max(min.w, Math.min(rect.w, area.w))
  const h = Math.max(min.h, Math.min(rect.h, area.h))
  const x = Math.min(Math.max(rect.x, keep - w), area.w - keep)
  const y = Math.min(Math.max(rect.y, 0), Math.max(0, area.h - 32))
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }
}

/**
 * Magnetic edges: snaps the moving rect's edges to the area edges and to other rects' edges when
 * they are within `threshold` px. Only the position changes.
 */
export function magnet(rect: Rect, others: Rect[], area: Size, threshold = 10, gap = 8): Rect {
  const xs: number[] = [gap, area.w - gap - rect.w]
  const ys: number[] = [gap, area.h - gap - rect.h]
  for (const o of others) {
    xs.push(o.x + o.w + gap, o.x - rect.w - gap, o.x, o.x + o.w - rect.w)
    ys.push(o.y + o.h + gap, o.y - rect.h - gap, o.y, o.y + o.h - rect.h)
  }
  const pick = (v: number, cands: number[]) => {
    let best = v
    let bestD = threshold + 1
    for (const c of cands) {
      const d = Math.abs(c - v)
      if (d <= threshold && d < bestD) {
        best = c
        bestD = d
      }
    }
    return best
  }
  return { ...rect, x: Math.round(pick(rect.x, xs)), y: Math.round(pick(rect.y, ys)) }
}

export type TilingLayout = 'master-stack' | 'grid' | 'columns'

/**
 * Automatic tiling (i3/Hyprland style). `master-stack`: first window left, others stacked right.
 * `grid`: near-square grid. `columns`: equal columns.
 */
export function tileRects(
  ids: string[],
  area: Size,
  layout: TilingLayout = 'master-stack',
  gap = 8,
): Record<string, Rect> {
  const out: Record<string, Rect> = {}
  const n = ids.length
  if (n === 0) return out
  const W = area.w - gap * 2
  const H = area.h - gap * 2
  const round = (r: Rect): Rect => ({
    x: Math.round(r.x),
    y: Math.round(r.y),
    w: Math.round(r.w),
    h: Math.round(r.h),
  })
  if (n === 1) {
    out[ids[0]!] = round({ x: gap, y: gap, w: W, h: H })
    return out
  }
  if (layout === 'columns') {
    const cw = (W - gap * (n - 1)) / n
    ids.forEach((id, i) => (out[id] = round({ x: gap + i * (cw + gap), y: gap, w: cw, h: H })))
    return out
  }
  if (layout === 'grid') {
    const cols = Math.ceil(Math.sqrt(n))
    const rows = Math.ceil(n / cols)
    const cw = (W - gap * (cols - 1)) / cols
    const rh = (H - gap * (rows - 1)) / rows
    ids.forEach((id, i) => {
      const c = i % cols
      const r = Math.floor(i / cols)
      // last row stretches if it has fewer items
      const inRow = r === rows - 1 ? n - cols * (rows - 1) : cols
      const w = (W - gap * (inRow - 1)) / inRow
      out[id] = round({
        x: gap + c * (w + gap),
        y: gap + r * (rh + gap),
        w: inRow === cols ? cw : w,
        h: rh,
      })
    })
    return out
  }
  const mw = (W - gap) * 0.55
  const sw = W - gap - mw
  const sh = (H - gap * (n - 2)) / (n - 1)
  out[ids[0]!] = round({ x: gap, y: gap, w: mw, h: H })
  ids
    .slice(1)
    .forEach(
      (id, i) => (out[id] = round({ x: gap * 2 + mw, y: gap + i * (sh + gap), w: sw, h: sh })),
    )
  return out
}

/** Converts px → fractions of the area (for resolution-independent layouts). */
export function toRelative(rect: Rect, area: Size): Rect {
  const f = (v: number, d: number) => (d > 0 ? Number((v / d).toFixed(4)) : 0)
  return { x: f(rect.x, area.w), y: f(rect.y, area.h), w: f(rect.w, area.w), h: f(rect.h, area.h) }
}

export function fromRelative(rel: Rect, area: Size): Rect {
  return {
    x: Math.round(rel.x * area.w),
    y: Math.round(rel.y * area.h),
    w: Math.round(rel.w * area.w),
    h: Math.round(rel.h * area.h),
  }
}

export type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

/** Applies a pointer delta to a rect for a given resize edge, respecting a minimum size. */
export function resizeRect(start: Rect, edge: ResizeEdge, dx: number, dy: number, min: Size): Rect {
  let { x, y, w, h } = start
  if (edge.includes('e')) w = Math.max(min.w, start.w + dx)
  if (edge.includes('s')) h = Math.max(min.h, start.h + dy)
  if (edge.includes('w')) {
    w = Math.max(min.w, start.w - dx)
    x = start.x + (start.w - w)
  }
  if (edge.includes('n')) {
    h = Math.max(min.h, start.h - dy)
    y = start.y + (start.h - h)
  }
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }
}
