import { Hono } from 'hono'
import type { HealthResponse } from '@/shared/api'

export function healthRoutes(version: string) {
  return new Hono().get('/', (c) =>
    c.json<HealthResponse>({
      status: 'ok',
      version,
      edition: 'full',
      time: new Date().toISOString(),
    }),
  )
}
