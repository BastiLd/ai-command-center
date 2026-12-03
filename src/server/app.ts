import type { Context } from 'hono'
import { Hono } from 'hono'
import type { Config } from './config'
import type { Db } from './db'
import { apiError } from './errors'
import type { Logger } from './logger'
import { csrf, hostCheck, securityHeaders } from './middleware/security'
import { healthRoutes } from './routes/health'
import { systemRoutes } from './routes/system'
import { serveClient } from './static'
import { authGuard, authRoutes, type AuthState } from './auth'
import { audit } from './data/audit'
import { keyRoutes, netRoutes, toolRoutes } from './routes/tools'
import type { ToolRunner } from './tools/runner'
import type { Vault } from './vault/vault'

export interface AppDeps {
  config: Pick<Config, 'allowedHosts' | 'staticDir'>
  db: Db
  logger: Logger
  version: string
  startedAt: number
  shutdownToken: string
  getRemoteAddress: (c: Context) => string | undefined
  onShutdown: () => void
  vault: Vault
  runner: ToolRunner
  /** extra API routes mounted under /api (later phases) */
  extraRoutes?: (app: Hono) => void
  /** passkey login (omitted in unit tests = open API) */
  auth?: AuthState
}

/** Builds the Hono app without side effects (testable via app.request()). */
export function createApp(deps: AppDeps) {
  const app = new Hono()

  app.use('*', securityHeaders())
  app.use('*', hostCheck(deps.config.allowedHosts))
  app.use('*', csrf(deps.config.allowedHosts))
  if (deps.auth) {
    app.use('*', authGuard(deps.db))
    app.route('/api/auth', authRoutes(deps.db, deps.auth))
  }

  app.route('/api/health', healthRoutes(deps.version))
  app.route('/api/system', systemRoutes(deps))
  app.route('/api/tools', toolRoutes(deps.runner))
  const onAudit = (action: string, detail: Record<string, unknown>) =>
    audit(deps.db, 'user', action, detail)
  app.route('/api/keys', keyRoutes(deps.vault, onAudit))
  app.route('/api/net', netRoutes(onAudit))
  deps.extraRoutes?.(app)
  app.all('/api/*', (c) => apiError(c, 404, 'not_found', 'Unknown API endpoint'))

  app.use('*', serveClient(deps.config.staticDir))
  app.notFound((c) => c.text('Not found', 404))

  app.onError((err, c) => {
    // Log the path only, never query strings (may contain search terms).
    deps.logger.error('unhandled error', { path: c.req.path, err: err.message })
    return apiError(c, 500, 'internal', 'Internal server error')
  })

  return app
}
