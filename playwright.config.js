import { defineConfig } from '@playwright/test'

const baseline = process.env.SCOOPCAST_BASELINE
export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:4181',
    viewport: { width: 1280, height: 720 },
    ignoreHTTPSErrors: true,
    launchOptions: { executablePath: process.env.SCOOPCAST_BROWSER },
  },
  webServer: [
    { command: 'node scripts/serve-worker.mjs 4181', url: 'http://127.0.0.1:4181/api/healthz', reuseExistingServer: false },
    ...(baseline ? [
      { command: 'node scripts/serve.mjs "' + baseline + '" 4174', url: 'http://127.0.0.1:4174', reuseExistingServer: true },
      { command: 'node scripts/serve.mjs .cloudflare/output/v1/workers/default/assets 4175', url: 'http://127.0.0.1:4175', reuseExistingServer: false },
    ] : []),
  ],
})

