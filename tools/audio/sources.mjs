// The recordings our sounds are made from. All are CC0 on their own pages, which docs/ASSETS.md links.
// These are the site's own 128 kbit MP3 copies. The files are not in this repository: node tools/audio/sources.mjs <dir> gets them.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SOURCES = {
  crowd: 'https://cdn.freesound.org/previews/360/360703_3471835-hq.mp3',
  farCars: 'https://cdn.freesound.org/previews/260/260886_3354618-hq.mp3',
  engine: 'https://cdn.freesound.org/previews/213/213976_2214631-hq.mp3',
  backfire: 'https://cdn.freesound.org/previews/385/385935_7097737-hq.mp3',
  scrape: 'https://cdn.freesound.org/previews/321/321488_5485024-hq.mp3',
  thump: 'https://cdn.freesound.org/previews/340/340539_4959511-hq.mp3',
  clang: 'https://cdn.freesound.org/previews/321/321482_5485024-hq.mp3',
}

export const sourcePath = (dir, name) => join(resolve(dir), new URL(SOURCES[name]).pathname.split('/').pop())

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2]
  if (!dir) throw new Error('Say which folder to put the recordings in')
  mkdirSync(dir, { recursive: true })
  await Promise.all(Object.keys(SOURCES).map(async (name) => {
    const path = sourcePath(dir, name)
    if (existsSync(path)) return
    const response = await fetch(SOURCES[name])
    if (!response.ok) throw new Error(`${SOURCES[name]}: ${response.status}`)
    writeFileSync(path, Buffer.from(await response.arrayBuffer()))
  }))
}
