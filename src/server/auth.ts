import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import type { Context, MiddlewareHandler } from 'hono'
import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { z } from 'zod'
import { audit } from './data/audit'
import type { Db } from './db'
import { apiError } from './errors'
import { hostname } from './middleware/security'

/**
 * Passkey login (WebAuthn, works with Bitwarden as passkey provider).
 * - No passkey yet ("setup"): the API is only open to loopback hosts (this PC). A one-time setup
 *   code (printed by the launcher) is needed to register the first passkey.
 * - At least one passkey: every /api route except health and auth needs a session cookie.
 * - Recovery codes (one-time) and `launcher.mjs reset-auth` as emergency exits.
 */
const SESSION_COOKIE = 'acc_session'
const SESSION_DAYS = 30
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export interface AuthState {
  setupToken: string
}

export const credentialCount = (db: Db) =>
  (db.prepare('SELECT COUNT(*) AS n FROM auth_credentials').get() as { n: number }).n

function sessionValid(db: Db, token: string | undefined): boolean {
  if (!token) return false
  const row = db
    .prepare('SELECT expires_at FROM auth_sessions WHERE token_hash = ?')
    .get(sha(token)) as { expires_at: string } | undefined
  return !!row && Date.parse(row.expires_at) > Date.now()
}

const isLocal = (c: Context) => LOCAL_HOSTS.has(hostname(c.req.header('host') ?? ''))

/** Origin and RP ID of the page that talks to us (must be an allowed host; checked by hostCheck). */
function originOf(c: Context): { origin: string; rpID: string } {
  const o = c.req.header('origin')
  const url = o ? new URL(o) : new URL(c.req.url)
  return { origin: url.origin, rpID: url.hostname }
}

function startSession(c: Context, db: Db) {
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000)
  db.prepare('INSERT INTO auth_sessions (token_hash, expires_at, agent) VALUES (?, ?, ?)').run(
    sha(token),
    expires.toISOString(),
    (c.req.header('user-agent') ?? '').slice(0, 200),
  )
  const secure = (c.req.header('origin') ?? c.req.url).startsWith('https:')
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Strict',
    secure,
    path: '/',
    expires,
  })
}

/** Guard for /api/*: setup mode = loopback only; otherwise a valid session is required. */
export function authGuard(db: Db): MiddlewareHandler {
  return async (c, next) => {
    const p = c.req.path
    // health, auth and the token-protected shutdown (launcher) stay reachable
    if (
      !p.startsWith('/api/') ||
      p === '/api/health' ||
      p === '/api/system/shutdown' ||
      p.startsWith('/api/auth/')
    )
      return next()
    if (credentialCount(db) === 0) {
      if (isLocal(c)) return next()
      return apiError(c, 401, 'setup_required', 'Set up a passkey first')
    }
    if (sessionValid(db, getCookie(c, SESSION_COOKIE))) return next()
    return apiError(c, 401, 'login_required', 'Login required')
  }
}

const challenges = new Map<string, { challenge: string; expires: number; kind: 'reg' | 'auth' }>()
function putChallenge(challenge: string, kind: 'reg' | 'auth') {
  const id = randomUUID()
  for (const [k, v] of challenges) if (v.expires < Date.now()) challenges.delete(k)
  challenges.set(id, { challenge, expires: Date.now() + 5 * 60_000, kind })
  return id
}
function takeChallenge(id: string, kind: 'reg' | 'auth') {
  const v = challenges.get(id)
  challenges.delete(id)
  return v && v.kind === kind && v.expires > Date.now() ? v.challenge : null
}

function makeRecoveryCodes(db: Db): string[] {
  db.prepare('DELETE FROM auth_recovery').run()
  const codes = Array.from({ length: 10 }, () =>
    randomBytes(6)
      .toString('hex')
      .toUpperCase()
      .replace(/(.{4})(?=.)/g, '$1-'),
  )
  const ins = db.prepare('INSERT INTO auth_recovery (code_hash) VALUES (?)')
  for (const code of codes) ins.run(sha(code.replace(/-/g, '')))
  return codes
}

