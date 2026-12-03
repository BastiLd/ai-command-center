import { describe, expect, it } from 'vitest'
import {
  b64decode,
  b64encode,
  decodeJwt,
  hexDecode,
  hexEncode,
  subnet,
  timestampInfo,
} from './convert'

describe('toolbox', () => {
  it('base64 / hex round trips with unicode', () => {
    expect(b64decode(b64encode('Grüße ✓'))).toBe('Grüße ✓')
    expect(b64decode('aGVsbG8')).toBe('hello')
    expect(hexEncode('AB')).toBe('41 42')
    expect(hexDecode('0x41 42')).toBe('AB')
  })

  it('decodes JWTs', () => {
    const tok = `${b64encode('{"alg":"HS256"}')}.${b64encode('{"sub":"1","exp":1}')}.sig`
    const j = decodeJwt(tok)
    expect(j.header).toEqual({ alg: 'HS256' })
    expect(j.expired).toBe(true)
  })

  it('computes subnets', () => {
    expect(subnet('192.168.1.77/24')).toMatchObject({
      network: '192.168.1.0',
      broadcast: '192.168.1.255',
      hosts: 254,
      private: true,
      first: '192.168.1.1',
    })
    expect(subnet('8.8.8.8/32')).toMatchObject({ hosts: 1, private: false })
    expect(() => subnet('1.2.3.4/40')).toThrow()
  })

  it('converts timestamps', () => {
    expect(timestampInfo('1700000000').iso).toBe('2023-11-14T22:13:20.000Z')
  })
})
