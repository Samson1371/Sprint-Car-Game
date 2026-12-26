// Sound measurements as plain functions, so they are tested without a browser. No file here can say if a sound is
// pleasant: it finds tones, beats, returning events and hum, and compares levels.
import { spawnSync } from 'node:child_process'

export const RATE = 48000
export const dB = power => 10 * Math.log10(Math.max(power, 1e-20))
const median = list => { const sorted = Float64Array.from(list).sort(); return sorted.length ? sorted[sorted.length >> 1] : 0 }
const mean = list => list.reduce((sum, value) => sum + value, 0) / Math.max(1, list.length)

/** Any sound file as one channel at 48 kHz. */
export function decode(file) {
  const run = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), 'pipe:1'], { maxBuffer: 1 << 30 })
  if (run.status !== 0) throw new Error(`ffmpeg could not read ${file}: ${run.stderr}`)
  return new Float32Array(run.stdout.buffer.slice(run.stdout.byteOffset, run.stdout.byteOffset + (run.stdout.length & ~3)))
}

const tables = new Map()
function table(size) {
  if (tables.has(size)) return tables.get(size)
  const order = new Uint32Array(size), cos = new Float64Array(size), sin = new Float64Array(size)
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    order[i] = j ^= bit
  }
  // The turns for each stage lie next to each other, from place `half` on.
  for (let half = 1; half < size; half *= 2) for (let k = 0; k < half; k++) { cos[half + k] = Math.cos(Math.PI * k / half); sin[half + k] = -Math.sin(Math.PI * k / half) }
  const made = { order, cos, sin, window: Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size)), re: new Float64Array(size), im: new Float64Array(size) }
  tables.set(size, made)
  return made
}
/** Power of each frequency step in one windowed piece. A full-scale sine adds up to 0.5 over its few steps. */
export function spectrum(samples, start, size) {
  const { order, cos, sin, window, re, im } = table(size)
  im.fill(0)
  for (let i = 0; i < size; i++) re[order[i]] = start + i < samples.length ? samples[start + i] * window[i] : 0
  for (let half = 1; half < size; half *= 2) {
    for (let i = 0; i < size; i += 2 * half) for (let k = 0; k < half; k++) {
      const a = i + k, b = a + half, c = cos[half + k], s = sin[half + k]
      const r = re[b] * c - im[b] * s, m = re[b] * s + im[b] * c
      re[b] = re[a] - r; im[b] = im[a] - m
      re[a] += r; im[a] += m
    }
  }
  const scale = 2 / (size * size * 0.375), out = new Float64Array(size / 2)
  for (let i = 0; i < out.length; i++) out[i] = (re[i] * re[i] + im[i] * im[i]) * scale
  return out
}
/** Average of overlapping pieces. */
export function average(samples, size, from = 0, to = samples.length) {
  const sum = new Float64Array(size / 2)
  let count = 0
  for (let start = from; start === from || start + size <= to; start += size / 2) {
    const one = spectrum(samples, start, size)
    for (let i = 0; i < sum.length; i++) sum[i] += one[i]
    count++
  }
  return sum.map(value => value / count)
}
export const level = (power, size, low, high) => {
  let sum = 0
  for (let i = Math.ceil(low * size / RATE); i < Math.min(power.length, high * size / RATE); i++) sum += power[i]
  return sum
}
/** How loud a frequency sounds next to 1 kHz, as a power factor (A-weighting). */
const ear = hz => { const f = hz * hz; return (1.2589 * (12194 ** 2 * f * f / ((f + 20.6 ** 2) * Math.sqrt((f + 107.7 ** 2) * (f + 737.9 ** 2)) * (f + 12194 ** 2)))) ** 2 }
export const heard = (power, size) => power.reduce((sum, value, i) => sum + value * ear(i * RATE / size), 0)

/** Narrow peaks: higher than what lies on BOTH sides, so the edge where a file's treble ends is not a tone.
 * `over` is dB above the neighbors, `under` is how far below the whole sound it is, as heard. */
export function peaks(power, size, low, high, over, share = 0.06) {
  const whole = heard(power, size), out = []
  for (let i = Math.ceil(low * size / RATE); i < Math.min(power.length - 8, high * size / RATE); i++) {
    let top = true
    for (let k = -3; k <= 3; k++) if (power[i + k] > power[i]) top = false
    if (!top) continue
    const reach = Math.max(12, Math.round(i * share))
    const beside = Math.max(median(power.subarray(Math.max(0, i - reach), i - 3)), median(power.subarray(i + 4, i + 4 + reach)))
    const stands = dB(power[i]) - dB(beside)
    if (stands < over) continue
    let own = 0
    for (let k = -3; k <= 3; k++) own += power[i + k]
    out.push({ hz: Math.round(i * RATE / size), over: +stands.toFixed(1), under: +(dB(whole) - dB(own * ear(i * RATE / size))).toFixed(1), power: own })
  }
  return out.sort((a, b) => b.over - a.over)
}

