import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createApp, type AppDeps } from './app'
import { DEFAULT_ALLOWED_HOSTS } from './config'
import { migrate, openDb } from './db'
import { silentLogger } from './logger'
import { hostname } from './middleware/security'
import { isLoopback } from './routes/system'
import { createToolRunner } from './tools/runner'
import { Vault } from './vault/vault'

function setup(overrides: Partial<AppDeps> = {}) {
  const staticDir = mkdtempSync(join(tmpdir(), 'acc-static-'))
  writeFileSync(join(staticDir, 'index.html'), '<!doctype html><title>acc</title>')
  mkdirSync(join(staticDir, 'assets'))
  writeFileSync(join(staticDir, 'assets', 'app-abc123.js'), 'console.log(1)')
  const db = openDb(':memory:')
  migrate(db)
  const onShutdown = vi.fn()
  const vault = new Vault(db, Buffer.alloc(32, 7))
  const runner = createToolRunner({ db, vault, logger: silentLogger, version: 't' })
  const app = createApp({
    vault,
    runner,
    config: { allowedHosts: [...DEFAULT_ALLOWED_HOSTS, 'box.example.ts.net'], staticDir },
    db,
    logger: silentLogger,
    version: '1.2.3',
    startedAt: Date.now() - 5000,
    shutdownToken: 'secret-token',
    getRemoteAddress: () => '127.0.0.1',
    onShutdown,
    ...overrides,
  })
  const req = (path: string, init: RequestInit = {}, host = 'localhost:8420') => {
    const headers = new Headers(init.headers)
    if (!headers.has('host')) headers.set('host', host)
    return app.request(`http://${host}${path}`, { ...init, headers })
  }
  return { app, req, onShutdown }
}

describe('server app', () => {
  it('GET /api/health', async () => {
    const { req } = setup()
    const res = await req('/api/health')
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, unknown>
    expect(body).toMatchObject({ status: 'ok', version: '1.2.3', edition: 'full' })
    expect(typeof body.time).toBe('string')
  })

  it('GET /api/system/info', async () => {
    const { req } = setup()
    const body = (await (await req('/api/system/info')).json()) as Record<string, unknown>
    expect(body.version).toBe('1.2.3')
    expect(body.node).toBe(process.version)
    expect(body.uptimeSec).toBeGreaterThanOrEqual(5)
  })

  it('sets security headers', async () => {
    const { req } = setup()
    const res = await req('/api/health')
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin')
  })

  it('rejects unknown hosts (DNS rebinding)', async () => {
    const { req } = setup()
    expect((await req('/api/health', {}, 'evil.example:8420')).status).toBe(403)
    expect((await req('/api/health', {}, 'box.example.ts.net')).status).toBe(200)
    expect((await req('/api/health', {}, '[::1]:8420')).status).toBe(200)
  })

  it('enforces CSRF rules on POST', async () => {
    const { req } = setup()
    const noHeader = await req('/api/system/shutdown', { method: 'POST' })
    expect(noHeader.status).toBe(403)
    const badOrigin = await req('/api/system/shutdown', {
      method: 'POST',
      headers: { 'x-acc-request': '1', origin: 'https://evil.example' },
    })
    expect(((await badOrigin.json()) as { error: { code: string } }).error.code).toBe(
      'origin_not_allowed',
    )
  })

  it('shutdown needs loopback + token', async () => {
    const remote = setup({ getRemoteAddress: () => '192.168.1.20' })
    const h = { 'x-acc-request': '1', 'x-acc-shutdown-token': 'secret-token' }
    expect((await remote.req('/api/system/shutdown', { method: 'POST', headers: h })).status).toBe(
      403,
    )

    const local = setup()
    const wrong = await local.req('/api/system/shutdown', {
      method: 'POST',
      headers: { ...h, 'x-acc-shutdown-token': 'nope' },
    })
    expect(wrong.status).toBe(403)
    const ok = await local.req('/api/system/shutdown', { method: 'POST', headers: h })
    expect(ok.status).toBe(202)
    await new Promise((r) => setTimeout(r, 80))
    expect(local.onShutdown).toHaveBeenCalledOnce()
  })

  it('returns the error format for unknown API paths', async () => {
    const { req } = setup()
    const res = await req('/api/nope')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      error: { code: 'not_found', message: 'Unknown API endpoint' },
    })
  })

  it('serves the SPA with cache rules and blocks traversal', async () => {
    const { req } = setup()
    const index = await req('/some/deep/route')
    expect(index.status).toBe(200)
    expect(index.headers.get('cache-control')).toBe('no-cache')
    expect(await index.text()).toContain('<title>acc</title>')

    const asset = await req('/assets/app-abc123.js')
    expect(asset.headers.get('cache-control')).toContain('immutable')
    expect(asset.headers.get('content-type')).toContain('text/javascript')

    expect((await req('/missing.png')).status).toBe(404)
    expect((await req('/..%2f..%2fpackage.json')).status).toBe(404)
  })
})

describe('helpers', () => {
  it('hostname strips ports and keeps IPv6 brackets', () => {
    expect(hostname('LocalHost:8420')).toBe('localhost')
    expect(hostname('[::1]:8420')).toBe('[::1]')
    expect(hostname('example.org')).toBe('example.org')
  })

  it('isLoopback', () => {
    expect(isLoopback('127.0.0.1')).toBe(true)
    expect(isLoopback('::1')).toBe(true)
    expect(isLoopback('::ffff:127.0.0.1')).toBe(true)
    expect(isLoopback('10.0.0.1')).toBe(false)
    expect(isLoopback(undefined)).toBe(false)
  })
})
