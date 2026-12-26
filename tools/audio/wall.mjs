// Makes the two wall sounds from CC0 recordings: metal dragging along concrete, and the car hitting something solid.
// node tools/audio/wall.mjs <recordings dir> <out dir>. Needs ffmpeg on PATH. Get the recordings with sources.mjs.
// Prints where each one sits in the file, for src/view/audio/wall.ts.
import { mkdirSync } from 'node:fs'
import { Reel, closeLoop, decode, encode, level, peak } from './files.mjs'

const [from, to] = process.argv.slice(2)
if (!from || !to) throw new Error('node tools/audio/wall.mjs <recordings dir> <out dir>')
mkdirSync(to, { recursive: true })

const SCRAPE = { seconds: 1.3, fade: 0.25 }
const scrape = closeLoop(decode(from, 'scrape', { start: 0.05, seconds: SCRAPE.seconds + SCRAPE.fade, filters: 'highpass=f=90,equalizer=f=2236:t=q:w=12:g=-12,equalizer=f=1121:t=q:w=12:g=-8,lowpass=f=6500' }), SCRAPE.seconds, SCRAPE.fade)

// A deep thump from a car door, with sheet metal ringing on after it.
const HIT_SECONDS = 0.9
const thump = decode(from, 'thump', { start: 0.085, seconds: HIT_SECONDS, filters: 'highpass=f=35,asetrate=33000,aresample=48000,lowpass=f=1500' })
const clang = decode(from, 'clang', { start: 0.175, seconds: HIT_SECONDS, filters: 'highpass=f=120,asetrate=38000,aresample=48000,lowpass=f=5000,afade=t=out:st=0.25:d=0.6' })
const thumpPeak = peak(thump), clangPeak = peak(clang)
const hit = Float32Array.from({ length: Math.max(thump.length, clang.length) }, (_, i) => (thump[i] ?? 0) / thumpPeak + (0.45 * (clang[i] ?? 0)) / clangPeak)
const hitPeak = peak(hit), scrapeGain = 0.16 / level(scrape)

const reel = new Reel()
console.log('scrape', reel.add(scrape.map((v) => v * scrapeGain), true), SCRAPE.seconds)
console.log('hit', reel.add(hit.map((v) => (v / hitPeak) * 0.9), false), hit.length / 48000)
encode(to, 'wall', reel.join(), { opus: '64k', aac: '80k' })
