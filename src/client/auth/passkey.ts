import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { api } from '@/client/lib/api'

export interface AuthStatus {
  setup: boolean
  local: boolean
  authenticated: boolean
  passkeys: number
}

export const authStatus = () => api<AuthStatus>('/auth/status')

/** Registers a passkey (first one needs the setup code). Returns recovery codes for the first passkey. */
export async function registerPasskey(
  name: string,
  setupToken?: string,
): Promise<string[] | undefined> {
  const { options, challengeId } = await api<{
    options: Parameters<typeof startRegistration>[0]['optionsJSON']
    challengeId: string
  }>('/auth/register/options', {
    method: 'POST',
    body: JSON.stringify({ name, ...(setupToken ? { setupToken } : {}) }),
  })
  const response = await startRegistration({ optionsJSON: options })
  const r = await api<{ ok: boolean; recoveryCodes?: string[] }>('/auth/register/verify', {
    method: 'POST',
    body: JSON.stringify({ challengeId, response, name }),
  })
  return r.recoveryCodes
}

export async function loginWithPasskey(): Promise<void> {
  const { options, challengeId } = await api<{
    options: Parameters<typeof startAuthentication>[0]['optionsJSON']
    challengeId: string
  }>('/auth/login/options', { method: 'POST', body: '{}' })
  const response = await startAuthentication({ optionsJSON: options })
  await api('/auth/login/verify', {
    method: 'POST',
    body: JSON.stringify({ challengeId, response }),
  })
}

export const loginWithRecovery = (code: string) =>
  api<{ ok: boolean; remaining: number }>('/auth/recover', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
export const logout = () => api('/auth/logout', { method: 'POST', body: '{}' })
