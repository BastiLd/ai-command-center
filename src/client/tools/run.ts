import { useCallback, useEffect, useRef, useState } from 'react'
import { ADAPTERS, AdapterError, type AdapterCtx } from '@/shared/adapters'
import { getProvider, type ProviderStatus, type ToolResult } from '@/shared/providers'
import { api, ApiError } from '@/client/lib/api'
import { EDITION } from '@/client/lib/edition'

export class ToolCallError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 0,
  ) {
    super(message)
  }
}

/** Lite edition: run a browser-capable operation directly (no keys, no backend). */
async function runInBrowser(
  provider: string,
  op: string,
  input: string,
  params: Record<string, unknown>,
): Promise<ToolResult> {
  const meta = getProvider(provider)
  const adapter = ADAPTERS[provider]?.[op]
  if (!meta?.ops[op]?.browser || !adapter)
    throw new ToolCallError('needs_backend', 'Only available in the full edition')
  const fetchRaw = (url: string, init?: RequestInit) =>
    fetch(url, { ...init, signal: AbortSignal.timeout(20_000) })
  const ctx: AdapterCtx = {
    params,
    fetchRaw,
    async fetchText(url, init) {
      const r = await fetchRaw(url, init)
      if (!r.ok) throw new AdapterError('upstream', `HTTP ${r.status}`, 502)
      return r.text()
    },
    async fetchJson<T>(url: string, init?: RequestInit) {
      const r = await fetchRaw(url, init)
      if (r.status === 404) throw new AdapterError('not_found', 'Not found', 404)
      if (r.status === 429) throw new AdapterError('rate_limited', 'Rate limited', 429)
      if (!r.ok) throw new AdapterError('upstream', `HTTP ${r.status}`, 502)
      return (await r.json()) as T
    },
  }
  try {
    const data = await adapter(input.trim(), ctx)
    return { provider, op, input, data, cached: false, fetchedAt: new Date().toISOString() }
  } catch (e) {
    if (e instanceof AdapterError) throw new ToolCallError(e.code, e.message, e.status)
    throw new ToolCallError('upstream', (e as Error).message)
  }
}

export async function runTool<T = unknown>(
  provider: string,
  op: string,
  input: string,
  params: Record<string, unknown> = {},
): Promise<ToolResult<T>> {
  if (EDITION === 'lite') return (await runInBrowser(provider, op, input, params)) as ToolResult<T>
  try {
    return await api<ToolResult<T>>(`/tools/${provider}/${op}`, {
      method: 'POST',
      body: JSON.stringify({ input, params }),
    })
  } catch (e) {
    if (e instanceof ApiError) throw new ToolCallError(e.code, e.message, e.status)
    throw new ToolCallError('network', (e as Error).message)
  }
}

/** True if the operation can run in this edition. */
export function toolAvailable(provider: string, op: string): boolean {
  return EDITION === 'full' || !!getProvider(provider)?.ops[op]?.browser
}

export type ToolState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; result: ToolResult<T> }
  | { status: 'error'; error: ToolCallError }

/** Runs a tool whenever `input` changes (if non-empty); `run()` re-runs (optionally fresh). */
export function useTool<T = unknown>(
  provider: string,
  op: string,
  input: string | undefined,
  params?: Record<string, unknown>,
  auto = true,
) {
  const [state, setState] = useState<ToolState<T>>({ status: 'idle' })
  const seq = useRef(0)
  const paramsKey = JSON.stringify(params ?? {})

  const run = useCallback(
    async (fresh = false) => {
      if (!input) return
      const my = ++seq.current
      setState({ status: 'loading' })
      try {
        const result = await runTool<T>(provider, op, input, {
          ...JSON.parse(paramsKey),
          ...(fresh ? { fresh: true } : {}),
        })
        if (my === seq.current) setState({ status: 'done', result })
      } catch (e) {
        if (my === seq.current)
          setState({
            status: 'error',
            error: e instanceof ToolCallError ? e : new ToolCallError('error', String(e)),
          })
      }
    },
    [provider, op, input, paramsKey],
  )

  useEffect(() => {
    if (!auto || !input || !toolAvailable(provider, op)) return
    void Promise.resolve().then(() => run())
  }, [auto, input, provider, op, run])

  return { state, run }
}

export async function fetchProviderStatus(): Promise<ProviderStatus[]> {
  if (EDITION === 'lite') return []
  return api<ProviderStatus[]>('/tools/status')
}
