// Generates the tiling surface textures from noise. ART_TOOLS=<folder with node_modules> node tools/blender/textures.mjs <out dir>
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
const sharp = createRequire(join(resolve(process.env.ART_TOOLS ?? '.'), 'x.js'))('sharp')
const out = resolve(process.argv[2])
mkdirSync(out, { recursive: true })

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const mix = (a, b, t) => a + (b - a) * t
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Gradient noise that repeats every px by py cells. */
function perlin(px, py, seed) {
  const r = rng(seed), gx = new Float32Array(px * py), gy = new Float32Array(px * py)
  for (let i = 0; i < px * py; i++) { const a = r() * 6.28318; gx[i] = Math.cos(a); gy[i] = Math.sin(a) }
  return (u, v) => {
    const x = u * px, y = v * py, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
    const g = (i, j, dx, dy) => { const k = ((i % px) + px) % px + (((j % py) + py) % py) * px; return gx[k] * dx + gy[k] * dy }
    return 1.45 * mix(mix(g(x0, y0, fx, fy), g(x0 + 1, y0, fx - 1, fy), fade(fx)), mix(g(x0, y0 + 1, fx, fy - 1), g(x0 + 1, y0 + 1, fx - 1, fy - 1), fade(fx)), fade(fy))
  }
}
function fbm(px, py, octaves, seed, gain = 0.5) {
  const n = Array.from({ length: octaves }, (_, i) => perlin(px << i, py << i, seed + i * 17))
  return (u, v) => { let s = 0, a = 1, t = 0; for (const f of n) { s += f(u, v) * a; t += a; a *= gain } return s / t }
}
/** Distance to scattered points, repeating. Returns [nearest, id]. */
function cells(n, seed) {
  const r = rng(seed), px = new Float32Array(n * n), py = new Float32Array(n * n), id = new Float32Array(n * n)
  for (let i = 0; i < n * n; i++) { px[i] = r(); py[i] = r(); id[i] = r() }
  return (u, v) => {
    const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y)
    let best = 9, who = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (((x0 + i) % n) + n) % n + ((((y0 + j) % n) + n) % n) * n
      const d = Math.hypot(x0 + i + px[k] - x, y0 + j + py[k] - y)
      if (d < best) { best = d; who = id[k] }
    }
    return [best, who]
  }
}
async function save(name, w, h, fn, opts = { quality: 88 }) {
  const buf = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = fn(x / w, y / h, x, y)
    for (let k = 0; k < 3; k++) buf[(y * w + x) * 3 + k] = Math.round(clamp(c[k]) * 255)
  }
  await sharp(buf, { raw: { width: w, height: h, channels: 3 } }).webp(opts).toFile(join(out, name))
}
/** Slope of a height field as a normal, packed with the height in blue. */
function normalFrom(height, w, h, strength) {
  const at = (x, y) => height[((y + h) % h) * w + ((x + w) % w)]
  return (_u, _v, x, y) => [0.5 + (at(x - 1, y) - at(x + 1, y)) * strength, 0.5 + (at(x, y + 1) - at(x, y - 1)) * strength, at(x, y)]
}

