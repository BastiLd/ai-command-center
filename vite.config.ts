import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { accThemes } from './tooling/vite-plugin-themes.ts'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

export default defineConfig(({ mode }) => {
  const lite = mode === 'lite'
  return {
    base: lite ? '/ai-command-center/' : '/',
    plugins: [react(), tailwindcss(), accThemes()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    build: {
      outDir: lite ? 'dist/lite' : 'dist/client',
      emptyOutDir: true,
      sourcemap: true,
      target: 'es2023',
      // Never inline fonts as data: URLs – the CSP only allows font-src 'self'.
      assetsInlineLimit: (file: string) => (/\.(woff2?|ttf)$/.test(file) ? false : undefined),
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: lite ? undefined : { '/api': 'http://127.0.0.1:8420' },
    },
  }
})
