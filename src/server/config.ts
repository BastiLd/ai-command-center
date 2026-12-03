import { z } from 'zod'
import { resolveDataDir, resolveStaticDir } from '../../scripts/lib/paths.mjs'

const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const
export type LogLevel = (typeof LOG_LEVELS)[number]

const EnvSchema = z.object({
  ACC_HOST: z.string().min(1).default('127.0.0.1'),
  ACC_PORT: z.coerce.number().int().min(1).max(65535).default(8420),
  ACC_DATA_DIR: z.string().optional(),
  ACC_ALLOWED_HOSTS: z.string().default(''),
  ACC_STATIC_DIR: z.string().optional(),
  ACC_LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  ACC_OLLAMA_URL: z.string().url().default('http://127.0.0.1:11434'),
})

export interface Config {
  host: string
  port: number
  dataDir: string
  /** lower-case host names without port, including the loopback defaults */
  allowedHosts: string[]
  staticDir: string
  logLevel: LogLevel
  ollamaUrl: string
}

export const DEFAULT_ALLOWED_HOSTS = ['localhost', '127.0.0.1', '[::1]']

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid configuration: ${issues}`)
  }
  const e = parsed.data
  const extra = e.ACC_ALLOWED_HOSTS.split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
  return {
    host: e.ACC_HOST,
    port: e.ACC_PORT,
    dataDir: resolveDataDir(env),
    allowedHosts: [...new Set([...DEFAULT_ALLOWED_HOSTS, ...extra])],
    staticDir: resolveStaticDir(env),
    logLevel: e.ACC_LOG_LEVEL,
    ollamaUrl: e.ACC_OLLAMA_URL.endsWith('/') ? e.ACC_OLLAMA_URL.slice(0, -1) : e.ACC_OLLAMA_URL,
  }
}
