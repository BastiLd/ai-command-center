// Bundles src/server → dist/server/index.mjs (self-contained: needs no node_modules at runtime).
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('..', import.meta.url))
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

await build({
  entryPoints: [`${root}src/server/index.ts`],
  outfile: `${root}dist/server/index.mjs`,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  sourcemap: true,
  legalComments: 'linked',
  alias: { '@': `${root}src` },
  define: { __ACC_VERSION__: JSON.stringify(pkg.version) },
  banner: {
    js: "import { createRequire as __accCreateRequire } from 'node:module'; const require = __accCreateRequire(import.meta.url);",
  },
  logLevel: 'info',
})
