import type { LogLevel } from './config'

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }

export interface Logger {
  debug(msg: string, data?: Record<string, unknown>): void
  info(msg: string, data?: Record<string, unknown>): void
  warn(msg: string, data?: Record<string, unknown>): void
  error(msg: string, data?: Record<string, unknown>): void
}

/** JSON-lines logger. Never pass search terms or keys in `data`. */
export function createLogger(level: LogLevel, write: (line: string) => void = console.log): Logger {
  const log = (l: LogLevel) => (msg: string, data?: Record<string, unknown>) => {
    if (ORDER[l] < ORDER[level]) return
    write(JSON.stringify({ t: new Date().toISOString(), level: l, msg, ...data }))
  }
  return { debug: log('debug'), info: log('info'), warn: log('warn'), error: log('error') }
}

export const silentLogger: Logger = { debug() {}, info() {}, warn() {}, error() {} }
