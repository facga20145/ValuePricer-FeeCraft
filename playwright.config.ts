import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

/**
 * Pruebas E2E contra el build de producción (vite preview), con el mismo
 * base path que GitHub Pages. Las APIs externas se simulan en e2e/fixtures.ts.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/ValuePricer-FeeCraft/`,
    locale: 'es-PE',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/ValuePricer-FeeCraft/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
