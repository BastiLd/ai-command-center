import { describe, expect, it } from 'vitest'
import { fuzzyScore, rankCommands, type Command } from './commands'
import { comboFromEvent } from './shortcuts'

const cmd = (id: string, title: string, keywords = ''): Command => ({
  id,
  title,
  group: 'g',
  keywords,
  run() {},
})

describe('commands', () => {
  it('fuzzy-matches and ranks', () => {
    expect(fuzzyScore('hsh', 'Hash-Rechner')).toBeGreaterThan(0)
    expect(fuzzyScore('xyz', 'Hash-Rechner')).toBe(-1)
    const ranked = rankCommands(
      [cmd('a', 'Über'), cmd('b', 'Hash-Rechner'), cmd('c', 'Einstellungen', 'theme')],
      'hash',
    )
    expect(ranked[0]!.id).toBe('b')
    expect(rankCommands([cmd('c', 'Einstellungen', 'theme sprache')], 'theme')).toHaveLength(1)
  })

  it('normalises key combos', () => {
    const ev = (o: Partial<KeyboardEvent>) => ({
      key: '',
      code: '',
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      metaKey: false,
      ...o,
    })
    expect(comboFromEvent(ev({ key: 'k', code: 'KeyK', ctrlKey: true }))).toBe('Ctrl+K')
    expect(comboFromEvent(ev({ key: '!', code: 'Digit1', altKey: true, shiftKey: true }))).toBe(
      'Alt+Shift+1',
    )
    expect(
      comboFromEvent(ev({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true, shiftKey: true })),
    ).toBe('Alt+Shift+ArrowLeft')
  })
})
