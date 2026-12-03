import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import { accThemes } from './tooling/vite-plugin-themes.ts'

export default defineConfig({
  plugins: [accThemes()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  define: {
    __APP_VERSION__: JSON.stringify('0.0.0-test'),
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'client',
          environment: 'jsdom',
          include: ['src/client/**/*.test.{ts,tsx}'],
          setupFiles: ['src/client/test/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: [
            'src/server/**/*.test.ts',
            'src/shared/**/*.test.ts',
            'scripts/**/*.test.{ts,mjs}',
            'tooling/**/*.test.{ts,mjs}',
          ],
        },
      },
    ],
  },
})
