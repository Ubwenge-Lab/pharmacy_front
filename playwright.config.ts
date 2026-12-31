import { defineConfig, devices } from '@playwright/test';

/**
 * Role-level end-to-end checks against a locally running build.
 *
 * Deliberately narrow: each spec proves one role can reach its home surface and
 * see real rows from the seeded database. It is a smoke net, not a replacement
 * for the flow-specific checks in the docs.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { outputFolder: 'e2e-report', open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1400, height: 900 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