// R: mud blobs, G: fine grain, B: hairline scratches
{
  const N = 512, blob = fbm(5, 5, 6, 3, 0.62), grain = fbm(48, 48, 3, 9, 0.7), spat = cells(22, 5), spat2 = cells(46, 6)
  const scratch = new Float32Array(N * N), r = rng(77)
  for (let i = 0; i < 300; i++) {
    let x = r() * N, y = r() * N
    const a = (r() < 0.7 ? 0 : 1.2) + (r() - 0.5) * 0.7, len = 20 + r() * 150, s = 0.2 + r() * 0.8
    for (let k = 0; k < len; k++) { x += Math.cos(a); y += Math.sin(a); const q = ((Math.round(y) % N + N) % N) * N + ((Math.round(x) % N + N) % N); scratch[q] = Math.max(scratch[q], s * Math.sin((k / len) * Math.PI)) }
  }
  await save('detail.webp', N, N, (u, v, x, y) => {
    const [d, id] = spat(u, v), [d2, id2] = spat2(u, v)
    const drops = Math.max(id > 0.72 ? step(0.34, 0.12, d) * 0.5 : 0, id2 > 0.8 ? step(0.32, 0.14, d2) * 0.42 : 0)
    return [clamp(0.5 + blob(u, v) * 0.95 + drops), 0.5 + grain(u, v) * 0.8, scratch[y * N + x]]
  }, { quality: 92 })
}
// Clay: clods, pits and crumbs. One tile is 3 m.
{
  const N = 1024, big = fbm(6, 6, 6, 21, 0.55), c1 = cells(30, 23), c2 = cells(74, 24), c3 = cells(150, 25), mask = fbm(4, 4, 3, 26)
  const h = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, m = step(-0.15, 0.45, mask(u, v))
    const lump = (c, keep, size) => { const [d, id] = c(u, v); return id > keep ? Math.sqrt(Math.max(0, 1 - (d / (size * (0.6 + id * 0.6))) ** 2)) : 0 }
    h[y * N + x] = clamp(0.38 + big(u, v) * 0.42 + lump(c1, 0.80, 0.34) * 0.30 * m + lump(c2, 0.62, 0.38) * 0.17 * (0.3 + m) + lump(c3, 0.45, 0.40) * 0.07)
  }
  await save('clay.webp', N, N, normalFrom(h, N, N, 1.6), { quality: 86 })
}
// Racing groove across the whole track width (v) and 24 m along it (u). R: polished, G: tire marks, B: loose crumbs.
{
  const W = 1024, H = 512, r = rng(5), wob = fbm(3, 1, 3, 41), patch = fbm(6, 5, 5, 42), streak = fbm(3, 64, 4, 43, 0.65), crumbs = fbm(40, 28, 4, 44, 0.7)
  const marks = new Float32Array(W * H)
  for (let i = 0; i < 95; i++) {
    const mid = 0.10 + 0.80 * (0.5 + (r() + r() + r() - 1.5) / 2.4), start = r(), len = 0.15 + r() * 0.75, slope = (r() - 0.5) * 0.10, width = 0.006 + r() * 0.012, dark = 0.25 + r() * 0.75, bow = (r() - 0.5) * 0.05
    for (let k = 0; k < len * W; k++) {
      const f = k / (len * W), u = start + (k / W), v = mid + slope * f + bow * Math.sin(f * 3.14) + wob(u % 1, 0.3) * 0.02
      const fadeEnds = Math.sin(f * Math.PI) ** 0.6
      for (let q = -14; q <= 14; q++) {
        const yy = Math.round(v * H + q)
        if (yy < 0 || yy >= H) continue
        const e = Math.abs(q / H) / width
        if (e > 1) continue
        const tread = 0.72 + 0.28 * Math.sin(k * 0.9 + q * 0.7) * (e > 0.3 ? 1 : 0.4)
        const idx = yy * W + (Math.floor(u * W) % W)
        marks[idx] = Math.max(marks[idx], (1 - e * e * 0.6) * dark * fadeEnds * tread)
      }
    }
  }
  await save('groove.webp', W, H, (u, v, x, y) => {
    const line = Math.exp(-(((v - 0.46 + wob(u, 0) * 0.05) / 0.26) ** 2))
    return [clamp(line * 0.85 + patch(u, v) * 0.45 + streak(u, v) * 0.30), marks[y * W + x], clamp(0.45 + crumbs(u, v) * 0.9 + streak(u, v) * 0.2)]
  }, { quality: 88 })
}
// Thrown clay. R: how soon clay shows at this spot as more is thrown, in streaks along u. G, B: slope of small dents in sheet metal.
{
  const N = 512, r = rng(311), f = new Float32Array(N * N), soft = fbm(3, 14, 4, 312, 0.6), body = fbm(7, 26, 4, 315, 0.65)
  const strokes = Array.from({ length: 5200 }, () => { const big = r() ** 5; return { x: r() * N, y: r() * N, len: 14 + 40 * r() + big * 190, wide: 0.7 + r() * 1.0 + big * 5.0, v: 0.25 + 0.75 * r(), bend: (r() - 0.5) * 0.10 } })
  for (const s of strokes) for (let k = 0; k < s.len; k += 0.8) {
    // Each one lands as a blob and drags out to a thin tail.
    const t = k / s.len, half = s.wide * (t < 0.08 ? Math.sqrt(t / 0.08) : (1 - (t - 0.08) / 0.92) ** 0.8), cy = s.y + s.bend * k
    for (let q = Math.floor(cy - half - 1); q <= cy + half + 1; q++) {
      const e = Math.abs(q - cy) / (half + 0.35)
      if (e > 1) continue
      const i = ((q % N + N) % N) * N + ((Math.round(s.x + k) % N + N) % N)
      f[i] = Math.max(f[i], s.v * (1 - e * e * 0.5) * (1 - t * 0.55))
    }
  }
  const raw = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) raw[y * N + x] = f[y * N + x] * 0.75 + soft(x / N, y / N) * 0.62 + body(x / N, y / N) * 0.38
  // Spread evenly, so "0.3 clay" covers three tenths of the metal.
  const order = Array.from(raw.keys()).sort((a, b) => raw[a] - raw[b]), even = new Float32Array(N * N)
  order.forEach((i, rank) => { even[i] = rank / (N * N) })
  const ding = cells(9, 320), wave = fbm(3, 3, 3, 321, 0.45), h = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [d, id] = ding(x / N, y / N); h[y * N + x] = wave(x / N, y / N) * 1.0 - (id > 0.70 ? 0.34 * id * step(0.34, 0, d) : 0) }
  const at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)]
  await save('thrown.webp', N, N, (_u, _v, x, y) => [even[y * N + x], 0.5 + (at(x + 2, y) - at(x - 2, y)) * 4.2, 0.5 + (at(x, y + 2) - at(x, y - 2)) * 4.2], { quality: 90 })
}
// Tire skin. Top half is the rears, bottom half the fronts. Down is from the inner bead, over the tread, to the outer bead.
// One tile along u is a twelfth of the way round. R, G: slope, B: height (1 is worn rubber, low is a groove).
{
  const W = 512, H = 2048, half = H / 2, h = new Float32Array(W * H), grit = fbm(24, 48, 3, 401, 0.7), wear = fbm(3, 6, 4, 402, 0.55), scuff = fbm(6, 90, 3, 403, 0.6), tear = fbm(30, 10, 3, 404, 0.6)
  const block = (u, t, rows, along, gapMm, tileMm, wideMm, lean, seed) => {
    // t runs 0..1 across the tread. Cross grooves lean away from the middle, like a hand-grooved dirt tire.
    const r = t * rows, row = Math.min(rows - 1, Math.floor(r)), dr = Math.min(r - row, 1 - (r - row)) * (wideMm / rows)
    const a = u * along + [0, 0.12, 0.05, 0.16, 0, 0.16, 0.05, 0.12, 0][row + (rows === 7 ? 1 : 0)] + Math.abs(t - 0.5) * lean, col = Math.floor(a), da = Math.min(a - col, 1 - (a - col)) * (tileMm / along)
    const id = (Math.sin(((col % along) + along) % along * 12.9 + row * 78.2 + seed) * 43758.5) % 1
    const edge = Math.min(row === 0 && r < 0.5 ? 99 : row === rows - 1 && r > rows - 0.5 ? 99 : dr, da)
    // A few blocks carry a thin knife cut down the middle.
    const cut = Math.abs(id) > 0.62 ? step(0.9, 1.5, Math.abs(a - col - 0.5) * (tileMm / along)) * 0.35 + 0.65 : 1
    return { top: Math.min(step(gapMm * 0.42, gapMm * 0.42 + 2.4, edge), cut), id: Math.abs(id) }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const rear = y < half, v = (y % half) / half, u = x / W, [lo, hi] = rear ? [0.215, 0.785] : [0.285, 0.715]
    let z
    if (v > lo && v < hi) {
      const t = (v - lo) / (hi - lo), b = rear ? block(u, t, 9, 6, 3.2, 210, 400, 2.6, 1) : block(u, t, 7, 10, 1.9, 180, 195, 2.2, 5)
      const shoulder = step(0, 0.05, Math.min(t, 1 - t))
      z = 0.30 + b.top * (0.50 + (b.id - 0.5) * 0.07) * (0.35 + 0.65 * shoulder) + (1 - shoulder) * 0.32 + wear(u, v) * 0.10 + tear(u, v) * 0.05 * b.top
    } else {
      const s = v < lo ? v / lo : (1 - v) / (1 - hi), ring = (c, w, a) => a * step(w, w * 0.4, Math.abs(s - c))
      z = 0.72 + ring(0.18, 0.030, 0.12) + ring(0.27, 0.012, 0.10) + ring(0.90, 0.02, 0.10) + scuff(u, v) * 0.05
      // Ribs where the sidewall meets the shoulder.
      if (s > 0.93) z -= 0.10 * step(0.6, 0.9, Math.abs(Math.sin(u * Math.PI * 24)))
    }
    h[y * W + x] = clamp(z + grit(u, v) * 0.035)
  }
  const at = (x, y) => h[Math.min(H - 1, Math.max(0, y)) * W + ((x + W) % W)]
  const pack = (_u, _v, x, y) => [0.5 + (at(x - 1, y) - at(x + 1, y)) * 0.85, 0.5 + (at(x, y - 1) - at(x, y + 1)) * 0.85, at(x, y)]
  await save('tire.webp', W, H, pack, { quality: 84 })
  await sharp(join(out, 'tire.webp')).resize(256, 1024).webp({ quality: 84 }).toFile(join(out, 'tire-low.webp'))
}
console.log('textures written')
