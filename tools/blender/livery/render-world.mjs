// Renders the signs, trees and fence to WebP: node tools/blender/livery/render-world.mjs <font dir> <out dir> <photo dir>
// Needs playwright-core and sharp on NODE_PATH-style resolution (set ART_TOOLS to the folder that has node_modules).
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(resolve(process.env.ART_TOOLS ?? '.'), 'x.js'))
const { chromium } = require('playwright-core')
const sharp = require('sharp')
const [fontDir, outDir, photoDir] = process.argv.slice(2).map((p) => resolve(p))
mkdirSync(outDir, { recursive: true })
const fonts = { 'Alfa Slab One': 'AlfaSlabOne.ttf', 'Racing Sans One': 'RacingSansOne.ttf', 'Passion One': 'PassionOne-Black.ttf', 'Kaushan Script': 'KaushanScript.ttf', 'Bowlby One': 'BowlbyOne.ttf', 'Barlow Condensed': 'BarlowCondensed-Bold.ttf', 'Oleo Script': 'OleoScript-Bold.ttf', 'Cabin Sketch': 'CabinSketch-Bold.ttf' }
const css = Object.entries(fonts).map(([n, f]) => `@font-face{font-family:"${n}";font-weight:${n === 'Passion One' ? 900 : n.startsWith('Barlow') ? 700 : 400};src:url(data:font/ttf;base64,${readFileSync(join(fontDir, f)).toString('base64')})}`).join('\n')
const html = `<style>${css}</style>${Object.keys(fonts).map((n) => `<p style="font-family:'${n}';font-weight:${n === 'Passion One' ? 900 : n.startsWith('Barlow') ? 700 : 400}">x</p>`).join('')}`
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.setContent(html)
for (const script of ['trucks.js', 'world.js']) await page.addScriptTag({ path: join(here, script) })
const atlas = JSON.parse(readFileSync(join(here, '..', 'world-atlas.json'), 'utf8'))
// CC0 photos (see fetch_photos.py), made small enough to hand to the page.
const photo = async (name, map, size) => `data:image/png;base64,${(await sharp(join(photoDir, name, `${map}.jpg`)).resize(size, size).png().toBuffer()).toString('base64')}`
const photos = {
  wood: await photo('weathered_planks', 'Diffuse', 256), tin: await photo('worn_corrugated_iron', 'Diffuse', 256), shutter: await photo('painted_metal_shutter', 'Diffuse', 256),
  brushed: await photo('Metal009', 'Color', 256), concrete: await photo('Concrete042A', 'Color', 512), worn: await photo('PaintedMetal006', 'Color', 512),
}
const decode = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64')
const world = decode(await page.evaluate(([a, p]) => window.drawWorld(a, p), [atlas, photos]))
await sharp(world).webp({ quality: 82, smartSubsample: true }).toFile(join(outDir, 'world.webp'))
await sharp(world).resize(1024).webp({ quality: 84, smartSubsample: true }).toFile(join(outDir, 'world-low.webp'))
await sharp(decode(await page.evaluate(() => window.drawTrees()))).webp({ quality: 60, alphaQuality: 80 }).toFile(join(outDir, 'trees.webp'))
// Chain-link, straight from the photo: its wire as the see-through part. One picture is 0.8 m of fence.
const wire = await sharp(join(photoDir, 'Fence003', 'Opacity.jpg')).resize(512, 512).greyscale().toColourspace('b-w').raw().toBuffer()
const steel = await sharp(join(photoDir, 'Fence003', 'Color.jpg')).resize(512, 512).removeAlpha().raw().toBuffer()
const mesh = Buffer.alloc(512 * 512 * 4)
for (let i = 0; i < wire.length; i++) mesh.set([steel[i * 3], steel[i * 3 + 1], steel[i * 3 + 2], wire[i]], i * 4)
await sharp(mesh, { raw: { width: 512, height: 512, channels: 4 } }).webp({ quality: 40, alphaQuality: 80 }).toFile(join(outDir, 'fence.webp'))
await browser.close()
