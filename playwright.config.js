import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://127.0.0.1:4188', screenshot: 'only-on-failure' },
  workers: 1,
  timeout: 45000,
  outputDir: '.context/tmp/test-results',
  projects: [
    { name: 'chrome', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4188 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4188',
    reuseExistingServer: false,
  },
})
