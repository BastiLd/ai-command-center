import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Db } from '../db'

/**
 * Encrypted key store (AES-256-GCM). The master key lives in a separate file in the data folder
 * (never in the DB, never in the repo), so a copied database alone reveals nothing.
 */
export class Vault {
  private readonly key: Buffer

  constructor(
    private readonly db: Db,
    masterKey: Buffer,
  ) {
    if (masterKey.length !== 32) throw new Error('master key must be 32 bytes')
    this.key = masterKey
  }

  static loadOrCreateMasterKey(file: string): Buffer {
    if (existsSync(file)) {
      const buf = Buffer.from(readFileSync(file, 'utf8').trim(), 'base64')
      if (buf.length === 32) return buf
      throw new Error(`Invalid master key in ${file}`)
    }
    mkdirSync(dirname(file), { recursive: true })
    const key = randomBytes(32)
    writeFileSync(file, key.toString('base64'), { mode: 0o600 })
    return key
  }

  set(name: string, value: string): void {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.key, iv)
    cipher.setAAD(Buffer.from(name))
    const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    const hint = value.length > 8 ? `…${value.slice(-4)}` : '…'
    this.db
      .prepare(
        `INSERT INTO secrets (name, iv, tag, ciphertext, hint) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(name) DO UPDATE SET iv = excluded.iv, tag = excluded.tag,
           ciphertext = excluded.ciphertext, hint = excluded.hint,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      )
      .run(name, iv, tag, ciphertext, hint)
  }

  get(name: string): string | undefined {
    const row = this.db
      .prepare('SELECT iv, tag, ciphertext FROM secrets WHERE name = ?')
      .get(name) as { iv: Uint8Array; tag: Uint8Array; ciphertext: Uint8Array } | undefined
    if (!row) return undefined
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(row.iv))
    decipher.setAAD(Buffer.from(name))
    decipher.setAuthTag(Buffer.from(row.tag))
    return Buffer.concat([decipher.update(Buffer.from(row.ciphertext)), decipher.final()]).toString(
      'utf8',
    )
  }

  has(name: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM secrets WHERE name = ?').get(name)
  }

  delete(name: string): boolean {
    return this.db.prepare('DELETE FROM secrets WHERE name = ?').run(name).changes > 0
  }

  list(): { name: string; hint: string; updatedAt: string }[] {
    return (
      this.db.prepare('SELECT name, hint, updated_at FROM secrets ORDER BY name').all() as {
        name: string
        hint: string
        updated_at: string
      }[]
    ).map((r) => ({ name: r.name, hint: r.hint, updatedAt: r.updated_at }))
  }
}
