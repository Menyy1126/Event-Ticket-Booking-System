import { defineConfig } from '@playwright/test';

const backendDirectory = `${process.cwd()}/backend`;
const frontendDirectory = `${process.cwd()}/frontend`;

if (!process.env['TEST_DATABASE_URL']) {
  throw new Error('Load backend/.env before running E2E tests so TEST_DATABASE_URL is available.');
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5174',
    browserName: 'chromium',
    channel: 'msedge',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node --env-file=.env test/e2e/start-test-server.mjs',
      cwd: backendDirectory,
      url: 'http://localhost:4001/health',
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        TEST_DATABASE_URL: process.env['TEST_DATABASE_URL'],
        DATABASE_URL: process.env['TEST_DATABASE_URL'],
        PORT: '4001',
        CORS_ORIGIN: 'http://localhost:5174',
      },
    },
    {
      command: 'npm run dev -- --host localhost --port 5174 --strictPort',
      cwd: frontendDirectory,
      url: 'http://localhost:5174',
      timeout: 120_000,
      reuseExistingServer: false,
      env: { VITE_API_BASE_URL: 'http://localhost:4001' },
    },
  ],
});