/** High tones in a background sound: always there, or there for a second at a time. The stage 0 chirps
 * were 22 to 26 dB below the whole; anything over 40 dB below is left out. */
export function highTones(samples, { low = 1000, high = 16000 } = {}) {
  const SIZE = 8192, audible = item => item.under < 40
  const steady = peaks(average(samples, SIZE), SIZE, low, high, 6).filter(audible)
  const passing = []
  // Whole seconds find weak tones, quarter seconds find short beeps.
  for (const [size, length, over] of [[SIZE, 1, 11], [4096, 0.25, 14]]) {
    for (let from = 0; (from + length) * RATE <= samples.length; from += length) {
      for (const item of peaks(average(samples, size, from * RATE, (from + length) * RATE), size, low, high, over).filter(audible)) {
        const known = passing.find(other => Math.abs(other.hz / item.hz - 1) < 0.01)
        if (known) { known.seconds.add(Math.floor(from)); known.over = Math.max(known.over, item.over) } else passing.push({ ...item, seconds: new Set([Math.floor(from)]) })
      }
    }
  }
  return { steady, passing: passing.filter(item => item.seconds.size >= 3 || item.over >= 18).map(item => ({ ...item, seconds: item.seconds.size })) }
}

/** Level of a band over time, one value every `step` seconds, in dB. */
export function envelope(samples, low, high, step = 0.02) {
  // Two one-pole filters each way are enough: the bands are wide.
  const a = 1 - Math.exp(-2 * Math.PI * high / RATE), b = 1 - Math.exp(-2 * Math.PI * low / RATE)
  const out = [], hop = Math.round(step * RATE)
  let l1 = 0, l2 = 0, h1 = 0, h2 = 0, sum = 0
  for (let i = 0; i < samples.length; i++) {
    l1 += a * (samples[i] - l1); l2 += a * (l1 - l2)
    h1 += b * (l2 - h1)
    const once = l2 - h1
    h2 += b * (once - h2)
    sum += (once - h2) ** 2
    if ((i + 1) % hop === 0) { out.push(sum / hop); sum = 0 }
  }
  return out
}
const BANDS = [[80, 200], [200, 700], [700, 2000], [2000, 3500], [3500, 4150], [4150, 4500], [4500, 6000], [6000, 12000]]

/** Regular beats: a band whose level comes back at the same spacing. 1 is perfectly regular, a crowd is near 0. */
export function beats(samples, bands = BANDS) {
  const step = 0.02
  return bands.map(([low, high]) => {
    const power = envelope(samples, low, high, step).slice(25).map(Math.sqrt)
    const wide = 50 // one second each way
    let sum = 0
    const sums = [0, ...power.map(value => sum += value)]
    const flat = power.map((value, i) => { const from = Math.max(0, i - wide), to = Math.min(power.length, i + wide); const near = (sums[to] - sums[from]) / (to - from); return near > 0 ? value / near - 1 : 0 })
    const own = mean(flat.map(value => value * value))
    const line = Array.from({ length: 152 }, (_, lag) => {
      let total = 0
      for (let i = 0; i + lag < flat.length; i++) total += flat[i] * flat[i + lag]
      return own > 0 ? total / (flat.length - lag) / own : 0
    })
    let best = { regular: 0, every: 0 }
    // Only a real hump counts: a sound that just changes slowly is also like itself a moment later.
    for (let lag = 6; lag <= 150; lag++) {
      if (line[lag] < line[lag - 1] || line[lag] < line[lag + 1]) continue
      const regular = line[lag] - Math.max(0, Math.min(...line.slice(1, lag)))
      if (regular > best.regular) best = { regular: +regular.toFixed(2), every: +(lag * step).toFixed(2) }
    }
    return { band: `${low}-${high}`, ...best }
  })
}

