import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { sealBackup } from '../../../scripts/lib/backup-format.mjs'
import type { Db } from '../db'
import { kvGet, kvSet } from '../kv'
import type { Logger } from '../logger'
import type { Vault } from '../vault/vault'
import { audit } from './audit'

export interface BackupSettings {
  enabled: boolean
  /** extra folders that receive the encrypted bundle (e.g. OneDrive, NAS share) */
  copyDirs: string[]
  keep: number
  lastRun: string | null
  lastError: string | null
}

export const DEFAULT_BACKUP: BackupSettings = {
  enabled: true,
  copyDirs: [],
  keep: 14,
  lastRun: null,
  lastError: null,
}
export const BACKUP_KEY = 'backup.settings'
export const PASSPHRASE_KEY = 'backup-passphrase'

export interface BackupDeps {
  db: Db
  vault: Vault
  logger: Logger
  backupsDir: string
  masterKeyFile: string
}

const stamp = () =>
  new Date().toISOString().replace(/[-:]/g, '').replace(/\..+$/, '').replace('T', '-')

export function listBackups(dir: string) {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => /^acc-\d{8}-\d{6}\.(db|accbak)$/.test(f))
    .map((f) => ({ name: f, size: statSync(join(dir, f)).size, encrypted: f.endsWith('.accbak') }))
    .sort((a, b) => b.name.localeCompare(a.name))
}

function rotate(dir: string, keep: number) {
  for (const ext of ['db', 'accbak']) {
    const files = listBackups(dir).filter((b) => b.name.endsWith(`.${ext}`))
    for (const f of files.slice(keep)) rmSync(join(dir, f.name), { force: true })
  }
}

/** Consistent snapshot of the live DB (VACUUM INTO). */
export function snapshot(db: Db, dir: string): string {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `acc-${stamp()}.db`)
  db.prepare('VACUUM INTO ?').run(file)
  return file
}

export function buildBundle(deps: BackupDeps, snapshotFile: string): Buffer | null {
  const pass = deps.vault.get(PASSPHRASE_KEY)
  if (!pass) return null
  return sealBackup(
    readFileSync(snapshotFile),
    Buffer.from(readFileSync(deps.masterKeyFile, 'utf8').trim(), 'base64'),
    pass,
  )
}

export function runBackup(deps: BackupDeps): {
  snapshot: string
  copies: string[]
  encrypted: boolean
} {
  const s = kvGet(deps.db, BACKUP_KEY, DEFAULT_BACKUP)
  try {
    const snap = snapshot(deps.db, deps.backupsDir)
    const bundle = buildBundle(deps, snap)
    const copies: string[] = []
    if (bundle) {
      const name = snap.replace(/\.db$/, '.accbak').split(/[\\/]/).pop()!
      writeFileSync(join(deps.backupsDir, name), bundle)
      for (const dir of s.copyDirs) {
        mkdirSync(dir, { recursive: true })
        copyFileSync(join(deps.backupsDir, name), join(dir, name))
        rotate(dir, s.keep)
        copies.push(dir)
      }
    }
    rotate(deps.backupsDir, s.keep)
    kvSet(deps.db, BACKUP_KEY, { ...s, lastRun: new Date().toISOString(), lastError: null })
    audit(deps.db, 'system', 'backup.run', { copies: copies.length, encrypted: !!bundle })
    return { snapshot: snap, copies, encrypted: !!bundle }
  } catch (e) {
    kvSet(deps.db, BACKUP_KEY, { ...s, lastError: (e as Error).message })
    deps.logger.error('backup failed', { err: (e as Error).message })
    throw e
  }
}

/** Runs a backup if the last one is older than 24 h. */
export function backupIfDue(deps: BackupDeps) {
  const s = kvGet(deps.db, BACKUP_KEY, DEFAULT_BACKUP)
  if (!s.enabled) return
  if (s.lastRun && Date.now() - Date.parse(s.lastRun) < 24 * 3600_000) return
  try {
    runBackup(deps)
  } catch {
    // recorded in lastError
  }
}
