import type { LucideIcon } from 'lucide-react'

/** A command shown in the command palette (⌘K) and usable by the AI assistant. */
export interface Command {
  id: string
  title: string
  subtitle?: string
  group: string
  icon?: LucideIcon
  keywords?: string
  shortcut?: string
  /** higher = earlier when the query is empty */
  priority?: number
  run(): void | Promise<void>
}

export type CommandProvider = (query: string) => Command[]

const providers = new Map<string, CommandProvider>()

export function registerCommands(key: string, provider: CommandProvider): () => void {
  providers.set(key, provider)
  return () => providers.delete(key)
}

export function collectCommands(query: string): Command[] {
  const all: Command[] = []
  for (const p of providers.values()) {
    try {
      all.push(...p(query))
    } catch (err) {
      console.error('[acc] command provider failed', err)
    }
  }
  return all
}

/**
 * Fuzzy score: subsequence match over title + keywords. Higher is better, -1 = no match.
 * Consecutive characters and word starts score more.
 */
export function fuzzyScore(query: string, text: string): number {
  const q = query.trim().toLowerCase()
  if (!q) return 0
  const t = text.toLowerCase()
  const direct = t.indexOf(q)
  if (direct !== -1) return 1000 - direct * 2 - (t.length - q.length) * 0.1
  let score = 0
  let ti = 0
  let streak = 0
  for (const ch of q) {
    if (ch === ' ') continue
    const found = t.indexOf(ch, ti)
    if (found === -1) return -1
    const wordStart = found === 0 || /[\s\-_/.]/.test(t[found - 1] ?? '')
    streak = found === ti ? streak + 1 : 0
    score += 10 + streak * 5 + (wordStart ? 15 : 0) - (found - ti) * 0.5
    ti = found + 1
  }
  return score
}

export function rankCommands(commands: Command[], query: string): Command[] {
  if (!query.trim()) {
    return [...commands].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
  }
  return commands
    .map((c) => ({
      c,
      s: Math.max(
        fuzzyScore(query, c.title),
        fuzzyScore(query, `${c.keywords ?? ''} ${c.subtitle ?? ''}`) - 50,
      ),
    }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s || (b.c.priority ?? 0) - (a.c.priority ?? 0))
    .map((x) => x.c)
}
