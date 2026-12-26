// Lets plain Node run the game's TypeScript files: finds the .ts their imports leave off, and turns enums into code.
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

process.removeAllListeners('warning') // Node warns that this feature is new
registerHooks({
  resolve(specifier, context, next) {
    if (/^\.{1,2}\//.test(specifier) && context.parentURL?.endsWith('.ts')) {
      for (const end of ['', '.ts', '/index.ts', '.js']) {
        const url = new URL(specifier + end, context.parentURL)
        if (fs.statSync(fileURLToPath(url), { throwIfNoEntry: false })?.isFile()) return next(url.href, url.pathname.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context)
      }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (!url.endsWith('.ts')) return next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context)
    return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(fs.readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' }) }
  },
})
