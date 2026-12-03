import { describe, expect, it } from 'vitest'
import { sunPosition, sunTimes } from './sun'

describe('sun', () => {
  it('is high in the south at local noon in Vienna in June', () => {
    const p = sunPosition(new Date('2026-06-21T11:05:00Z'), 48.21, 16.37)
    expect(p.altitude).toBeGreaterThan(60)
    expect(p.altitude).toBeLessThan(67)
    expect(p.azimuth).toBeGreaterThan(165)
    expect(p.azimuth).toBeLessThan(195)
    expect(p.shadowAzimuth).toBeLessThan(20) // shadow points (roughly) north
  })

  it('is below the horizon at midnight', () => {
    expect(sunPosition(new Date('2026-06-21T22:00:00Z'), 48.21, 16.37).shadowRatio).toBeNull()
  })

  it('finds sunrise and sunset', () => {
    const t = sunTimes(new Date('2026-03-20T12:00:00Z'), 0, 0)
    expect(t.rise).not.toBeNull()
    expect(t.set).not.toBeNull()
  })
})
