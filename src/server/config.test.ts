import { describe, expect, it } from 'vitest'
import { loadConfig } from './config'

describe('config', () => {
  it('uses safe defaults', () => {
    const c = loadConfig({ ACC_DATA_DIR: '/tmp/acc-test' })
    expect(c.host).toBe('127.0.0.1')
    expect(c.port).toBe(8420)
    expect(c.allowedHosts).toEqual(['localhost', '127.0.0.1', '[::1]'])
    expect(c.logLevel).toBe('info')
  })

  it('parses allowed hosts and port', () => {
    const c = loadConfig({
      ACC_DATA_DIR: '/tmp/acc-test',
      ACC_PORT: '9000',
      ACC_ALLOWED_HOSTS: ' Box.Tailnet.ts.net ,, other ',
    })
    expect(c.port).toBe(9000)
    expect(c.allowedHosts).toContain('box.tailnet.ts.net')
    expect(c.allowedHosts).toContain('other')
  })

  it('rejects invalid values', () => {
    expect(() => loadConfig({ ACC_PORT: 'abc' })).toThrow(/ACC_PORT/)
    expect(() => loadConfig({ ACC_LOG_LEVEL: 'loud' })).toThrow(/ACC_LOG_LEVEL/)
  })
})
