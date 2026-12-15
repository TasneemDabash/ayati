import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env.AYATI_BROWSER;
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90000,
  expect: { timeout: 10000 },
  fullyParallel: true,
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.AYATI_BASE_URL ?? 'http://127.0.0.1:4173',
    timezoneId: 'Asia/Hebron',
    locale: 'ar',
    launchOptions: executablePath ? { executablePath } : undefined,
    actionTimeout: 12000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.AYATI_BASE_URL ? undefined : {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 15000,
  },
});
