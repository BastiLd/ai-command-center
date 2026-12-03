import { randomBytes } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { getConnInfo } from '@hono/node-server/conninfo'
import { dataPaths } from '../../scripts/lib/paths.mjs'
import { ApprovalHub } from './ai/agent'
import { createApp } from './app'
import { credentialCount } from './auth'
import { aiRoutes } from './routes/ai'
import { dataRoutes } from './routes/data'
import { audit } from './data/audit'
import { backupIfDue } from './data/backup'
import { applyRetention } from './data/retention'
import { kvGet, kvSet } from './kv'
import { runAlertChecks } from './monitor/alerts'
import { loadConfig } from './config'
import { migrate, openDb } from './db'
import { createLogger } from './logger'
import { createToolRunner } from './tools/runner'
import { Vault } from './vault/vault'
import { VERSION } from './version'

const config = loadConfig()
const logger = createLogger(config.logLevel)
const paths = dataPaths(config.dataDir)
for (const dir of [paths.dbDir, paths.logsDir, paths.runDir, paths.backupsDir, paths.keysDir]) {
  mkdirSync(dir, { recursive: true })
}

const db = openDb(paths.dbFile)
const applied = migrate(db)
if (applied.length) logger.info('migrations applied', { applied })

const vault = new Vault(db, Vault.loadOrCreateMasterKey(paths.masterKeyFile))
const insertHistory = db.prepare(
  'INSERT INTO history (provider, op, input, ok, cached, error, source) VALUES (?, ?, ?, ?, ?, ?, ?)',
)
const runner = createToolRunner({
  db,
  vault,
  logger,
  version: VERSION,
  onCall: (i) => {
    insertHistory.run(
      i.provider,
      i.op,
      i.input,
      i.ok ? 1 : 0,
      i.cached ? 1 : 0,
      i.error ?? null,
      i.source,
    )
    if (i.source === 'ai' && !i.cached)
      audit(db, 'ai', 'tool.lookup', { provider: i.provider, op: i.op, ok: i.ok })
  },
})
const dataDeps = {
  db,
  vault,
  runner,
  logger,
  backupsDir: paths.backupsDir,
  masterKeyFile: paths.masterKeyFile,
}

// background jobs (decisions: they only run while the server runs)
const hourly = () => {
  runner.pruneCache()
  backupIfDue(dataDeps)
  const last = kvGet(db, 'data.lastPrune', { at: '' }).at
  if (!last || Date.now() - Date.parse(last) > 24 * 3600_000) {
    applyRetention(db)
    kvSet(db, 'data.lastPrune', { at: new Date().toISOString() })
  }
}
setTimeout(hourly, 60_000).unref()
setInterval(hourly, 3600_000).unref()
setInterval(() => void runAlertChecks(dataDeps).catch(() => {}), 15 * 60_000).unref()
setTimeout(() => void runAlertChecks(dataDeps).catch(() => {}), 90_000).unref()

const approvals = new ApprovalHub()
// one-time code for registering the first passkey (shown by the launcher)
const setupToken = randomBytes(4).toString('hex').toUpperCase()
const startedAt = Date.now()
const shutdownToken = randomBytes(32).toString('hex')
let shuttingDown = false

const app = createApp({
  config,
  db,
  logger,
  version: VERSION,
  startedAt,
  shutdownToken,
  getRemoteAddress: (c) => getConnInfo(c).remote.address,
  onShutdown: () => shutdown('api'),
  vault,
  runner,
  auth: { setupToken },
  extraRoutes: (a) => {
    a.route('/api', dataRoutes(dataDeps))
    a.route(
      '/api/ai',
      aiRoutes({ db, vault, runner, logger, approvals, ollamaUrl: config.ollamaUrl }),
    )
  },
})

const server = serve({ fetch: app.fetch, hostname: config.host, port: config.port }, (info) => {
  writeFileSync(
    paths.runFile,
    JSON.stringify(
      {
        pid: process.pid,
        host: config.host,
        port: info.port,
        version: VERSION,
        startedAt: new Date(startedAt).toISOString(),
        shutdownToken,
        ...(credentialCount(db) === 0 ? { setupToken } : {}),
      },
      null,
      2,
    ),
    { mode: 0o600 },
  )
  logger.info('server listening', {
    url: `http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${info.port}`,
    version: VERSION,
    staticDir: config.staticDir,
  })
})

server.on('error', (err: NodeJS.ErrnoException) => {
  logger.error('server error', { code: err.code, err: err.message })
  process.exit(1)
})

function shutdown(reason: string) {
  if (shuttingDown) return
  shuttingDown = true
  logger.info('shutting down', { reason })
  const force = setTimeout(() => process.exit(0), 5000)
  force.unref()
  server.close(() => {
    try {
      db.close()
    } catch {
      // already closed
    }
    rmSync(paths.runFile, { force: true })
    process.exit(0)
  })
  // keep-alive connections would block close()
  ;(server as unknown as { closeAllConnections?: () => void }).closeAllConnections?.()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
