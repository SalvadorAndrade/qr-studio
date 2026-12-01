import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test'

const containerQa = process.env.QA_COMPOSE === '1'
const qaArtifacts = containerQa || process.env.QA_REPORT_ARTIFACTS === '1'
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173'
const reporter: PlaywrightTestConfig['reporter'] = qaArtifacts
  ? process.env.QA_STRESS_RUN === '1'
    ? [['list'], ['json', { outputFile: process.env.QA_JSON_REPORT ?? 'qa-artifacts/playwright-stress.json' }]]
    : [
        ['list'],
        ['json', { outputFile: process.env.QA_JSON_REPORT ?? 'qa-artifacts/playwright-results.json' }],
        ['html', { outputFolder: process.env.QA_PLAYWRIGHT_HTML_DIR ?? 'qa-artifacts/playwright-html', open: 'never' }],
      ]
  : process.env.CI ? 'github' : 'list'

export default defineConfig({
  testDir: './tests/e2e',
  // 4096 px export cases can allocate large surfaces; serialize browser tests
  // so the test runner does not create artificial cross-browser memory spikes.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  metadata: { qaRunId: process.env.QA_RUN_ID ?? 'unassigned', commit: process.env.GIT_COMMIT ?? 'unknown' },
  reporter,
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR ?? './test-results',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: containerQa ? undefined : {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
