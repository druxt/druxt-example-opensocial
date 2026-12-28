// Playwright for the smoke spec, smoke.spec.mjs: one browser, against the
// site on its mock. Playwright is this directory's own package, so that the
// site's install does not carry a browser's tools: `npm ci --prefix test`.
//
// With nothing named, it starts the site as `npm run dev` does, on
// SMOKE_PORT or 3000, and waits for the port to answer. The loading page is
// what answers first, so the spec waits for the site after that. With
// SMOKE_BASE_URL it tests the site already running there, and starts nothing.
//
// With SMOKE_BUILT it builds the site and serves that. The development server
// loads the site's own files again for each page it draws, so only the built
// site can show something kept from one reader's page to the next.
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { defineConfig, devices } from '@playwright/test'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const port = Number(process.env.SMOKE_PORT) || 3000
const built = Boolean(process.env.SMOKE_BUILT)
const baseURL = process.env.SMOKE_BASE_URL || `http://localhost:${port}`

export default defineConfig({
  testDir: here,
  testMatch: '**/*.spec.mjs',
  outputDir: resolve(root, 'reports/smoke'),
  timeout: 90000,
  expect: { timeout: 15000 },
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [
        ['list'],
        [
          'junit',
          { outputFile: resolve(root, built ? 'reports/smoke-built.xml' : 'reports/smoke.xml') },
        ],
      ]
    : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.SMOKE_BASE_URL
    ? undefined
    : {
        command: built
          ? `npm run build && npm run dev -- start --port ${port}`
          : `npm run dev -- dev --port ${port}`,
        cwd: root,
        url: baseURL,
        stdout: 'pipe',
        timeout: 300000,
        gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
      },
})
