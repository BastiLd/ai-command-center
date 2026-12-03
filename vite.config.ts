import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { accThemes } from './tooling/vite-plugin-themes.ts'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

export default defineConfig(({ mode }) => {
  const lite = mode === 'lite'
  return {
    base: lite ? '/ai-command-center/' : '/',
    plugins: [
      react(),
      tailwindcss(),
      accThemes(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src/client',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        injectRegister: false,
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
        manifest: {
          name: 'AI Command Center',
          short_name: 'Command Center',
          description: 'Web desktop for OSINT, security checks and homelab',
          lang: 'de',
          start_url: './',
          scope: './',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone'],
          background_color: '#16181d',
          theme_color: '#16181d',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'icons/maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            { name: 'Lookup', url: './?open=lookup' },
            { name: 'Phishing-Check', url: './?layout=phishing' },
            { name: 'KI-Assistent', url: './?open=ai-chat' },
          ],
        },
      }),
    ],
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
