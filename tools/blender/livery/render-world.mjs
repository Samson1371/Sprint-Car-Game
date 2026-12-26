// Renders the signs, trees and fence to WebP: node tools/blender/livery/render-world.mjs <font dir> <out dir>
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
const fonts = { 'Alfa Slab One': 'AlfaSlabOne.ttf', 'Racing Sans One': 'RacingSansOne.ttf', 'Passion One': 'PassionOne-Black.ttf', 'Kaushan Script': 'KaushanScript.ttf', 'Bowlby One': 'BowlbyOne.ttf', 'Barlow Condensed': 'BarlowCondensed-Bold.ttf', 'Oleo Script': 'OleoScript-Bold.ttf', 'Cabin Sketch': 'CabinSketch-Bold.ttf' }
const css = Object.entries(fonts).map(([n, f]) => `@font-face{font-family:"${n}";font-weight:${n === 'Passion One' ? 900 : n.startsWith('Barlow') ? 700 : 400};src:url(data:font/ttf;base64,${readFileSync(join(fontDir, f)).toString('base64')})}`).join('\n')
const html = `<style>${css}</style>${Object.keys(fonts).map((n) => `<p style="font-family:'${n}';font-weight:${n === 'Passion One' ? 900 : n.startsWith('Barlow') ? 700 : 400}">x</p>`).join('')}`
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.setContent(html)
await page.addScriptTag({ path: join(here, 'world.js') })
const atlas = JSON.parse(readFileSync(join(here, '..', 'world-atlas.json'), 'utf8'))
const decode = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64')
const world = decode(await page.evaluate((a) => window.drawWorld(a), atlas))
await sharp(world).webp({ quality: 82, smartSubsample: true }).toFile(join(outDir, 'world.webp'))
await sharp(world).resize(1024).webp({ quality: 84, smartSubsample: true }).toFile(join(outDir, 'world-low.webp'))
await sharp(decode(await page.evaluate(() => window.drawTrees()))).webp({ quality: 60, alphaQuality: 80 }).toFile(join(outDir, 'trees.webp'))
await sharp(decode(await page.evaluate(() => window.drawFence()))).webp({ quality: 70, alphaQuality: 90 }).toFile(join(outDir, 'fence.webp'))
await browser.close()
