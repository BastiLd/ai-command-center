import { describe, expect, it } from 'vitest'
import { APPS } from '@/client/registry'
import de from './locales/de.json'
import en from './locales/en.json'

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
  )
}

function lookup(obj: object, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj)
}

describe('i18n', () => {
  it('de and en have identical keys', () => {
    expect(keys(en).sort()).toEqual(keys(de).sort())
  })

  it('no empty strings', () => {
    for (const k of keys(de)) expect(lookup(de, k), `de:${k}`).not.toBe('')
    for (const k of keys(en)) expect(lookup(en, k), `en:${k}`).not.toBe('')
  })

  it.each(APPS.map((a) => [a.id, a] as const))('manifest %s finds its keys', (_id, app) => {
    for (const locale of [de, en]) {
      expect(typeof lookup(locale, app.titleKey)).toBe('string')
      expect(typeof lookup(locale, app.descriptionKey)).toBe('string')
    }
  })
})
