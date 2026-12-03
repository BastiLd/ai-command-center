#!/usr/bin/env node
// AI Command Center launcher: start | stop | restart | status | setup | npm <args…>
// Node built-ins only – runs before `npm install`.
import { spawn, spawnSync } from 'node:child_process'
import {
  closeSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { openBackup } from './lib/backup-format.mjs'
import { dataPaths, isInOneDrive, localDir, projectRoot, resolveDataDir } from './lib/paths.mjs'

const ROOT = projectRoot()
const IS_WIN = process.platform === 'win32'
const DEFAULT_PORT = 8420
const MIN_NODE = 24

const say = (msg) => console.log(`[acc] ${msg}`)
const fail = (msg) => {
  console.error(`[acc] FEHLER: ${msg}`)
  process.exit(1)
}

function parseArgs(argv) {
  const opts = { browser: true, rebuild: false, port: undefined }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--no-browser') opts.browser = false
    else if (a === '--rebuild') opts.rebuild = true
    else if (a === '--port') opts.port = Number(argv[++i])
    else if (a.startsWith('--port=')) opts.port = Number(a.slice(7))
    else fail(`Unbekannte Option: ${a}`)
  }
  if (opts.port !== undefined && !(opts.port > 0 && opts.port < 65536)) fail('Ungültiger Port')
  return opts
}

function checkNode() {
  const major = Number(process.versions.node.split('.')[0])
  if (major < MIN_NODE) fail(`Node.js ${MIN_NODE}+ nötig, gefunden ${process.versions.node}.`)
}

function paths() {
  const dataDir = resolveDataDir()
  if (isInOneDrive(dataDir)) {
    fail(
      `Der Datenordner liegt in OneDrive (${dataDir}). Setze ACC_DATA_DIR auf einen Ordner außerhalb.`,
    )
  }
  return dataPaths(dataDir)
}

function run(cmd, args, cwd = ROOT) {
  // .cmd files need cmd.exe on Windows (spawning them with shell:true is deprecated)
  const [exe, argv] =
    IS_WIN && cmd.endsWith('.cmd') ? ['cmd.exe', ['/d', '/s', '/c', cmd, ...args]] : [cmd, args]
  const res = spawnSync(exe, argv, { cwd, stdio: 'inherit' })
  if (res.status !== 0) fail(`"${cmd} ${args.join(' ')}" ist fehlgeschlagen (Code ${res.status}).`)
}

const NPM = IS_WIN ? 'npm.cmd' : 'npm'
const npm = (...args) => run(NPM, args)

/** True when node_modules / dist must live outside the project (OneDrive on Windows). */
const useLocalDir = () => IS_WIN && isInOneDrive(ROOT)

/** Junctions are reported as symlinks only sometimes – compare real paths instead. */
function isLink(p) {
  try {
    return lstatSync(p).isSymbolicLink() || realpathSync(p) !== resolve(p)
  } catch {
    return false
  }
}

function junction(link, target) {
  mkdirSync(target, { recursive: true })
  const res = spawnSync('cmd.exe', ['/d', '/c', 'mklink', '/J', link, target], { stdio: 'ignore' })
  if (res.status !== 0) fail(`Verknüpfung ${link} → ${target} konnte nicht angelegt werden.`)
}

/**
 * On OneDrive machines node_modules and dist live in localDir() and are linked via junctions.
 * npm replaces a linked node_modules with a real folder, so a real folder found here is moved out
 * (same volume → a cheap rename) and linked again.
 */
function ensureJunctions() {
  if (!useLocalDir()) return
  const base = localDir()
  mkdirSync(base, { recursive: true })
  for (const name of ['node_modules', 'dist']) {
    const link = join(ROOT, name)
    const target = join(base, name)
    if (isLink(link)) continue
    if (existsSync(link)) {
      say(`${name} lag als echter Ordner in OneDrive – verschiebe ihn nach ${target}.`)
      rmSync(target, { recursive: true, force: true })
      try {
        renameSync(link, target)
      } catch {
        rmSync(link, { recursive: true, force: true })
      }
    }
    junction(link, target)
    say(`${name} → ${target}`)
  }
}

/**
 * Runs npm. On OneDrive machines it runs inside localDir() on copies of package.json and
 * package-lock.json (which are copied back afterwards), so npm never touches the junction.
 */
