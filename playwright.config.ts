import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:4321';

export default defineConfig({
  testDir: 'tests',
  forbidOnly: true,
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  use: {
    baseURL,
    // Tests must not depend on the analytics service being up.
    launchOptions: { args: ['--host-resolver-rules=MAP cloud.umami.is ~NOTFOUND'] },
  },
  webServer: { command: 'bun run preview', url: baseURL },
});
