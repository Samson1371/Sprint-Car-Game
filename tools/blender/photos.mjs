// Reads the CC0 photo textures (see fetch_photos.py) as plain numbers, so the other scripts can mix them.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export function photoReader(sharp, folder) {
  const file = (name, map) => join(folder, name, `${map}.jpg`)
  /** Three numbers a pixel, 0..1, at n by n. */
  async function rgb(name, map, n) {
    const raw = await sharp(file(name, map)).removeAlpha().toColourspace('srgb').resize(n, n, { kernel: 'lanczos3' }).raw().toBuffer()
    const out = new Float32Array(raw.length)
    for (let i = 0; i < raw.length; i++) out[i] = raw[i] / 255
    return out
  }
  /** One channel, or brightness when channel is -1. */
  async function grey(name, map, n, channel = -1) {
    const c = await rgb(name, map, n), out = new Float32Array(n * n)
    for (let i = 0; i < n * n; i++) out[i] = channel < 0 ? c[i * 3] * 0.3 + c[i * 3 + 1] * 0.59 + c[i * 3 + 2] * 0.11 : c[i * 3 + channel]
    return out
  }
  /** Brightness with the large light and dark areas taken out, so the repeat doesn't show. Centred on 0.5. */
  async function flat(name, map, n, spread, gain) {
    const g = await grey(name, map, n), soft = blurWrapped(g, n, spread), out = new Float32Array(n * n)
    for (let i = 0; i < n * n; i++) out[i] = Math.min(1, Math.max(0, 0.5 + (g[i] - soft[i]) * gain))
    return out
  }
  return { file, rgb, grey, flat }
}

/** Box blur, twice, across a picture that repeats. */
export function blurWrapped(src, n, r) {
  let a = src
  for (let pass = 0; pass < 2; pass++) for (const across of [true, false]) {
    const b = new Float32Array(n * n)
    for (let line = 0; line < n; line++) {
      const at = (i) => { const k = ((i % n) + n) % n; return across ? line * n + k : k * n + line }
      let sum = 0
      for (let i = -r; i <= r; i++) sum += a[at(i)]
      for (let i = 0; i < n; i++) { b[at(i)] = sum / (2 * r + 1); sum += a[at(i + r + 1)] - a[at(i - r)] }
    }
    a = b
  }
  return a
}

/** Radiance .hdr (new-style run lengths) to linear RGB. */
export function readHdr(path) {
  const data = readFileSync(path)
  let p = 0
  const line = () => { let s = ''; while (data[p] !== 10) s += String.fromCharCode(data[p++]); p++; return s }
  while (line() !== '') { /* header */ }
  const [, h, , w] = line().split(' ').map(Number)
  const out = new Float32Array(w * h * 3), row = new Uint8Array(w * 4)
  for (let y = 0; y < h; y++) {
    p += 4
    for (let c = 0; c < 4; c++) for (let x = 0; x < w;) {
      let count = data[p++]
      if (count > 128) { count -= 128; const v = data[p++]; while (count--) row[x++ * 4 + c] = v } else while (count--) row[x++ * 4 + c] = data[p++]
    }
    for (let x = 0; x < w; x++) { const f = 2 ** (row[x * 4 + 3] - 136); for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = row[x * 4 + c] * f }
  }
  return { w, h, data: out }
}