function npmDeps(args) {
  if (!useLocalDir()) return npm(...args)
  ensureJunctions()
  const base = localDir()
  for (const f of ['package.json', 'package-lock.json', '.npmrc']) {
    if (existsSync(join(ROOT, f))) copyFileSync(join(ROOT, f), join(base, f))
  }
  run(NPM, args, base)
  for (const f of ['package.json', 'package-lock.json']) {
    if (existsSync(join(base, f))) copyFileSync(join(base, f), join(ROOT, f))
  }
  ensureJunctions()
}

function hasDependencies() {
  const nm = join(ROOT, 'node_modules')
  return (
    existsSync(join(nm, '.package-lock.json')) || (existsSync(nm) && readdirSync(nm).length > 2)
  )
}

function setup() {
  checkNode()
  say('Installiere Abhängigkeiten …')
  npmDeps([existsSync(join(ROOT, 'package-lock.json')) ? 'ci' : 'install'])
}

function newestMtime(dir) {
  let newest = 0
  if (!existsSync(dir)) return 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) newest = Math.max(newest, newestMtime(p))
    else if (!entry.name.includes('.test.')) newest = Math.max(newest, statSync(p).mtimeMs)
  }
  return newest
}

function needsBuild() {
  const outs = [
    join(ROOT, 'dist', 'client', 'index.html'),
    join(ROOT, 'dist', 'server', 'index.mjs'),
  ]
  if (!outs.every(existsSync)) return true
  const built = Math.min(...outs.map((o) => statSync(o).mtimeMs))
  const sources = Math.max(
    newestMtime(join(ROOT, 'src')),
    newestMtime(join(ROOT, 'public')),
    ...['index.html', 'package.json', 'vite.config.ts'].map((f) =>
      existsSync(join(ROOT, f)) ? statSync(join(ROOT, f)).mtimeMs : 0,
    ),
  )
  return sources > built
}

/** Optional settings file <data>/config.env (KEY=VALUE lines), e.g. ACC_ALLOWED_HOSTS for Tailscale. */
function readConfigEnv(p) {
  const file = join(p.dataDir, 'config.env')
  const out = {}
  if (!existsSync(file)) return out
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(ACC_[A-Z_]+)\s*=\s*(.*?)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, '$1')
  }
  return out
}

function readRunFile(p) {
  try {
    return JSON.parse(readFileSync(p.runFile, 'utf8'))
  } catch {
    return null
  }
}

function pidAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code === 'EPERM'
  }
}

async function health(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: AbortSignal.timeout(1500),
    })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function openBrowser(url) {
  const [cmd, args] = IS_WIN
    ? ['cmd.exe', ['/d', '/c', 'start', '""', url]]
    : process.platform === 'darwin'
      ? ['open', [url]]
      : ['xdg-open', [url]]
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true }).unref()
  } catch {
    say(`Browser konnte nicht geöffnet werden. Öffne ${url} selbst.`)
  }
}

async function runningServer(p) {
  const info = readRunFile(p)
  if (!info) return null
  if (!pidAlive(info.pid)) {
    rmSync(p.runFile, { force: true })
    return null
  }
  return (await health(info.port)) ? info : null
}

async function start(argv) {
  const opts = parseArgs(argv)
  checkNode()
  const p = paths()

  const running = await runningServer(p)
  if (running) {
    const url = `http://localhost:${running.port}`
    say(`Läuft bereits: ${url} (PID ${running.pid})`)
    if (running.setupToken) say(`Einrichtungs-Code für den ersten Passkey: ${running.setupToken}`)
    if (opts.browser) openBrowser(url)
    return
  }

  if (!hasDependencies()) setup()
  else ensureJunctions()
  if (opts.rebuild || needsBuild()) {
    say('Baue die App …')
    npm('run', 'build')
  }

  for (const dir of [p.logsDir, p.runDir]) mkdirSync(dir, { recursive: true })
  const fileEnv = readConfigEnv(p)
  const port = opts.port ?? Number(process.env.ACC_PORT || fileEnv.ACC_PORT || DEFAULT_PORT)
  const log = openSync(p.serverLog, 'a')
  const child = spawn(process.execPath, [join(ROOT, 'dist', 'server', 'index.mjs')], {
    cwd: ROOT,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', log, log],
    env: {
      ...fileEnv,
      ...process.env,
      ACC_PORT: String(port),
      ACC_STATIC_DIR: process.env.ACC_STATIC_DIR || join(ROOT, 'dist', 'client'),
    },
  })
  child.unref()
  closeSync(log)

  say('Starte Server …')
  const deadline = Date.now() + 20_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break
    if (await health(port)) {
      const url = `http://localhost:${port}`
      say(`Bereit: ${url}`)
      say(`Daten: ${p.dataDir}`)
      const info = readRunFile(p)
      if (info?.setupToken) say(`Einrichtungs-Code für den ersten Passkey: ${info.setupToken}`)
      if (opts.browser) openBrowser(url)
      return
    }
    await sleep(300)
  }
  let tail = ''
  try {
    tail = readFileSync(p.serverLog, 'utf8').split('\n').slice(-15).join('\n')
  } catch {
    // no log
  }
  fail(`Server antwortet nicht. Letzte Log-Zeilen (${p.serverLog}):\n${tail}`)
}

