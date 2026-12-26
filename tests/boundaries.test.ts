import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// What each part of the code must not touch. The app wires the parts together, so only it may import the view.
const RULES = [
  { part: 'core', imports: /from ['"](three|.*\/(view|app)\b)/, globals: /\b(window|document|navigator|performance|AudioContext|Math\.random|Date\.now)\b/ },
  { part: 'shared', imports: /from ['"](three|.*\/(app|core)\b)/, globals: null },
  { part: 'view', imports: /from ['"].*\/(app|core)\//, globals: null },
  { part: 'app', imports: /from ['"](three|.*\/view\/)/, globals: null },
] as const

function problemsIn(source: string, rule: (typeof RULES)[number]): string[] {
  // Comments may name anything.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  return code.split('\n').filter((line) => {
    // The seam itself, shared/view.ts, is open to everyone.
    if (/shared\/view['"]/.test(line)) return false
    return rule.imports.test(line) || rule.globals?.test(line)
  })
}

describe('code boundaries', () => {
  it.each(RULES)('$part stays inside its own part', (rule) => {
    for (const file of globSync(`src/${rule.part}/**/*.ts`)) {
      expect(problemsIn(readFileSync(file, 'utf8'), rule), file).toEqual([])
    }
  })

  it('catches the simulation reaching for the screen, a clock or chance', () => {
    const core = RULES[0]
    expect(problemsIn("import { Vector3 } from 'three'", core)).toHaveLength(1)
    expect(problemsIn("import { createView } from '../view'", core)).toHaveLength(1)
    expect(problemsIn('const now = performance.now()', core)).toHaveLength(1)
    expect(problemsIn('const luck = Math.random()', core)).toHaveLength(1)
    expect(problemsIn("import type { Settings } from '../shared/view'", core)).toEqual([])
  })
})
