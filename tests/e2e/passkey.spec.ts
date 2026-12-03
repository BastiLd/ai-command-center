import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

// Own server instance so registering a passkey does not lock the shared test server.
const PORT = 8431
let server: ChildProcess
let dataDir: string

test.beforeAll(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'acc-e2e-auth-'))
  server = spawn(process.execPath, ['dist/server/index.mjs'], {
    env: {
      ...process.env,
      ACC_PORT: String(PORT),
      ACC_DATA_DIR: dataDir,
      ACC_STATIC_DIR: join(process.cwd(), 'dist', 'client'),
      ACC_LOG_LEVEL: 'warn',
    },
    stdio: 'ignore',
  })
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error('auth test server did not start')
})

test.afterAll(() => {
  server?.kill()
})

test('first passkey with setup code, then login is required and works', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'virtual authenticator needs Chromium')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  const base = `http://localhost:${PORT}`
  const setupToken = (
    JSON.parse(readFileSync(join(dataDir, 'run', 'server.json'), 'utf8')) as { setupToken: string }
  ).setupToken

  await page.goto(`${base}/`)

  // simulate "remote" state: once a passkey exists the API needs a session
  const opt = await page.request.post(`${base}/api/auth/register/options`, {
    data: { setupToken },
    headers: { 'X-ACC-Request': '1', Origin: base },
  })
  expect(opt.ok()).toBe(true)
  const { options, challengeId } = await opt.json()
  const response = await page.evaluate(async (o) => {
    const b64 = (s: string) =>
      Uint8Array.from(
        atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)),
        (c) => c.charCodeAt(0),
      )
    const enc = (buf: ArrayBuffer) =>
      btoa(String.fromCharCode(...new Uint8Array(buf)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
    const cred = (await navigator.credentials.create({
      publicKey: {
        ...o,
        challenge: b64(o.challenge),
        user: { ...o.user, id: b64(o.user.id) },
        excludeCredentials: [],
      },
    })) as PublicKeyCredential
    const r = cred.response as AuthenticatorAttestationResponse
    return {
      id: cred.id,
      rawId: enc(cred.rawId),
      type: cred.type,
      clientExtensionResults: {},
      response: {
        clientDataJSON: enc(r.clientDataJSON),
        attestationObject: enc(r.attestationObject),
        transports: r.getTransports(),
      },
    }
  }, options)
  const ver = await page.request.post(`${base}/api/auth/register/verify`, {
    data: { challengeId, response, name: 'E2E' },
    headers: { 'X-ACC-Request': '1', Origin: base },
  })
  expect(ver.ok()).toBe(true)
  expect((await ver.json()).recoveryCodes).toHaveLength(10)

  // a fresh context without the cookie sees the login screen
  const ctx = await page.context().browser()!.newContext()
  const p2 = await ctx.newPage()
  const cdp2 = await p2.context().newCDPSession(p2)
  await cdp2.send('WebAuthn.enable')
  await p2.goto(`${base}/`)
  await expect(p2.getByTestId('login')).toBeVisible()
  expect((await p2.request.get(`${base}/api/tools/status`)).status()).toBe(401)
  await ctx.close()

  // the original page (with session cookie) is signed in; log out and back in with the passkey
  await page.goto(`${base}/`)
  await expect(page.getByTestId('edition-badge')).toBeVisible()
  await page.request.post(`${base}/api/auth/logout`, {
    data: {},
    headers: { 'X-ACC-Request': '1', Origin: base },
  })
  await page.reload()
  await expect(page.getByTestId('login')).toBeVisible()
  await page.getByTestId('login-passkey').click()
  await expect(page.getByTestId('edition-badge')).toBeVisible()
  expect((await page.request.get(`${base}/api/tools/status`)).status()).toBe(200)
})
