import { defineConfig, devices } from '@playwright/test'

const PORT = 3100
const DEV_SERVER_PORT = 3101
const DEV_CLIENT_PORT = 5199

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'chrome', use: devices['Desktop Chrome'], testIgnore: 'dev.spec.ts' },
    { name: 'firefox', use: devices['Desktop Firefox'], testIgnore: 'dev.spec.ts' },
    { name: 'safari', use: devices['Desktop Safari'], testIgnore: 'dev.spec.ts' },
    {
      name: 'dev',
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${DEV_CLIENT_PORT}` },
      testMatch: 'dev.spec.ts',
    },
  ],
  webServer: [
    {
      command: 'npm run build && npm start',
      url: `http://localhost:${PORT}`,
      env: { PORT: String(PORT), DB_PATH: ':memory:' },
    },
    {
      command: 'npm run dev:server',
      port: DEV_SERVER_PORT,
      env: { PORT: String(DEV_SERVER_PORT), DB_PATH: ':memory:' },
    },
    {
      // Vite allows one development server per project, and `npm run dev` may be open already.
      command: `npm run dev:client -- --port ${DEV_CLIENT_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${DEV_CLIENT_PORT}`,
      env: { PORT: String(DEV_SERVER_PORT) },
    },
  ],
})
