import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { apiError } from '../errors'
import {
  NetError,
  checkPorts,
  nmap,
  nmapAvailable,
  ping,
  wakeOnLan,
  type NmapProfile,
} from '../tools/net'
import { ToolError, type ToolRunner } from '../tools/runner'
import type { Vault } from '../vault/vault'

const RunBody = z.object({
  input: z.string().min(1).max(2048),
  params: z.record(z.string(), z.unknown()).optional(),
})

export function toolRoutes(runner: ToolRunner) {
  return new Hono()
    .get('/status', (c) => c.json(runner.status()))
    .post('/:provider/:op', async (c) => {
      const body = RunBody.safeParse(await c.req.json().catch(() => null))
      if (!body.success) return apiError(c, 400, 'bad_request', 'Expected { input, params? }')
      try {
        return c.json(
          await runner.run(
            c.req.param('provider'),
            c.req.param('op'),
            body.data.input,
            body.data.params ?? {},
          ),
        )
      } catch (err) {
        if (err instanceof ToolError) return apiError(c, err.status as 400, err.code, err.message)
        throw err
      }
    })
}

const KEY_NAME = /^[a-z0-9_-]{2,40}$/

export function keyRoutes(
  vault: Vault,
  onAudit?: (action: string, detail: Record<string, unknown>) => void,
) {
  return new Hono()
    .get('/', (c) => c.json(vault.list()))
    .put('/:name', async (c) => {
      const name = c.req.param('name')
      if (!KEY_NAME.test(name)) return apiError(c, 400, 'bad_name', 'Invalid key name')
      const body = z
        .object({ value: z.string().min(1).max(4096) })
        .safeParse(await c.req.json().catch(() => null))
      if (!body.success) return apiError(c, 400, 'bad_request', 'Expected { value }')
      vault.set(name, body.data.value.trim())
      onAudit?.('key.set', { name })
      return c.json({ ok: true })
    })
    .delete('/:name', (c) => {
      const name = c.req.param('name')
      if (!KEY_NAME.test(name)) return apiError(c, 400, 'bad_name', 'Invalid key name')
      const ok = vault.delete(name)
      if (ok) onAudit?.('key.delete', { name })
      return c.json({ ok })
    })
}

function netError(c: Context, err: unknown) {
  if (err instanceof NetError) return apiError(c, 400, err.code, err.message)
  throw err
}

export function netRoutes(onAudit?: (action: string, detail: Record<string, unknown>) => void) {
  const log = (action: string, host: string) => onAudit?.(action, { host })
  return new Hono()
    .get('/capabilities', (c) => c.json({ nmap: !!nmapAvailable(), platform: process.platform }))
    .post('/ping', async (c) => {
      const b = z
        .object({ host: z.string(), count: z.number().optional() })
        .safeParse(await c.req.json().catch(() => null))
      if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { host }')
      try {
        log('net.ping', b.data.host)
        return c.json(await ping(b.data.host, b.data.count))
      } catch (e) {
        return netError(c, e)
      }
    })
    .post('/ports', async (c) => {
      const b = z
        .object({ host: z.string(), ports: z.array(z.number()).min(1).max(64) })
        .safeParse(await c.req.json().catch(() => null))
      if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { host, ports[] }')
      try {
        log('net.ports', b.data.host)
        return c.json(await checkPorts(b.data.host, b.data.ports))
      } catch (e) {
        return netError(c, e)
      }
    })
    .post('/wol', async (c) => {
      const b = z
        .object({ mac: z.string(), broadcast: z.string().optional() })
        .safeParse(await c.req.json().catch(() => null))
      if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { mac }')
      try {
        log('net.wol', b.data.mac)
        return c.json(await wakeOnLan(b.data.mac, b.data.broadcast))
      } catch (e) {
        return netError(c, e)
      }
    })
    .post('/nmap', async (c) => {
      const b = z
        .object({ host: z.string(), profile: z.enum(['quick', 'standard', 'ping']).optional() })
        .safeParse(await c.req.json().catch(() => null))
      if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { host, profile? }')
      try {
        log('net.nmap', b.data.host)
        return c.json(await nmap(b.data.host, (b.data.profile ?? 'quick') as NmapProfile))
      } catch (e) {
        return netError(c, e)
      }
    })
}
