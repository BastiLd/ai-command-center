import { beforeEach, describe, expect, it } from 'vitest'
import { useLayouts, validateLayout } from './layouts'
import { useWindows, visibleRects } from './windows'

beforeEach(() => {
  useWindows.setState({
    windows: [],
    focusOrder: [],
    active: 0,
    area: { w: 1200, h: 700 },
    workspaces: Array.from({ length: 4 }, () => ({
      tiling: false,
      layout: 'master-stack' as const,
    })),
    hydrated: true,
  })
})

describe('window store', () => {
  it('opens, focuses, minimizes and restores', () => {
    const s = useWindows.getState()
    const a = s.open('hash')!
    const b = s.open('hash')!
    expect(a).not.toBe(b)
    expect(useWindows.getState().focusOrder.at(-1)).toBe(b)
    s.minimize(b)
    expect(useWindows.getState().focusOrder.at(-1)).toBe(a)
    s.restore(b)
    expect(useWindows.getState().windows.find((w) => w.id === b)?.minimized).toBe(false)
    expect(useWindows.getState().focusOrder.at(-1)).toBe(b)
  })

  it('keeps singletons single and ignores unknown apps', () => {
    const s = useWindows.getState()
    expect(s.open('settings')).toBe(s.open('settings'))
    expect(s.open('does-not-exist')).toBeUndefined()
  })

  it('snaps, maximizes and keeps the normal rect', () => {
    const s = useWindows.getState()
    const id = s.open('hash')!
    const before = useWindows.getState().windows[0]!.rect
    s.snapTo(id, 'left')
    expect(visibleRects(useWindows.getState(), 0)[id]).toMatchObject({ x: 8, y: 8 })
    s.toggleMaximize(id)
    expect(useWindows.getState().windows[0]!.snap).toBe('maximize')
    s.toggleMaximize(id)
    expect(useWindows.getState().windows[0]!.snap).toBeNull()
    expect(useWindows.getState().windows[0]!.rect).toEqual(before)
  })

  it('tiles per workspace and moves windows between workspaces', () => {
    const s = useWindows.getState()
    const a = s.open('hash')!
    const b = s.open('about')!
    s.toggleTiling()
    const rects = visibleRects(useWindows.getState(), 0)
    expect(rects[a]!.x).toBe(8)
    expect(rects[b]!.x).toBeGreaterThan(rects[a]!.x)
    s.moveToWorkspace(b, 2)
    expect(Object.keys(visibleRects(useWindows.getState(), 0))).toEqual([a])
    expect(useWindows.getState().workspaces[2]!.tiling).toBe(false)
  })
})

describe('layouts', () => {
  it('saves and re-applies the current workspace', () => {
    const s = useWindows.getState()
    s.open('hash', { rect: { x: 120, y: 70, w: 600, h: 350 } })
    s.open('about')
    const layout = useLayouts.getState().saveCurrent('Test')
    expect(layout.windows).toHaveLength(2)
    expect(layout.windows[0]!.rel).toEqual({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 })
    s.closeWorkspace()
    expect(useWindows.getState().windows).toHaveLength(0)
    expect(useLayouts.getState().apply(layout.id)).toBe(true)
    expect(useWindows.getState().windows.map((w) => w.appId)).toEqual(['hash', 'about'])
  })

  it('validates imported layouts', () => {
    expect(validateLayout({ nope: true })).toBeNull()
    const ok = validateLayout({
      version: 1,
      name: 'x',
      windows: [{ appId: 'hash', rel: { x: 0, y: 0, w: 1, h: 1 } }, { bad: 1 }],
    })
    expect(ok?.windows).toHaveLength(1)
    const n = useLayouts
      .getState()
      .importJson(JSON.stringify([{ version: 1, name: 'a', windows: [] }]))
    expect(n).toBe(1)
  })
})
