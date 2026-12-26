import { createHash } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'
import site from './vite.config.ts'

// A port per worktree (4200 to 4999, none blocked by a browser), so sessions testing at the same
// time never open each other's build.
const hash = createHash('sha1')
  .update(import.meta.dirname)
  .digest()
  .readUInt16BE(0)
const port = 4200 + (hash % 800)
const url = `http://127.0.0.1:${port}${site.base}`
// Set only to check the live address after a release (e2e/requests.spec.ts).
const live = process.env.LIVE_URL

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  // The HTML reporter starts a web server when a test fails.
  reporter: 'list',
  use: { baseURL: live ?? url },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
    // The installed Edge, for printing only: otherwise it is the same engine as Chromium.
    { name: 'edge', testMatch: 'print.spec.ts', use: { channel: 'msedge' } },
  ],
  webServer: live
    ? undefined
    : {
        command: `npm run build && npx vite preview --host 127.0.0.1 --port ${port} --strictPort`,
        url,
        reuseExistingServer: false,
      },
})