async function stop() {
  const p = paths()
  const info = readRunFile(p)
  if (!info || !pidAlive(info.pid)) {
    rmSync(p.runFile, { force: true })
    say('Server läuft nicht.')
    return
  }
  try {
    await fetch(`http://127.0.0.1:${info.port}/api/system/shutdown`, {
      method: 'POST',
      headers: { 'X-ACC-Request': '1', 'X-ACC-Shutdown-Token': info.shutdownToken },
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // fall through to kill
  }
  const deadline = Date.now() + 8000
  while (Date.now() < deadline && pidAlive(info.pid)) await sleep(200)
  if (pidAlive(info.pid)) {
    say('Server reagiert nicht – beende den Prozess.')
    try {
      process.kill(info.pid)
    } catch {
      // gone
    }
  }
  rmSync(p.runFile, { force: true })
  say('Gestoppt.')
}

async function status() {
  const p = paths()
  const info = await runningServer(p)
  if (!info) say('Server läuft nicht.')
  else
    say(
      `Läuft: http://localhost:${info.port} · PID ${info.pid} · v${info.version} · seit ${info.startedAt}`,
    )
  say(`Daten: ${p.dataDir}`)
}

/** Restores an encrypted .accbak bundle (server must be stopped). Old files are kept as *.before-restore. */
async function restore(argv) {
  const file = argv[0]
  if (!file || !existsSync(file)) fail('Aufruf: node scripts/launcher.mjs restore <datei.accbak>')
  const p = paths()
  if (await runningServer(p)) fail('Der Server läuft – zuerst stop.bat ausführen.')
  let pass = process.env.ACC_BACKUP_PASSPHRASE
  if (!pass) {
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    pass = await rl.question('Backup-Passphrase: ')
    rl.close()
  }
  const { createdAt, masterKey, db } = openBackup(readFileSync(file), pass)
  mkdirSync(p.dbDir, { recursive: true })
  mkdirSync(p.keysDir, { recursive: true })
  const suffix = `.before-restore-${Date.now()}`
  for (const f of [p.dbFile, `${p.dbFile}-wal`, `${p.dbFile}-shm`, p.masterKeyFile]) {
    if (existsSync(f)) renameSync(f, f + suffix)
  }
  writeFileSync(p.dbFile, db)
  writeFileSync(p.masterKeyFile, masterKey.toString('base64'), { mode: 0o600 })
  say(`Wiederhergestellt (Stand ${createdAt}). Alte Dateien: *${suffix}`)
}

/** Emergency: removes all passkeys, sessions and recovery codes (server must be stopped). */
async function resetAuth() {
  const p = paths()
  if (await runningServer(p)) fail('Der Server läuft – zuerst stop.bat ausführen.')
  if (!existsSync(p.dbFile)) fail('Keine Datenbank gefunden.')
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(p.dbFile)
  db.exec('DELETE FROM auth_credentials; DELETE FROM auth_sessions; DELETE FROM auth_recovery;')
  db.close()
  say(
    'Alle Passkeys und Sitzungen entfernt. Beim nächsten Start gibt es einen neuen Einrichtungs-Code.',
  )
}

const [command = 'start', ...rest] = process.argv.slice(2)
switch (command) {
  case 'start':
    await start(rest)
    break
  case 'stop':
    await stop()
    break
  case 'restart':
    await stop()
    await start(rest)
    break
  case 'status':
    await status()
    break
  case 'setup':
    setup()
    break
  case 'reset-auth':
    await resetAuth()
    break
  case 'restore':
    await restore(rest)
    break
  case 'npm':
    checkNode()
    npmDeps(rest)
    break
  default:
    fail(
      `Unbekannter Befehl "${command}". Erlaubt: start | stop | restart | status | setup | restore <datei> | reset-auth | npm …`,
    )
}
