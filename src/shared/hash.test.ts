import { describe, expect, it } from 'vitest'
import { digestAll, digestHex, formatBytes } from './hash'

describe('hash', () => {
  it('computes known SHA-256 vectors', async () => {
    expect(await digestHex('SHA-256', '')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
    expect(await digestHex('SHA-256', 'abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  it('computes all algorithms', async () => {
    const all = await digestAll('abc')
    expect(all['SHA-1']).toBe('a9993e364706816aba3e25717850c26c9cd0d89d')
    expect(Object.keys(all)).toEqual(['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'])
  })

  it('formats byte sizes', () => {
    expect(formatBytes(512, 'en')).toBe('512 B')
    expect(formatBytes(1536, 'en')).toBe('1.5 KB')
  })
})

import { md5 } from './md5'
describe('md5', () => {
  it('matches RFC 1321 vectors', () => {
    expect(md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72')
    expect(md5('a'.repeat(1000))).toBe('cabe45dcc9ae5b66ba86600cca6b8ba8')
  })
})
