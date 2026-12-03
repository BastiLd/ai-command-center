import { describe, expect, it } from 'vitest'
import { createApp } from './app'
import { DEFAULT_ALLOWED_HOSTS } from './config'
import { migrate, openDb } from './db'
import { silentLogger } from './logger'
import { createToolRunner } from './tools/runner'
import { Vault } from './vault/vault'

function setup() {
  const db = openDb(':memory:')
  migrate(db)
  const vault = new Vault(db, Buffer.alloc(32, 2))
  const app = createApp({
    config: {
      allowedHosts: [...DEFAULT_ALLOWED_HOSTS, 'box.tail.ts.net'],
      staticDir: '/nonexistent',
    },
    db,
    logger: silentLogger,
    version: 't',
    startedAt: Date.now(),
    shutdownToken: 'x',
    getRemoteAddress: () => '127.0.0.1',
    onShutdown: () => {},
    vault,
    runner: createToolRunner({ db, vault, logger: silentLogger, version: 't' }),
    auth: { setupToken: 'ABCD1234' },
  })
  const req = (path: string, host = 'localhost:8420', init: RequestInit = {}) => {
    const headers = new Headers(init.headers)
    headers.set('host', host)
    headers.set('x-acc-request', '1')
    return app.request(`http://${host}${path}`, { ...init, headers })
  }
  return { db, req }
}

describe('passkey auth guard', () => {
  it('is open on localhost but closed remotely while no passkey exists', async () => {
    const { req } = setup()
    expect((await req('/api/tools/status')).status).toBe(200)
    const remote = await req('/api/tools/status', 'box.tail.ts.net')
    expect(remote.status).toBe(401)
    expect(((await remote.json()) as { error: { code: string } }).error.code).toBe('setup_required')
    expect((await req('/api/health', 'box.tail.ts.net')).status).toBe(200)
  })

  it('requires the setup code for the first registration', async () => {
    const { req } = setup()
    const bad = await req('/api/auth/register/options', 'localhost:8420', {
      method: 'POST',
      body: JSON.stringify({ setupToken: 'nope' }),
      headers: { 'content-type': 'application/json' },
    })
    expect(bad.status).toBe(403)
    const ok = await req('/api/auth/register/options', 'localhost:8420', {
      method: 'POST',
      body: JSON.stringify({ setupToken: 'ABCD1234' }),
      headers: { 'content-type': 'application/json', origin: 'http://localhost:8420' },
    })
    expect(ok.status).toBe(200)
    const j = (await ok.json()) as { options: { rp: { id: string } } }
    expect(j.options.rp.id).toBe('localhost')
  })

  it('requires a session once a passkey exists; recovery codes log in once', async () => {
    const { db, req } = setup()
    db.prepare(
      "INSERT INTO auth_credentials (id, public_key, rp_id, name) VALUES ('c1', x'00', 'localhost', 'k')",
    ).run()
    expect((await req('/api/tools/status')).status).toBe(401)
    // insert a known recovery code
    const { createHash } = await import('node:crypto')
    db.prepare('INSERT INTO auth_recovery (code_hash) VALUES (?)').run(
      createHash('sha256').update('AAAABBBBCCCC').digest('hex'),
    )
    const r = await req('/api/auth/recover', 'localhost:8420', {
      method: 'POST',
      body: JSON.stringify({ code: 'aaaa-bbbb-cccc' }),
      headers: { 'content-type': 'application/json' },
    })
    expect(r.status).toBe(200)
    const cookie = r.headers.get('set-cookie')!.split(';')[0]!
    expect((await req('/api/tools/status', 'localhost:8420', { headers: { cookie } })).status).toBe(
      200,
    )
    const again = await req('/api/auth/recover', 'localhost:8420', {
      method: 'POST',
      body: JSON.stringify({ code: 'AAAA-BBBB-CCCC' }),
      headers: { 'content-type': 'application/json' },
    })
    expect(again.status).toBe(401)
    const status = (await (
      await req('/api/auth/status', 'localhost:8420', { headers: { cookie } })
    ).json()) as { authenticated: boolean }
    expect(status.authenticated).toBe(true)
  })
})