export function authRoutes(db: Db, state: AuthState) {
  const app = new Hono()
  const authed = (c: Context) => sessionValid(db, getCookie(c, SESSION_COOKIE))

  app.get('/status', (c) => {
    const n = credentialCount(db)
    return c.json({
      setup: n === 0,
      local: isLocal(c),
      authenticated: n > 0 ? authed(c) : isLocal(c),
      passkeys: n,
    })
  })

  app.post('/register/options', async (c) => {
    const n = credentialCount(db)
    const body = z
      .object({ setupToken: z.string().optional(), name: z.string().max(60).optional() })
      .safeParse(await c.req.json().catch(() => ({})))
    if (n === 0) {
      const tok = body.success ? (body.data.setupToken ?? '').trim() : ''
      const ok =
        tok.length === state.setupToken.length &&
        timingSafeEqual(Buffer.from(tok), Buffer.from(state.setupToken))
      if (!ok) return apiError(c, 403, 'bad_setup_token', 'Wrong setup code')
    } else if (!authed(c)) return apiError(c, 401, 'login_required', 'Login required')
    const { rpID } = originOf(c)
    const existing = db.prepare('SELECT id, transports FROM auth_credentials').all() as {
      id: string
      transports: string
    }[]
    const options = await generateRegistrationOptions({
      rpName: 'AI Command Center',
      rpID,
      userName: 'owner',
      userDisplayName: 'AI Command Center',
      userID: new TextEncoder().encode('acc-owner'),
      attestationType: 'none',
      excludeCredentials: existing.map((e) => ({
        id: e.id,
        transports: JSON.parse(e.transports) as string[],
      })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    })
    return c.json({ options, challengeId: putChallenge(options.challenge, 'reg') })
  })

  app.post('/register/verify', async (c) => {
    const b = z
      .object({
        challengeId: z.string(),
        response: z.unknown(),
        name: z.string().max(60).optional(),
      })
      .safeParse(await c.req.json().catch(() => null))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid body')
    const first = credentialCount(db) === 0
    if (!first && !authed(c)) return apiError(c, 401, 'login_required', 'Login required')
    const challenge = takeChallenge(b.data.challengeId, 'reg')
    if (!challenge) return apiError(c, 400, 'challenge_expired', 'Challenge expired – try again')
    const { origin, rpID } = originOf(c)
    try {
      const v = await verifyRegistrationResponse({
        response: b.data.response as RegistrationResponseJSON,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
      })
      if (!v.verified) return apiError(c, 400, 'not_verified', 'Passkey could not be verified')
      const cred = v.registrationInfo.credential
      db.prepare(
        'INSERT INTO auth_credentials (id, public_key, counter, transports, rp_id, name) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(
        cred.id,
        Buffer.from(cred.publicKey),
        cred.counter,
        JSON.stringify(cred.transports ?? []),
        rpID,
        b.data.name?.trim() || `Passkey ${rpID}`,
      )
      audit(db, 'user', 'auth.passkey_added', { rpID })
      startSession(c, db)
      return c.json({ ok: true, recoveryCodes: first ? makeRecoveryCodes(db) : undefined })
    } catch (e) {
      return apiError(c, 400, 'not_verified', (e as Error).message)
    }
  })

  app.post('/login/options', async (c) => {
    const { rpID } = originOf(c)
    const options = await generateAuthenticationOptions({ rpID, userVerification: 'preferred' })
    return c.json({ options, challengeId: putChallenge(options.challenge, 'auth') })
  })

  app.post('/login/verify', async (c) => {
    const b = z
      .object({ challengeId: z.string(), response: z.unknown() })
      .safeParse(await c.req.json().catch(() => null))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Invalid body')
    const challenge = takeChallenge(b.data.challengeId, 'auth')
    if (!challenge) return apiError(c, 400, 'challenge_expired', 'Challenge expired – try again')
    const resp = b.data.response as AuthenticationResponseJSON
    const row = db
      .prepare('SELECT id, public_key, counter, transports FROM auth_credentials WHERE id = ?')
      .get(resp.id) as
      { id: string; public_key: Uint8Array; counter: number; transports: string } | undefined
    if (!row) return apiError(c, 401, 'unknown_passkey', 'Unknown passkey')
    const { origin, rpID } = originOf(c)
    try {
      const v = await verifyAuthenticationResponse({
        response: resp,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: {
          id: row.id,
          publicKey: new Uint8Array(row.public_key),
          counter: row.counter,
          transports: JSON.parse(row.transports) as never,
        },
      })
      if (!v.verified) return apiError(c, 401, 'not_verified', 'Login failed')
      db.prepare(
        "UPDATE auth_credentials SET counter = ?, last_used = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
      ).run(v.authenticationInfo.newCounter, row.id)
      audit(db, 'user', 'auth.login', { method: 'passkey' })
      startSession(c, db)
      return c.json({ ok: true })
    } catch (e) {
      audit(db, 'system', 'auth.login_failed', { method: 'passkey' })
      return apiError(c, 401, 'not_verified', (e as Error).message)
    }
  })

  app.post('/recover', async (c) => {
    const b = z
      .object({ code: z.string().min(8).max(40) })
      .safeParse(await c.req.json().catch(() => null))
    if (!b.success) return apiError(c, 400, 'bad_request', 'Expected { code }')
    const h = sha(b.data.code.toUpperCase().replace(/[^0-9A-F]/g, ''))
    const r = db
      .prepare('UPDATE auth_recovery SET used_at = ? WHERE code_hash = ? AND used_at IS NULL')
      .run(new Date().toISOString(), h)
    if (r.changes === 0) {
      audit(db, 'system', 'auth.login_failed', { method: 'recovery' })
      return apiError(c, 401, 'bad_code', 'Invalid or used recovery code')
    }
    audit(db, 'user', 'auth.login', { method: 'recovery' })
    startSession(c, db)
    return c.json({
      ok: true,
      remaining: (
        db.prepare('SELECT COUNT(*) AS n FROM auth_recovery WHERE used_at IS NULL').get() as {
          n: number
        }
      ).n,
    })
  })

  app.post('/logout', (c) => {
    const tok = getCookie(c, SESSION_COOKIE)
    if (tok) db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(sha(tok))
    deleteCookie(c, SESSION_COOKIE, { path: '/' })
    return c.json({ ok: true })
  })

  // management (authenticated)
  app.get('/passkeys', (c) =>
    authed(c)
      ? c.json(
          db
            .prepare(
              'SELECT id, name, rp_id AS rpId, created_at AS createdAt, last_used AS lastUsed FROM auth_credentials ORDER BY created_at',
            )
            .all(),
        )
      : apiError(c, 401, 'login_required', 'Login required'),
  )
  app.delete('/passkeys/:id', (c) => {
    if (!authed(c)) return apiError(c, 401, 'login_required', 'Login required')
    if (credentialCount(db) <= 1)
      return apiError(c, 409, 'last_passkey', 'Keep at least one passkey')
    const ok =
      db.prepare('DELETE FROM auth_credentials WHERE id = ?').run(c.req.param('id')).changes > 0
    if (ok) audit(db, 'user', 'auth.passkey_removed')
    return c.json({ ok })
  })
  app.post('/recovery-codes', (c) => {
    if (!authed(c)) return apiError(c, 401, 'login_required', 'Login required')
    audit(db, 'user', 'auth.recovery_regenerated')
    return c.json({ codes: makeRecoveryCodes(db) })
  })
  app.post('/sessions/revoke-all', (c) => {
    if (!authed(c)) return apiError(c, 401, 'login_required', 'Login required')
    db.prepare('DELETE FROM auth_sessions').run()
    audit(db, 'user', 'auth.sessions_revoked')
    deleteCookie(c, SESSION_COOKIE, { path: '/' })
    return c.json({ ok: true })
  })

  return app
}
