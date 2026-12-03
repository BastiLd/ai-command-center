import { randomBytes } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { getConnInfo } from '@hono/node-server/conninfo'
import { dataPaths } from '../../scripts/lib/paths.mjs'
import { ApprovalHub } from './ai/agent'
import { createApp } from './app'
import { aiRoutes } from './routes/ai'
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
const runner = createToolRunner({ db, vault, logger, version: VERSION })
setInterval(() => runner.pruneCache(), 3600_000).unref()

const approvals = new ApprovalHub()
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
  extraRoutes: (a) => {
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
