import { Fragment, type ReactNode } from 'react'
import { ExtLink } from '@/client/tools/components'

/**
 * Minimal, safe Markdown renderer (no HTML, no dangerouslySetInnerHTML): paragraphs, headings,
 * lists, code blocks, tables, inline code, bold/italic and links.
 */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  let i = 0
  let key = 0
  while (i < lines.length) {
    const line = lines[i]!
    if (line.startsWith('```')) {
      const code: string[] = []
      i++
      while (i < lines.length && !lines[i]!.startsWith('```')) code.push(lines[i++]!)
      i++
      blocks.push(
        <pre
          key={key++}
          className="overflow-auto rounded-control bg-surface-1 p-2.5 font-mono text-xs"
        >
          {code.join('\n')}
        </pre>,
      )
      continue
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/)
    if (h) {
      blocks.push(
        <p key={key++} className="mt-1 font-semibold">
          {inline(h[2]!)}
        </p>,
      )
      i++
      continue
    }
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? '')) {
      const rows: string[][] = []
      const cells = (l: string) =>
        l
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim())
      const head = cells(line)
      i += 2
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]!)) rows.push(cells(lines[i++]!))
      blocks.push(
        <div key={key++} className="overflow-auto">
          <table className="text-left text-xs">
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} className="border-b border-line px-2 py-1 font-medium">
                    {inline(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, j) => (
                    <td key={j} className="border-b border-line-subtle px-2 py-1 align-top">
                      {inline(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line)
      const items: string[] = []
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i]!))
        items.push(lines[i++]!.replace(/^\s*([-*]|\d+\.)\s+/, ''))
      const Tag = ordered ? 'ol' : 'ul'
      blocks.push(
        <Tag key={key++} className={ordered ? 'list-decimal pl-5' : 'list-disc pl-5'}>
          {items.map((it, j) => (
            <li key={j}>{inline(it)}</li>
          ))}
        </Tag>,
      )
      continue
    }
    if (!line.trim()) {
      i++
      continue
    }
    const para: string[] = []
    while (
      i < lines.length &&
      lines[i]!.trim() &&
      !/^(```|#{1,4}\s|\s*([-*]|\d+\.)\s+)/.test(lines[i]!)
    )
      para.push(lines[i++]!)
    blocks.push(
      <p key={key++}>
        {para.map((p, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            {inline(p)}
          </Fragment>
        ))}
      </p>,
    )
  }
  return <div className="flex flex-col gap-2 break-words">{blocks}</div>
}

function inline(s: string): ReactNode[] {
  const out: ReactNode[] = []
  const re =
    /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(\[[^\]]+\]\(https?:\/\/[^)\s]+\))|(https?:\/\/[^\s)]+)/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index))
    const tok = m[0]
    if (m[1])
      out.push(
        <code key={k++} className="rounded-[4px] bg-surface-1 px-1 font-mono text-[0.92em]">
          {tok.slice(1, -1)}
        </code>,
      )
    else if (m[2]) out.push(<strong key={k++}>{tok.slice(2, -2)}</strong>)
    else if (m[3]) out.push(<em key={k++}>{tok.slice(1, -1)}</em>)
    else if (m[4]) {
      const [, label, href] = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!
      out.push(
        <ExtLink key={k++} href={href!}>
          {label}
        </ExtLink>,
      )
    } else
      out.push(
        <ExtLink key={k++} href={tok}>
          {tok}
        </ExtLink>,
      )
    last = m.index + tok.length
  }
  if (last < s.length) out.push(s.slice(last))
  return out
}
