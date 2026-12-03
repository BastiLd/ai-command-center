import { describe, expect, it } from 'vitest'
import { APPS, appsForEdition, getApp } from './index'

describe('registry', () => {
  it('has unique kebab-case ids', () => {
    const ids = APPS.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('filters by edition', () => {
    for (const app of appsForEdition('lite')) {
      expect(app.editions).toContain('lite')
      expect(app.requires?.backend).not.toBe(true)
    }
    expect(getApp('hash')?.id).toBe('hash')
    expect(getApp('missing')).toBeUndefined()
  })
})
