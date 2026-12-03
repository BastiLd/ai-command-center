// Canonical paths for the launcher AND the server. Node built-ins only (runs before npm install).
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP_FOLDER_WIN_MAC = 'AI-Command-Center'
const APP_FOLDER_LINUX = 'ai-command-center'

/**
 * Project root. Works for scripts/lib/paths.mjs AND for the bundled dist/server/index.mjs,
 * because both live two levels below the root.
 * @param {string} [fromUrl]
 */
export function projectRoot(fromUrl = import.meta.url) {
  return resolve(dirname(fileURLToPath(fromUrl)), '..', '..')
}

/**
 * Data folder (db/, logs/, run/, backups/). Never inside OneDrive.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {NodeJS.Platform} [platform]
 */
export function resolveDataDir(env = process.env, platform = process.platform) {
  if (env.ACC_DATA_DIR) return resolve(env.ACC_DATA_DIR)
  if (platform === 'win32') {
    const base = env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
    return join(base, APP_FOLDER_WIN_MAC)
  }
  if (platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', APP_FOLDER_WIN_MAC)
  }
  const xdg = env.XDG_DATA_HOME || join(homedir(), '.local', 'share')
  return join(xdg, APP_FOLDER_LINUX)
}

/** @param {string} dataDir */
export function dataPaths(dataDir) {
  return {
    dataDir,
    dbDir: join(dataDir, 'db'),
    dbFile: join(dataDir, 'db', 'acc.db'),
    logsDir: join(dataDir, 'logs'),
    serverLog: join(dataDir, 'logs', 'server.log'),
    runDir: join(dataDir, 'run'),
    runFile: join(dataDir, 'run', 'server.json'),
    backupsDir: join(dataDir, 'backups'),
    keysDir: join(dataDir, 'keys'),
    masterKeyFile: join(dataDir, 'keys', 'master.key'),
  }
}

/**
 * Where node_modules / dist live on machines whose project folder is synced by OneDrive.
 * @param {NodeJS.ProcessEnv} [env]
 */
export function localDir(env = process.env) {
  return env.ACC_LOCAL_DIR ? resolve(env.ACC_LOCAL_DIR) : 'C:\\dev\\ai-command-center.local'
}

/**
 * True if the path lies inside a OneDrive folder (env roots or a "OneDrive" path segment).
 * @param {string} p
 * @param {NodeJS.ProcessEnv} [env]
 */
export function isInOneDrive(p, env = process.env) {
  const norm = resolve(p).toLowerCase()
  const roots = [env.OneDrive, env.OneDriveCommercial, env.OneDriveConsumer]
    .filter(Boolean)
    .map((r) => resolve(/** @type {string} */ (r)).toLowerCase())
  if (roots.some((r) => norm === r || norm.startsWith(r + sep))) return true
  return norm.split(/[\\/]/).some((seg) => seg === 'onedrive' || seg.startsWith('onedrive - '))
}

/**
 * Static client folder: ACC_STATIC_DIR, else <root>/dist/client, else <cwd>/dist/client.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {string} [root]
 */
export function resolveStaticDir(env = process.env, root = projectRoot()) {
  if (env.ACC_STATIC_DIR) return resolve(env.ACC_STATIC_DIR)
  const candidates = [join(root, 'dist', 'client'), join(process.cwd(), 'dist', 'client')]
  return candidates.find((c) => existsSync(join(c, 'index.html'))) ?? join(root, 'dist', 'client')
}
