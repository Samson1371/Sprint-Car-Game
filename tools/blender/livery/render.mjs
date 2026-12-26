// Renders the paint schemes to WebP: node tools/blender/livery/render.mjs <font dir> <out dir>
// Needs playwright-core and sharp on NODE_PATH-style resolution (set ART_TOOLS to the folder that has node_modules).
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(resolve(process.env.ART_TOOLS ?? '.'), 'x.js'))
const { chromium } = require('playwright-core')
const sharp = require('sharp')
const [fontDir, outDir] = process.argv.slice(2).map((p) => resolve(p))
mkdirSync(outDir, { recursive: true })
const fonts = { 'Alfa Slab One': 'AlfaSlabOne.ttf', 'Racing Sans One': 'RacingSansOne.ttf', 'Passion One': 'PassionOne-Black.ttf', 'Kaushan Script': 'KaushanScript.ttf', 'Bowlby One': 'BowlbyOne.ttf', 'Barlow Condensed': 'BarlowCondensed-Bold.ttf' }
const css = Object.entries(fonts).map(([n, f]) => `@font-face{font-family:"${n}";font-weight:${n === 'Passion One' ? 900 : n.startsWith('Barlow') ? 700 : 400};src:url(data:font/ttf;base64,${readFileSync(join(fontDir, f)).toString('base64')})}`).join('\n')
const html = `<style>${css}</style>${Object.keys(fonts).map((n) => `<p style="font-family:'${n}';font-weight:${n === 'Passion One' ? 900 : n.startsWith('Barlow') ? 700 : 400}">x</p>`).join('')}`
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.setContent(html)
await page.addScriptTag({ path: join(here, 'liveries.js') })
const atlas = JSON.parse(readFileSync(join(here, '..', 'atlas.json'), 'utf8'))
for (const i of [0, 1, 2]) {
  const png = Buffer.from((await page.evaluate(([a, n]) => window.drawLivery(a, n), [atlas, i])).split(',')[1], 'base64')
  await sharp(png).webp({ quality: 84, smartSubsample: true }).toFile(join(outDir, `livery-${i}.webp`))
  await sharp(png).resize(1024).webp({ quality: 84, smartSubsample: true }).toFile(join(outDir, `livery-${i}-low.webp`))
}
await browser.close()
