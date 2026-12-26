import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'

const BUILD_ID_LENGTH = 7

/** The publish workflow passes the commit in; on a laptop we ask git. */
function readBuildId(): string {
  const fromWorkflow = process.env.VITE_BUILD_SHA
  if (fromWorkflow) return fromWorkflow.slice(0, BUILD_ID_LENGTH)
  try {
    const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return sha.slice(0, BUILD_ID_LENGTH)
  } catch {
    // A source download has no git history, and it should still build.
    return 'local'
  }
}

export default defineConfig({
  // Relative paths let the same build run from the web root or the GitHub Pages subfolder.
  base: './',
  define: { __BUILD_ID__: JSON.stringify(readBuildId()) },
  // three.js alone is past Vite's 500 kB warning, and the game can't start without it.
  build: { chunkSizeWarningLimit: 1000 },
  // Fail on a busy port instead of quietly moving to another seat's port.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  // Some tests drive for minutes of game time, which takes a while on a busy laptop.
  test: { environment: 'node', include: ['tests/**/*.test.ts'], testTimeout: 60_000, hookTimeout: 60_000 },
})
