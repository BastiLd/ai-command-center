/** Claude models offered in the UI, with first-party prices (USD per 1M tokens). */
export interface ModelInfo {
  id: string
  label: string
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
}

export const CLAUDE_MODELS: readonly ModelInfo[] = [
  {
    id: 'claude-sonnet-5-5',
    label: 'Claude Sonnet 5.5',
    input: 2,
    output: 10,
    cacheRead: 0.1,
    cacheWrite: 2.5,
  },
  {
    id: 'claude-opus-5-5',
    label: 'Claude Opus 5.5',
    input: 4,
    output: 20,
    cacheRead: 0.2,
    cacheWrite: 5,
  },
  {
    id: 'claude-haiku-5-5',
    label: 'Claude Haiku 5.5',
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
    cacheWrite: 0.125,
  },
]

export const DEFAULT_CLAUDE_MODEL = 'claude-sonnet-5-5'

export function getModel(id: string): ModelInfo | undefined {
  return CLAUDE_MODELS.find((m) => m.id === id)
}

export interface TokenUsage {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
}

export function costUsd(model: string, u: TokenUsage): number {
  const m = getModel(model)
  if (!m) return 0
  return (
    (u.input * m.input +
      u.output * m.output +
      u.cacheRead * m.cacheRead +
      u.cacheWrite * m.cacheWrite) /
    1_000_000
  )
}
