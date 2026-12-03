import type { MiddlewareHandler } from 'hono'
import { apiError } from '../errors'

export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

/** Strips the port from a Host / URL host value and lower-cases it. Keeps IPv6 brackets. */
export function hostname(hostHeader: string): string {
  const h = hostHeader.trim().toLowerCase()
  if (h.startsWith('[')) {
    const end = h.indexOf(']')
    return end === -1 ? h : h.slice(0, end + 1)
  }
  const colon = h.lastIndexOf(':')
  return colon === -1 ? h : h.slice(0, colon)
}

/** DNS-rebinding guard: only known host names may reach the server. */
export function hostCheck(allowedHosts: readonly string[]): MiddlewareHandler {
  const allowed = new Set(allowedHosts.map((h) => h.toLowerCase()))
  return async (c, next) => {
    const host = c.req.header('host')
    if (!host) return apiError(c, 421, 'host_missing', 'Missing Host header')
    if (!allowed.has(hostname(host))) {
      return apiError(c, 403, 'host_not_allowed', 'Host not allowed')
    }
    await next()
  }
}

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** CSRF: state-changing requests need a same-site Origin (if sent) and X-ACC-Request: 1. */
export function csrf(allowedHosts: readonly string[]): MiddlewareHandler {
  const allowed = new Set(allowedHosts.map((h) => h.toLowerCase()))
  return async (c, next) => {
    if (UNSAFE.has(c.req.method)) {
      const origin = c.req.header('origin')
      if (origin !== undefined) {
        let ok: boolean
        try {
          ok = origin !== 'null' && allowed.has(hostname(new URL(origin).host))
        } catch {
          ok = false
        }
        if (!ok) return apiError(c, 403, 'origin_not_allowed', 'Origin not allowed')
      }
      if (c.req.header('x-acc-request') !== '1') {
        return apiError(c, 403, 'csrf_header_missing', 'Missing X-ACC-Request header')
      }
    }
    await next()
  }
}

export function securityHeaders(): MiddlewareHandler {
  return async (c, next) => {
    await next()
    c.header('Content-Security-Policy', CSP)
    c.header('X-Content-Type-Options', 'nosniff')
    c.header('Referrer-Policy', 'no-referrer')
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    c.header('Cross-Origin-Opener-Policy', 'same-origin')
    c.header('X-Frame-Options', 'DENY')
  }
}
