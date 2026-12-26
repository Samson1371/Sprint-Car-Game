// Makes the night-at-the-track loop from nothing but maths: a crowd murmur, crickets, a generator and one car a long way off.
// node tools/audio/ambience.mjs <out dir>. Needs ffmpeg on PATH.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const RATE = 32000
const SECONDS = 24
/** Copied from the other end of the loop on each side, so the join never clicks whatever the file format pads on. */
const ROLL = 0.5
const N = RATE * SECONDS
const TAU = Math.PI * 2
const out = resolve(process.argv[2])
mkdirSync(out, { recursive: true })

let seed = 20261225
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Second-order filter, run round the loop twice so the end flows into the start. */
function filter(input, kind, hz, q) {
  const w = (TAU * hz) / RATE, alpha = Math.sin(w) / (2 * q), c = Math.cos(w)
  const b = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [alpha, 0, -alpha]
  const output = new Float32Array(N)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < N * 2; i++) {
    const x = input[i % N], y = (b[0] * x + b[1] * x1 + b[2] * x2 + 2 * c * y1 - (1 - alpha) * y2) / (1 + alpha)
    x2 = x1; x1 = x; y2 = y1; y1 = y
    output[i % N] = y
  }
  return output
}
const noise = () => Float32Array.from({ length: N }, () => random() * 2 - 1)
/** Slow random swell that repeats exactly once per loop. */
function swell(points, floor) {
  const p = Array.from({ length: points }, () => random())
  return (i) => {
    const x = (i / N) * points, k = Math.floor(x), f = x - k, s = f * f * (3 - 2 * f)
    return floor + (1 - floor) * (p[k % points] * (1 - s) + p[(k + 1) % points] * s)
  }
}
const left = new Float32Array(N), right = new Float32Array(N)
function mix(sound, gain, pan) {
  const l = gain * Math.cos(((pan + 1) * Math.PI) / 4), r = gain * Math.sin(((pan + 1) * Math.PI) / 4)
  for (let i = 0; i < N; i++) { left[i] += sound[i] * l; right[i] += sound[i] * r }
}

// Crowd: thirty far-off talkers. Each is a buzzy voice through two mouth shapes, chopped into syllables, too blurred to make out.
for (let v = 0; v < 30; v++) {
  const pitch = 95 + random() * 130, breath = noise(), voice = new Float32Array(N), phrase = swell(9 + Math.floor(random() * 8), 0), syllable = swell(Math.round(SECONDS * (3.2 + random() * 2)), 0), tune = swell(40, 0)
  let phase = random()
  for (let i = 0; i < N; i++) {
    phase = (phase + (pitch * (0.88 + 0.28 * tune(i))) / RATE) % 1
    const open = Math.max(0, phrase(i) - 0.42) * 1.7 * syllable(i) ** 1.5
    voice[i] = ((phase * 2 - 1) * 0.75 + breath[i] * 0.30) * open
  }
  const a = filter(voice, 'band', 380 + random() * 340, 3), b = filter(voice, 'band', 1000 + random() * 800, 4)
  for (let i = 0; i < N; i++) a[i] = a[i] + b[i] * 0.45
  mix(filter(a, 'low', 1700, 0.7), 0.16, random() * 1.6 - 0.8)
}
// The wash of everyone else behind them.
{
  const body = filter(filter(noise(), 'band', 520, 0.8), 'low', 1300, 0.7), air = filter(noise(), 'band', 260, 0.6), move = swell(10, 0.6), wide = swell(7, 0.6)
  mix(body.map((x, i) => x * move(i)), 0.085, -0.45)
  mix(body.map((_, i) => body[(i + 7919) % N] * wide(i)), 0.085, 0.45)
  mix(air, 0.05, 0)
}
// Crickets in the grass past the pits.
for (const [hz, rate, pan, gain] of [[4310, 2.0, -0.8, 0.0075], [4620, 2.375, 0.7, 0.006], [4050, 1.75, 0.25, 0.004]]) {
  const chirps = Math.round(rate * SECONDS), sing = swell(8, 0), s = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const f = ((i / N) * chirps) % 1
    const pulse = f < 0.36 ? Math.max(0, Math.sin(f / 0.36 * Math.PI * 3)) ** 1.5 : 0
    s[i] = Math.sin((TAU * Math.round(hz * SECONDS) * i) / N) * pulse * (sing(i) > 0.3 ? 1 : 0.35)
  }
  mix(s, gain, pan)
}
// Light-plant generator behind the stands: a diesel thump under a mains hum.
{
  const s = new Float32Array(N), load = swell(12, 0.8)
  for (let i = 0; i < N; i++) { const t = i / N; const at = (hz) => Math.sin(TAU * Math.round(hz * SECONDS) * t); s[i] = (at(60) * 0.5 + at(120) * 0.36 + at(180) * 0.12 + at(30) * 0.35 * (0.6 + 0.4 * at(15))) * load(i) }
  mix(filter(s, 'low', 240, 0.7), 0.045, 0.35)
}
// One engine on the far side of the pits, blipped twice. Heard through a lot of night air.
{
  const s = new Float32Array(N), rough = noise()
  let phase = 0
  for (let i = 0; i < N; i++) {
    const t = i / RATE, blip = Math.exp(-(((t - 7.4) / 0.55) ** 2)) + 0.8 * Math.exp(-(((t - 9.0) / 0.42) ** 2)), here = Math.min(1, Math.max(0, (t - 5) / 1.5)) * Math.min(1, Math.max(0, (13.5 - t) / 2.5))
    phase = (phase + (112 + 210 * blip) / RATE) % 1
    s[i] = ((phase * 2 - 1) + Math.sin(TAU * phase * 0.5) * 0.7 + rough[i] * 0.4) * here * (0.35 + blip)
  }
  mix(filter(filter(s, 'low', 520, 0.8), 'low', 700, 0.7), 0.05, -0.55)
}

let peak = 0
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
const roll = Math.round(ROLL * RATE), total = N + roll * 2, pcm = Buffer.alloc(total * 4)
for (let i = 0; i < total; i++) {
  const k = (i - roll + N) % N
  pcm.writeInt16LE(Math.round((left[k] / peak) * 0.8 * 32767), i * 4)
  pcm.writeInt16LE(Math.round((right[k] / peak) * 0.8 * 32767), i * 4 + 2)
}
const input = ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', 'pipe:0', '-map_metadata', '-1']
for (const [name, codec] of [['ambience.webm', ['-c:a', 'libopus', '-b:a', '48k']], ['ambience.m4a', ['-c:a', 'aac', '-b:a', '64k']]]) {
  const run = spawnSync('ffmpeg', [...input, ...codec, join(out, name)], { input: pcm })
  if (run.status !== 0) throw new Error(run.stderr.toString())
}
console.log('peak before levelling', peak.toFixed(3))
