import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
if (existsSync('.env')) process.loadEnvFile('.env');
export default defineConfig({
  testDir: './e2e-tests', workers: 1, retries: 0, timeout: 90000,
  expect: { timeout: 12000 },
  use: {
    baseURL: process.env.QUEUE_URL || 'https://queue-v2.dev.apu',
    channel: process.env.QUEUE_CHANNEL || 'chrome',
    locale: 'en-US', timezoneId: 'Asia/Jakarta',
    ignoreHTTPSErrors: process.env.QUEUE_IGNORE_HTTPS_ERRORS === 'true',
    screenshot: 'only-on-failure', trace: 'off',
  },
  reporter: [['list'], ['html', {outputFolder: 'playwright-report/queue', open:'never'}]],
  outputDir: 'test-results/queue',
});
