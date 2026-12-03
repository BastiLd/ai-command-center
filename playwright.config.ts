import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

const PORT = 8421
const dataDir = mkdtempSync(join(tmpdir(), 'acc-e2e-'))

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'node_modules/.cache/playwright/results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'node_modules/.cache/playwright/report', open: 'never' }],
  ],
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  // Locally you can reuse an installed browser instead of downloading one: PW_CHANNEL=chrome (or msedge)
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
      },
    },
  ],
  webServer: {
    command: 'node dist/server/index.mjs',
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    env: {
      ACC_PORT: String(PORT),
      ACC_DATA_DIR: dataDir,
      ACC_STATIC_DIR: join(process.cwd(), 'dist', 'client'),
      ACC_LOG_LEVEL: 'warn',
    },
  },
})
