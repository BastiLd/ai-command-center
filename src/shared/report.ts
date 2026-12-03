/** Case report as Markdown (export / print). Pure function – unit-tested. */
export interface CaseItem {
  id: number
  kind: 'note' | 'indicator' | 'result'
  title: string
  content: unknown
  created_at: string
}

export interface CaseData {
  id: number
  title: string
  description: string
  status: string
  created_at: string
  updated_at: string
  items: CaseItem[]
}

const fence = (s: string) => '```\n' + s.replace(/```/g, '``\u200b`') + '\n```'

function flatten(v: unknown, prefix = ''): string[] {
  if (v === null || v === undefined) return []
  if (typeof v !== 'object') return [`${prefix}${String(v)}`]
  if (Array.isArray(v))
    return v.length && v.every((x) => typeof x !== 'object')
      ? [`${prefix}${v.join(', ')}`]
      : v.flatMap((x, i) => flatten(x, `${prefix}[${i}] `))
  return Object.entries(v).flatMap(([k, x]) =>
    typeof x === 'object' && x !== null && !Array.isArray(x)
      ? flatten(x, `${prefix}${k}.`)
      : flatten(x, `${prefix}${k}: `),
  )
}

export function caseToMarkdown(
  c: CaseData,
  labels = {
    indicators: 'Indikatoren',
    notes: 'Notizen',
    results: 'Ergebnisse',
    status: 'Status',
    created: 'Angelegt',
    updated: 'Aktualisiert',
  },
): string {
  const by = (k: CaseItem['kind']) => c.items.filter((i) => i.kind === k)
  const out: string[] = [
    `# ${c.title}`,
    '',
    `- ${labels.status}: ${c.status}`,
    `- ${labels.created}: ${c.created_at.slice(0, 16).replace('T', ' ')}`,
    `- ${labels.updated}: ${c.updated_at.slice(0, 16).replace('T', ' ')}`,
    '',
  ]
  if (c.description.trim()) out.push(c.description.trim(), '')
  if (by('indicator').length) {
    out.push(`## ${labels.indicators}`, '', '| # | Typ | Wert |', '|---|---|---|')
    by('indicator').forEach((i, n) => {
      const o = (i.content ?? {}) as { kind?: string; value?: string }
      out.push(
        `| ${n + 1} | ${o.kind ?? '–'} | \`${String(o.value ?? i.title).replace(/\|/g, '\\|')}\` |`,
      )
    })
    out.push('')
  }
  if (by('note').length) {
    out.push(`## ${labels.notes}`, '')
    for (const i of by('note'))
      out.push(
        `### ${i.title} (${i.created_at.slice(0, 16).replace('T', ' ')})`,
        '',
        String((i.content as { text?: string })?.text ?? ''),
        '',
      )
  }
  if (by('result').length) {
    out.push(`## ${labels.results}`, '')
    for (const i of by('result'))
      out.push(`### ${i.title}`, '', fence(flatten(i.content).join('\n').slice(0, 20_000)), '')
  }
  return out.join('\n').trimEnd() + '\n'
}
