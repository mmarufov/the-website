import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'
export default defineConfig({
  workers: 1,
  timeout: 48000,
  expect: { timeout: 7500 },
  use: {
    baseURL: 'http://127.0.0.1:4188',
    viewport: { width: 1320, height: 820 },
    screenshot: 'only-on-failure',
  },
  outputDir: existsSync('../.context') ? '../.context/tmp/second/tests' : '.context/tmp/second/tests',
  projects: [
    { name: 'chrome', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run preview -- --port 4188 --host 127.0.0.1 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4188/',
    reuseExistingServer: false,
  },
})
