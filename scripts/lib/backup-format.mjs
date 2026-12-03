// Encrypted backup bundle (shared by the server and `launcher.mjs restore`). Node built-ins only.
// Format: "ACCBAK01" | salt(16) | iv(12) | tag(16) | AES-256-GCM(JSON { v, createdAt, masterKey, db })
// Key: scrypt(passphrase, salt, N=2^15, r=8, p=1). The bundle contains the master key, so the
// passphrase protects both the database and the encrypted API keys inside it.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'

const MAGIC = Buffer.from('ACCBAK01')
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

/**
 * @param {Buffer} dbBytes
 * @param {Buffer} masterKey
 * @param {string} passphrase
 */
export function sealBackup(dbBytes, masterKey, passphrase) {
  if (!passphrase || passphrase.length < 8)
    throw new Error('Backup passphrase must have at least 8 characters')
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const key = scryptSync(passphrase, salt, 32, SCRYPT)
  const payload = Buffer.from(
    JSON.stringify({
      v: 1,
      createdAt: new Date().toISOString(),
      masterKey: masterKey.toString('base64'),
      db: dbBytes.toString('base64'),
    }),
  )
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(MAGIC)
  const ct = Buffer.concat([cipher.update(payload), cipher.final()])
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), ct])
}

/**
 * @param {Buffer} bundle
 * @param {string} passphrase
 * @returns {{ createdAt: string, masterKey: Buffer, db: Buffer }}
 */
export function openBackup(bundle, passphrase) {
  if (bundle.length < 52 || !bundle.subarray(0, 8).equals(MAGIC))
    throw new Error('Not an AI Command Center backup')
  const salt = bundle.subarray(8, 24)
  const iv = bundle.subarray(24, 36)
  const tag = bundle.subarray(36, 52)
  const key = scryptSync(passphrase, salt, 32, SCRYPT)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAAD(MAGIC)
  decipher.setAuthTag(tag)
  let plain
  try {
    plain = Buffer.concat([decipher.update(bundle.subarray(52)), decipher.final()])
  } catch {
    throw new Error('Wrong passphrase or damaged backup')
  }
  const o = JSON.parse(plain.toString('utf8'))
  return {
    createdAt: o.createdAt,
    masterKey: Buffer.from(o.masterKey, 'base64'),
    db: Buffer.from(o.db, 'base64'),
  }
}
