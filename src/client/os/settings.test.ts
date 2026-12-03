import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { parseSettings, SETTINGS_KEY } from './settings-schema'

const bootSource = readFileSync(join(process.cwd(), 'public', 'theme-boot.js'), 'utf8')

function runBoot(stored: string | null, reduceMotion = false) {
  const root = document.documentElement
  root.removeAttribute('data-theme')
  root.removeAttribute('data-motion')
  root.removeAttribute('lang')
  if (stored === null) localStorage.removeItem(SETTINGS_KEY)
  else localStorage.setItem(SETTINGS_KEY, stored)
  window.matchMedia = ((q: string) => ({
    matches: reduceMotion && q.includes('reduce'),
  })) as unknown as typeof window.matchMedia
  new Function(bootSource)()
  return { theme: root.dataset.theme, motion: root.dataset.motion, lang: root.lang }
}

const cases: [string, string | null, boolean][] = [
  ['nothing stored', null, false],
  ['nothing stored, reduced motion', null, true],
  ['valid values', '{"theme":"daylight","locale":"en","motion":"full"}', false],
  ['valid motion beats reduced motion', '{"motion":"full"}', true],
  ['invalid values', '{"theme":"nope","locale":"fr","motion":"max"}', false],
  ['invalid JSON', '{oops', true],
  ['prototype key as theme', '{"theme":"toString"}', false],
]

describe('settings parsing', () => {
  beforeEach(() => localStorage.clear())

  it.each(cases)('boot script and store agree: %s', (_name, stored, reduce) => {
    const boot = runBoot(stored, reduce)
    const parsed = parseSettings(stored, reduce)
    expect(boot).toEqual({ theme: parsed.theme, motion: parsed.motion, lang: parsed.locale })
  })

  it('defaults to graphite / de / subtle', () => {
    expect(parseSettings(null)).toMatchObject({ theme: 'graphite', locale: 'de', motion: 'subtle' })
  })
})

describe('settings store', () => {
  it('persists only theme, locale and motion', async () => {
    const { useSettings } = await import('./settings')
    useSettings.getState().setTheme('terminal')
    useSettings.getState().setPresentation(true)
    useSettings.getState().setMotion('off')
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({
      theme: 'terminal',
      locale: 'de',
      motion: 'off',
    })
    expect(document.documentElement.dataset.theme).toBe('terminal')
    expect(document.documentElement.dataset.presentation).toBe('on')
  })
})
