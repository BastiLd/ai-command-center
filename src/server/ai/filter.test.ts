import { describe, expect, it } from 'vitest'
import { applyFilter, emptyMap, reverseDeep, reverseFilter } from './filter'

describe('AI data filter', () => {
  const text =
    'Mail von max@example.org, Tel +43 660 1234567, Server 192.168.1.10 und mail.example.org, Datei app.js'

  it('technical keeps indicators but removes personal data', () => {
    const out = applyFilter(text, 'technical', emptyMap())
    expect(out).not.toContain('max@example.org')
    expect(out).not.toContain('1234567')
    expect(out).toContain('192.168.1.10')
    expect(out).toContain('mail.example.org')
  })

  it('pseudonymizes consistently and reverses', () => {
    const map = emptyMap()
    const out = applyFilter(text, 'pseudonymized', map)
    expect(out).toContain('<IP_1>')
    expect(out).toContain('<DOMAIN_1>')
    expect(out).toContain('app.js')
    expect(applyFilter('again mail.example.org', 'pseudonymized', map)).toBe('again <DOMAIN_1>')
    expect(reverseFilter('look at <IP_1>', map)).toBe('look at 192.168.1.10')
    expect(reverseDeep({ input: '<DOMAIN_1>' }, map)).toEqual({ input: 'mail.example.org' })
  })

  it('all passes everything through', () => {
    expect(applyFilter(text, 'all', emptyMap())).toBe(text)
  })
})
