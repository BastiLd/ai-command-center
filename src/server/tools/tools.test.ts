import { describe, expect, it, vi } from 'vitest'
import { analyseMail, reverseName } from '@/shared/adapters'
import { migrate, openDb } from '../db'
import { silentLogger } from '../logger'
import { Vault } from '../vault/vault'
import { magicPacket, parseNmap, parsePing, validateHost } from './net'
import { createToolRunner, ToolError } from './runner'

function setup(fetchImpl: typeof fetch) {
  const db = openDb(':memory:')
  migrate(db)
  const vault = new Vault(db, Buffer.alloc(32, 1))
  const runner = createToolRunner({
    db,
    vault,
    logger: silentLogger,
    version: 't',
    fetchImpl,
    maxQueueMs: 0,
  })
  return { db, vault, runner }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('vault', () => {
  it('encrypts, lists hints and never stores plaintext', () => {
    const { db, vault } = setup(vi.fn())
    vault.set('virustotal', 'super-secret-key-1234')
    expect(vault.get('virustotal')).toBe('super-secret-key-1234')
    expect(vault.list()).toEqual([expect.objectContaining({ name: 'virustotal', hint: '…1234' })])
    const row = db.prepare('SELECT ciphertext FROM secrets').get() as { ciphertext: Uint8Array }
    expect(Buffer.from(row.ciphertext).toString('utf8')).not.toContain('secret')
    expect(vault.delete('virustotal')).toBe(true)
    expect(vault.has('virustotal')).toBe(false)
  })

  it('rejects tampering via the authenticated name', () => {
    const { db, vault } = setup(vi.fn())
    vault.set('a', 'value-aaaaaaaa')
    db.prepare("UPDATE secrets SET name = 'b' WHERE name = 'a'").run()
    expect(() => vault.get('b')).toThrow()
  })
})

describe('tool runner', () => {
  it('calls the provider, caches the result and counts usage', async () => {
    const fetchImpl = vi.fn(async () => json({ ip: '1.1.1.1', ports: [53, 443] }))
    const { runner } = setup(fetchImpl as unknown as typeof fetch)
    const a = await runner.run('internetdb', 'ip', '1.1.1.1')
    expect(a).toMatchObject({ cached: false, data: { ports: [53, 443] } })
    const b = await runner.run('internetdb', 'ip', '1.1.1.1')
    expect(b.cached).toBe(true)
    expect(fetchImpl).toHaveBeenCalledOnce()
    expect(runner.status().find((s) => s.id === 'internetdb')?.usedToday).toBe(1)
  })

  it('requires configured keys and validates input', async () => {
    const { runner, vault } = setup(
      vi.fn(async () =>
        json({ data: { id: 'x', type: 'file', attributes: {} } }),
      ) as unknown as typeof fetch,
    )
    await expect(runner.run('virustotal', 'file', 'abc')).rejects.toMatchObject({
      code: 'missing_key',
      status: 412,
    })
    vault.set('virustotal', 'k'.repeat(20))
    await expect(runner.run('virustotal', 'file', 'abc')).resolves.toMatchObject({
      data: { found: true },
    })
    await expect(runner.run('internetdb', 'ip', 'not-an-ip')).rejects.toMatchObject({
      code: 'bad_input',
    })
    await expect(runner.run('nope', 'x', 'y')).rejects.toBeInstanceOf(ToolError)
  })

  it('enforces per-minute limits', async () => {
    const { runner, vault } = setup(
      vi.fn(async () =>
        json({ data: { id: 'x', type: 'file', attributes: {} } }),
      ) as unknown as typeof fetch,
    )
    vault.set('virustotal', 'k'.repeat(20))
    for (let i = 0; i < 4; i++) await runner.run('virustotal', 'file', `h${i}`)
    await expect(runner.run('virustotal', 'file', 'h5')).rejects.toMatchObject({
      code: 'rate_limited',
    })
  })

  it('maps upstream errors', async () => {
    const { runner } = setup(
      vi.fn(async () => new Response('x', { status: 500 })) as unknown as typeof fetch,
    )
    await expect(runner.run('internetdb', 'ip', '8.8.8.8')).rejects.toMatchObject({
      code: 'upstream',
    })
  })
})

describe('adapters helpers', () => {
  it('builds reverse DNS names', () => {
    expect(reverseName('1.2.3.4')).toBe('4.3.2.1.in-addr.arpa')
    expect(reverseName('2001:db8::1')).toMatch(
      /^1\.0\.0\.0\..*\.8\.b\.d\.0\.1\.0\.0\.2\.ip6\.arpa$/,
    )
  })

  it('analyses mail security records', () => {
    const r = analyseMail({
      mx: [],
      txt: ['v=spf1 include:x ~all'],
      dmarc: ['v=DMARC1; p=none'],
      mtaSts: [],
      tlsRpt: [],
      bimi: [],
      dnssec: false,
    })
    expect(r.spfAll).toBe('~all')
    expect(r.dmarcPolicy).toBe('none')
    expect(r.findings.map((f) => f.code)).toEqual(
      expect.arrayContaining(['mx.missing', 'spf.softfail', 'dmarc.none', 'dnssec.off']),
    )
  })
})

describe('net tools', () => {
  it('validates hosts against injection', () => {
    expect(validateHost('Example.com')).toBe('example.com')
    expect(() => validateHost('-oX /tmp/x')).toThrow()
    expect(() => validateHost('a.com; rm -rf /')).toThrow()
  })

  it('parses ping output (en/de) and nmap output', () => {
    expect(
      parsePing('Reply from 1.1.1.1: bytes=32 time=12ms TTL=57\nReply ... Zeit=14ms', 4),
    ).toMatchObject({ received: 2, avgMs: 13 })
    expect(
      parseNmap(
        'PORT   STATE SERVICE VERSION\n22/tcp open  ssh     OpenSSH 9.6\n80/tcp closed http',
      ),
    ).toEqual([
      { port: 22, proto: 'tcp', state: 'open', service: 'ssh', version: 'OpenSSH 9.6' },
      { port: 80, proto: 'tcp', state: 'closed', service: 'http', version: '' },
    ])
  })

  it('builds wake-on-lan magic packets', () => {
    const p = magicPacket('00:11:22:33:44:55')
    expect(p.length).toBe(102)
    expect(p.subarray(0, 6).toString('hex')).toBe('ffffffffffff')
    expect(() => magicPacket('zz')).toThrow()
  })
})
