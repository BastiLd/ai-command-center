import { describe, expect, it } from 'vitest'
import { caseToMarkdown } from './report'

describe('case report', () => {
  it('renders indicators, notes and results', () => {
    const md = caseToMarkdown({
      id: 1,
      title: 'Phishing-Mail',
      description: 'Mail vom 3.12.',
      status: 'open',
      created_at: '2026-12-03T10:00:00Z',
      updated_at: '2026-12-03T11:00:00Z',
      items: [
        {
          id: 1,
          kind: 'indicator',
          title: 'evil.example',
          content: { kind: 'domain', value: 'evil.example' },
          created_at: '2026-12-03T10:01:00Z',
        },
        {
          id: 2,
          kind: 'note',
          title: 'Absender',
          content: { text: 'gefälscht' },
          created_at: '2026-12-03T10:02:00Z',
        },
        {
          id: 3,
          kind: 'result',
          title: 'dns.mail',
          content: { spf: null, findings: [{ code: 'spf.missing' }] },
          created_at: '2026-12-03T10:03:00Z',
        },
      ],
    })
    expect(md).toContain('# Phishing-Mail')
    expect(md).toContain('| 1 | domain | `evil.example` |')
    expect(md).toContain('gefälscht')
    expect(md).toContain('findings: [0] code: spf.missing')
  })
})
