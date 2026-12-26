import { defineConfig } from 'vitest/config'

/** The crash bots (AC-1.20). They take a few minutes, so they stay out of npm test. The worst cases are printed at the end. */
export default defineConfig({
  test: { environment: 'node', include: ['tests/bots/*.bots.ts'], testTimeout: 60_000, silent: false },
})
