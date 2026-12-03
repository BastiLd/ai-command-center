import { timingSafeEqual } from 'node:crypto'
import type { Context } from 'hono'
import { Hono } from 'hono'
import type { SystemInfoResponse } from '@/shared/api'
import { apiError } from '../errors'

export interface SystemDeps {
  version: string
  startedAt: number
  shutdownToken: string
  getRemoteAddress: (c: Context) => string | undefined
  onShutdown: () => void
}

export function isLoopback(addr: string | undefined): boolean {
  if (!addr) return false
  const a = addr.toLowerCase()
  return a === '::1' || a.startsWith('127.') || a.startsWith('::ffff:127.')
}

function tokenMatches(given: string | undefined, expected: string): boolean {
  if (!given || !expected) return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function systemRoutes(deps: SystemDeps) {
  return new Hono()
    .get('/info', (c) =>
      c.json<SystemInfoResponse>({
        version: deps.version,
        node: process.version,
        platform: `${process.platform}-${process.arch}`,
        uptimeSec: Math.round((Date.now() - deps.startedAt) / 1000),
      }),
    )
    .post('/shutdown', (c) => {
      if (!isLoopback(deps.getRemoteAddress(c))) {
        return apiError(c, 403, 'not_loopback', 'Shutdown is only allowed from this machine')
      }
      if (!tokenMatches(c.req.header('x-acc-shutdown-token'), deps.shutdownToken)) {
        return apiError(c, 403, 'bad_token', 'Invalid shutdown token')
      }
      setTimeout(deps.onShutdown, 50)
      return c.json({ status: 'shutting_down' }, 202)
    })
}
