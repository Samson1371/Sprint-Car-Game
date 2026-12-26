// Turns the baked ground light (raw bytes from build_track.py) into WebP. node pack-light.mjs <dir with light.raw> <out dir>
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const sharp = createRequire(join(resolve(process.env.ART_TOOLS ?? '.'), 'x.js'))('sharp')
const [src, out] = process.argv.slice(2)
for (const name of ['light', ...(process.argv[4] ? [process.argv[4]] : [])]) {
  const { w, h } = JSON.parse(readFileSync(join(src, `${name}.json`), 'utf8'))
  const raw = () => sharp(readFileSync(join(src, `${name}.raw`)), { raw: { width: w, height: h, channels: 3 } })
  // A light blur hides the last of the sampling noise without softening the pools.
  await raw().blur(0.8).webp({ quality: 88 }).toFile(join(out, name === 'light' ? 'track-light.webp' : `${name}.webp`))
  if (name === 'light') await raw().blur(0.8).resize(Math.round(w / 2)).webp({ quality: 88 }).toFile(join(out, 'track-light-low.webp'))
}
