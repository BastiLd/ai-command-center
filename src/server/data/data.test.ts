import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { openBackup, sealBackup } from '../../../scripts/lib/backup-format.mjs'
import { migrate, openDb } from '../db'
import { silentLogger } from '../logger'
import { Vault } from '../vault/vault'
import { audit, pruneAudit, verifyAudit } from './audit'
import { listBackups, PASSPHRASE_KEY, runBackup } from './backup'

describe('audit hash chain', () => {
  it('verifies an intact chain and detects tampering', () => {
    const db = openDb(':memory:')
    migrate(db)
    audit(db, 'user', 'key.set', { name: 'virustotal' })
    audit(db, 'ai', 'tool.run', { tool: 'run_lookup' })
    audit(db, 'system', 'backup.run')
    expect(verifyAudit(db)).toEqual({ ok: true, checked: 3 })
    db.prepare('UPDATE audit SET detail = \'{"name":"x"}\' WHERE id = 1').run()
    expect(verifyAudit(db)).toMatchObject({ ok: false, brokenAt: 1 })
  })

  it('stays verifiable after pruning', () => {
    const db = openDb(':memory:')
    migrate(db)
    audit(db, 'user', 'a')
    db.prepare("UPDATE audit SET ts = '2000-01-01T00:00:00.000Z'").run()
    // re-hash the backdated row so the chain is valid again (simulates an old entry)
    const r = db.prepare('SELECT * FROM audit').get() as {
      prev_hash: string
      ts: string
      actor: string
      action: string
      detail: string
    }
    const h = createHash('sha256')
      .update(`${r.prev_hash}\n${r.ts}\n${r.actor}\n${r.action}\n${r.detail}`)
      .digest('hex')
    db.prepare('UPDATE audit SET hash = ?').run(h)
    audit(db, 'user', 'b')
    expect(pruneAudit(db, 30)).toBe(1)
    expect(verifyAudit(db)).toEqual({ ok: true, checked: 1 })
  })
})

describe('backups', () => {
  it('seals and opens bundles, rejects wrong passphrases', () => {
    const b = sealBackup(Buffer.from('db'), Buffer.alloc(32, 9), 'correct horse')
    const o = openBackup(b, 'correct horse')
    expect(o.db.toString()).toBe('db')
    expect(o.masterKey.equals(Buffer.alloc(32, 9))).toBe(true)
    expect(() => openBackup(b, 'wrong pass')).toThrow(/passphrase/)
    expect(() => sealBackup(Buffer.from('x'), Buffer.alloc(32), 'short')).toThrow()
  })

  it('snapshots the database, writes an encrypted copy and copies it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'acc-bk-'))
    const dbFile = join(dir, 'live.db')
    const db = openDb(dbFile)
    migrate(db)
    const masterKeyFile = join(dir, 'master.key')
    writeFileSync(masterKeyFile, Buffer.alloc(32, 5).toString('base64'))
    const vault = new Vault(db, Buffer.alloc(32, 5))
    vault.set(PASSPHRASE_KEY, 'a long passphrase')
    db.prepare("INSERT INTO kv (key, value) VALUES ('backup.settings', ?)").run(
      JSON.stringify({ copyDirs: [join(dir, 'copy')] }),
    )
    const r = runBackup({
      db,
      vault,
      logger: silentLogger,
      backupsDir: join(dir, 'backups'),
      masterKeyFile,
    })
    expect(r.encrypted).toBe(true)
    expect(r.copies).toHaveLength(1)
    const list = listBackups(join(dir, 'backups'))
    expect(list.map((b) => b.encrypted).sort()).toEqual([false, true])
    const bundle = readFileSync(join(dir, 'copy', list.find((b) => b.encrypted)!.name))
    const restored = openBackup(bundle, 'a long passphrase')
    const restoredFile = join(dir, 'restored.db')
    writeFileSync(restoredFile, restored.db)
    const rdb = new DatabaseSync(restoredFile)
    expect(
      (rdb.prepare('SELECT COUNT(*) AS n FROM _migrations').get() as { n: number }).n,
    ).toBeGreaterThan(3)
    rdb.close()
  })
})
