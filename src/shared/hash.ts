/** Hash algorithms available through WebCrypto in browsers and Node alike. */
export const HASH_ALGORITHMS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const
export type HashAlgorithm = (typeof HASH_ALGORITHMS)[number]

export function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function digestHex(
  algorithm: HashAlgorithm,
  data: ArrayBuffer | Uint8Array<ArrayBuffer> | string,
): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
  return toHex(await globalThis.crypto.subtle.digest(algorithm, bytes))
}

export async function digestAll(
  data: ArrayBuffer | Uint8Array<ArrayBuffer> | string,
): Promise<Record<HashAlgorithm, string>> {
  const entries = await Promise.all(
    HASH_ALGORITHMS.map(async (a) => [a, await digestHex(a, data)] as const),
  )
  return Object.fromEntries(entries) as Record<HashAlgorithm, string>
}

export function formatBytes(n: number, locale = 'de'): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  let v = n
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: i === 0 ? 0 : 1 }).format(v)} ${units[i]}`
}
