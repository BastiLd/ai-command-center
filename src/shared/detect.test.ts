import { describe, expect, it } from 'vitest'
import { defang, detect, isCidr, isIPv6, normaliseMac, pick, refang } from './detect'

const kinds = (s: string) => detect(s).map((d) => d.kind)

describe('detect', () => {
  it.each([
    ['1.1.1.1', 'ipv4'],
    ['2001:db8::1', 'ipv6'],
    ['::1', 'ipv6'],
    ['10.0.0.0/8', 'cidr'],
    ['example.com', 'domain'],
    ['https://example.com/a?b=1', 'url'],
    ['me@example.org', 'email'],
    ['d41d8cd98f00b204e9800998ecf8427e', 'md5'],
    ['da39a3ee5e6b4b0d3255bfef95601890afd80709', 'sha1'],
    ['e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'sha256'],
    ['AS13335', 'asn'],
    ['00:11:22:AA:BB:CC', 'mac'],
    ['48.2082, 16.3738', 'coordinates'],
    ['CVE-2021-44228', 'cve'],
    ['@some_user', 'username'],
    ['hello world', 'text'],
  ])('%s → %s', (input, kind) => {
    expect(kinds(input)[0]).toBe(kind)
  })

  it('refangs defanged indicators', () => {
    expect(refang('hxxps://evil[.]com')).toBe('https://evil.com')
    expect(detect('evil[.]com')[0]).toMatchObject({ kind: 'domain', value: 'evil.com' })
    expect(defang('https://a.b')).toBe('hxxps://a[.]b')
  })

  it('validates edge cases', () => {
    expect(kinds('256.1.1.1')[0]).not.toBe('ipv4')
    expect(isIPv6('1:2:3:4:5:6:7:8:9')).toBe(false)
    expect(isIPv6('::ffff:192.168.0.1')).toBe(true)
    expect(isCidr('1.2.3.4/33')).toBe(false)
    expect(normaliseMac('0011.22aa.bbcc')).toBe('00:11:22:aa:bb:cc')
  })

  it('picks a host from urls and emails', () => {
    expect(pick('https://sub.example.com/x', ['domain'])).toBe('sub.example.com')
    expect(pick('me@example.org', ['domain'])).toBe('example.org')
    expect(pick('1.1.1.1', ['domain'])).toBeUndefined()
  })
})
