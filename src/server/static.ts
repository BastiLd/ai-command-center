import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'
import type { MiddlewareHandler } from 'hono'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
}

async function isFile(p: string) {
  try {
    return (await stat(p)).isFile()
  } catch {
    return false
  }
}

/**
 * Serves the built client. Hashed assets (/assets/*) are immutable, index.html is no-cache, and
 * unknown non-/api paths without a file extension fall back to index.html (SPA).
 */
export function serveClient(staticDir: string): MiddlewareHandler {
  const root = resolve(staticDir)
  return async (c, next) => {
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') return next()
    const urlPath = c.req.path
    if (urlPath === '/api' || urlPath.startsWith('/api/')) return next()

    let rel: string
    try {
      rel = decodeURIComponent(urlPath)
    } catch {
      return c.text('Bad request', 400)
    }
    if (rel.includes('\0')) return c.text('Bad request', 400)
    const candidate = normalize(join(root, rel))
    if (candidate !== root && !candidate.startsWith(root + sep)) return c.text('Not found', 404)

    let file = candidate
    if (!(await isFile(file))) {
      if (extname(rel) !== '') return c.text('Not found', 404)
      file = join(root, 'index.html')
      if (!(await isFile(file))) {
        return c.text('Client not built. Run "npm run build" first.', 503)
      }
    }

    // index.html, the service worker and the manifest must always be revalidated (app updates)
    const isIndex =
      file === join(root, 'index.html') ||
      ['/sw.js', '/manifest.webmanifest', '/theme-boot.js'].includes(rel)
    const isHashed = rel.startsWith('/assets/')
    c.header('Content-Type', TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream')
    c.header(
      'Cache-Control',
      isIndex
        ? 'no-cache'
        : isHashed
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=3600',
    )
    if (c.req.method === 'HEAD') return c.body(null, 200)
    return c.body(await readFile(file), 200)
  }
}
