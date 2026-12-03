import { readFileSync } from 'node:fs'

declare const __ACC_VERSION__: string | undefined

function readPackageVersion(): string {
  try {
    const pkg = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    ) as { version?: string }
    return pkg.version ?? '0.0.0'
  } catch {
    return '0.0.0'
  }
}

/** Injected by tooling/build-server.mjs; read from package.json in dev (tsx). */
export const VERSION: string =
  typeof __ACC_VERSION__ === 'string' ? __ACC_VERSION__ : readPackageVersion()
