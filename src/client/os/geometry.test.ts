import { describe, expect, it } from 'vitest'
import {
  clampRect,
  detectSnapZone,
  fromRelative,
  magnet,
  resizeRect,
  tileRects,
  toRelative,
  zoneRect,
} from './geometry'

const area = { w: 1000, h: 600 }

describe('geometry', () => {
  it('computes snap zone rectangles with gaps', () => {
    expect(zoneRect('maximize', area, 8)).toEqual({ x: 8, y: 8, w: 984, h: 584 })
    expect(zoneRect('left', area, 8)).toEqual({ x: 8, y: 8, w: 488, h: 584 })
    expect(zoneRect('right', area, 8)).toEqual({ x: 504, y: 8, w: 488, h: 584 })
    expect(zoneRect('bottom-right', area, 8)).toEqual({ x: 504, y: 304, w: 488, h: 288 })
  })

  it('detects snap zones at edges and corners', () => {
    expect(detectSnapZone(500, 300, area)).toBeNull()
    expect(detectSnapZone(2, 300, area)).toBe('left')
    expect(detectSnapZone(998, 300, area)).toBe('right')
    expect(detectSnapZone(500, 2, area)).toBe('maximize')
    expect(detectSnapZone(2, 10, area)).toBe('top-left')
    expect(detectSnapZone(998, 590, area)).toBe('bottom-right')
  })

  it('clamps windows into reach', () => {
    const r = clampRect({ x: -900, y: -50, w: 400, h: 300 }, area)
    expect(r.x).toBe(64 - 400)
    expect(r.y).toBe(0)
    expect(clampRect({ x: 5000, y: 5000, w: 2000, h: 2000 }, area)).toEqual({
      x: 936,
      y: 568,
      w: 1000,
      h: 600,
    })
  })

  it('pulls edges magnetically', () => {
    expect(magnet({ x: 13, y: 300, w: 200, h: 100 }, [], area)).toMatchObject({ x: 8 })
    const other = { x: 100, y: 100, w: 200, h: 200 }
    expect(magnet({ x: 314, y: 104, w: 100, h: 100 }, [other], area)).toMatchObject({
      x: 308,
      y: 100,
    })
  })

  it('tiles in master-stack, grid and columns', () => {
    const ms = tileRects(['a', 'b', 'c'], area, 'master-stack', 8)
    expect(ms.a!.x).toBe(8)
    expect(ms.b!.x).toBe(ms.c!.x)
    expect(ms.b!.y).toBeLessThan(ms.c!.y)
    const grid = tileRects(['a', 'b', 'c', 'd'], area, 'grid', 8)
    expect(grid.d).toEqual({ x: 504, y: 304, w: 488, h: 288 })
    const cols = tileRects(['a', 'b'], area, 'columns', 8)
    expect(cols.a!.w).toBe(cols.b!.w)
    expect(tileRects(['solo'], area).solo).toEqual({ x: 8, y: 8, w: 984, h: 584 })
  })

  it('round-trips relative coordinates', () => {
    const r = { x: 100, y: 60, w: 500, h: 300 }
    expect(fromRelative(toRelative(r, area), area)).toEqual(r)
    expect(fromRelative(toRelative(r, area), { w: 2000, h: 1200 })).toEqual({
      x: 200,
      y: 120,
      w: 1000,
      h: 600,
    })
  })

  it('resizes from any edge with minimum size', () => {
    const s = { x: 100, y: 100, w: 400, h: 300 }
    expect(resizeRect(s, 'se', 50, 20, { w: 200, h: 100 })).toEqual({
      x: 100,
      y: 100,
      w: 450,
      h: 320,
    })
    expect(resizeRect(s, 'nw', 300, 300, { w: 200, h: 100 })).toEqual({
      x: 300,
      y: 300,
      w: 200,
      h: 100,
    })
  })
})
