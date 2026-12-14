import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/ValuePricer-FeeCraft/',
  test: {
    // Las pruebas E2E (Playwright) se corren con `pnpm test:e2e`.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