/** Moments that stand out: half a second or so when a band is well over its usual level. */
export function events(samples, over = 4.5) {
  const step = 0.1, out = []
  for (const [low, high] of [[80, 200], [200, 700], [700, 2000], [2000, 8000]]) {
    const raw = envelope(samples, low, high, step)
    const smooth = raw.map((_, i) => dB(mean(raw.slice(Math.max(0, i - 2), i + 3))))
    const usual = median(smooth.slice(5, -5))
    for (let i = 5; i < smooth.length - 5; i++) {
      if (smooth[i] - usual < over || smooth[i] < Math.max(...smooth.slice(Math.max(0, i - 8), i + 9))) continue
      out.push({ at: +(i * step).toFixed(1), band: `${low}-${high}`, over: +(smooth[i] - usual).toFixed(1) })
    }
  }
  return out.sort((a, b) => a.at - b.at)
}
/** What a moment sounds like, for telling whether the same one came back. */
const shape = (samples, at) => {
  const from = Math.round((at - 0.75) * RATE), out = []
  if (from < 0 || from + 1.5 * RATE > samples.length) return null
  for (let i = 0; i < 6; i++) {
    const power = spectrum(samples, from + i * 0.25 * RATE, 8192)
    for (let hz = 80; hz < 8000; hz *= 1.12) out.push(dB(level(power, 8192, hz, hz * 1.12) + 1e-12))
  }
  const middle = mean(out)
  return out.map(value => value - middle)
}
const alike = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0) / Math.sqrt(a.reduce((sum, value) => sum + value * value, 0) * b.reduce((sum, value) => sum + value * value, 0))
/** Pairs of standing-out moments in a long recording that are the same sound again within `within` seconds. */
export function returns(samples, { within = 60, over = 4.5 } = {}) {
  const found = events(samples, over).map(item => ({ ...item, shape: shape(samples, item.at) })).filter(item => item.shape), out = []
  for (const [i, a] of found.entries()) for (const b of found.slice(i + 1)) {
    if (a.band !== b.band || b.at - a.at < 3 || b.at - a.at > within) continue
    // The peaks are found to a tenth of a second, so try a little to each side.
    let same = alike(a.shape, b.shape)
    if (same > 0.7) for (let shift = -0.15; shift <= 0.151; shift += 0.025) { const other = shape(samples, b.at + shift); if (other) same = Math.max(same, alike(a.shape, other)) }
    if (same > 0.97) out.push({ first: a.at, again: b.at, every: +(b.at - a.at).toFixed(1), band: a.band, over: a.over, same: +same.toFixed(3) })
  }
  return out
}
/** Length of the loop a long recording is made of, in seconds, or null. Any exact copy counts, noticed or not. */
export function loopLength(samples, shortest = 4) {
  const rows = [[200, 700], [700, 2000]].map(([low, high]) => envelope(samples, low, high, 0.05).map(value => Math.log(value + 1e-14)))
  for (const row of rows) { const middle = mean(row); row.forEach((value, i) => { row[i] = value - middle }) }
  let best = { same: 0.8, seconds: null }
  for (let lag = shortest * 20; lag < rows[0].length * 0.7; lag++) {
    const same = Math.min(...rows.map(row => { let ab = 0, aa = 0, bb = 0; for (let i = 0; i + lag < row.length; i++) { ab += row[i] * row[i + lag]; aa += row[i] ** 2; bb += row[i + lag] ** 2 } return ab / Math.sqrt(aa * bb) }))
    if (same > best.same) best = { same: +same.toFixed(3), seconds: +(lag * 0.05).toFixed(2) }
  }
  return best.seconds ? best : null
}

/** Steady low lines, as a generator or mains hum makes, added up: power from 25 to 300 Hz in lines 10 dB over their neighbors. */
export function hum(samples) {
  const SIZE = 65536
  const lines = peaks(average(samples, SIZE), SIZE, 25, 300, 10, 0.12)
  return { dB: +dB(lines.reduce((sum, item) => sum + item.power, 0)).toFixed(1), lines: lines.map(item => item.hz).sort((a, b) => a - b) }
}
export const loudness = samples => +dB(samples.reduce((sum, value) => sum + value * value, 0) / samples.length).toFixed(1)

const logSpectrum = (samples, size) => {
  const power = average(samples, size), row = []
  for (let hz = 60; hz < 5000; hz *= 2 ** (1 / 96)) {
    const at = hz * size / RATE, i = Math.floor(at)
    row.push(dB(Math.max(power[i] + (power[i + 1] - power[i]) * (at - i), 1e-14)))
  }
  // Take away the slow shape, which belongs to the recording and not to the pitch.
  return row.map((value, i) => value - mean(row.slice(Math.max(0, i - 24), i + 25)))
}
/** How much higher b's pitch is than a's, as a factor. Works on real engine recordings, which have many lines. */
export function pitchChange(a, b, size = 8192) {
  const one = logSpectrum(a, size), two = logSpectrum(b, size)
  let best = { score: -Infinity, shift: 0 }
  for (let shift = -60; shift <= 60; shift++) {
    let score = 0, count = 0
    for (let i = Math.max(0, -shift); i < one.length && i + shift < two.length; i++) { score += one[i] * two[i + shift]; count++ }
    if (score / count > best.score) best = { score: score / count, shift }
  }
  return 2 ** (best.shift / 96)
}
/** Short knocks a second: 5 ms pieces at least 6 dB over the 0.1 s around them, above 300 Hz. */
export function pops(samples) {
  const row = envelope(samples, 300, 6000, 0.005).map(dB)
  let count = 0
  for (let i = 10; i < row.length - 10; i++) if (row[i] >= Math.max(...row.slice(i - 3, i + 4)) && row[i] - median(row.slice(i - 10, i + 11)) > 6) count++
  return count / (samples.length / RATE)
}
