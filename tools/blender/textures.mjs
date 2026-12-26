// Builds the tiling surface textures from CC0 photos (see fetch_photos.py) and noise.
// ART_TOOLS=<folder with node_modules> node tools/blender/textures.mjs <out dir> <photo dir>
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { blurWrapped, photoReader, readHdr } from './photos.mjs'
const sharp = createRequire(join(resolve(process.env.ART_TOOLS ?? '.'), 'x.js'))('sharp')
const out = resolve(process.argv[2])
mkdirSync(out, { recursive: true })
const photos = resolve(process.argv[3]), photo = photoReader(sharp, photos)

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
/** How bright each sky photo is made. */
const NIGHT = 0.05, DUSK = 0.0014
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

// R: mud blobs, G: fine grain from packed dirt, B: scratches in sheet metal
{
  const N = 512, blob = fbm(5, 5, 6, 3, 0.62), grain = await photo.flat('dirt', 'Diffuse', N, 12, 3.2), long = await photo.grey('Scratches005', 'Opacity', N), curly = await photo.grey('Scratches002', 'Opacity', N), spat = cells(22, 5), spat2 = cells(46, 6)
  await save('detail.webp', N, N, (u, v, x, y) => {
    const [d, id] = spat(u, v), [d2, id2] = spat2(u, v)
    const drops = Math.max(id > 0.72 ? step(0.34, 0.12, d) * 0.5 : 0, id2 > 0.8 ? step(0.32, 0.14, d2) * 0.42 : 0)
    return [clamp(0.5 + blob(u, v) * 0.95 + drops), grain[y * N + x], clamp(long[y * N + x] * 1.9 + curly[y * N + x] * 0.55)]
  }, { quality: 92 })
}
// Ground, from photos. R, G: slope (from the photo's own normal map), B: how light the dirt is.
// clay is the packed surface, clods the loose stuff by the wall, mud the wet slop thrown on the car.
for (const [name, from, n, spread, gain, lean] of [['clay', 'dirt', 1024, 40, 2.6, 1.9], ['clods', 'brown_mud_dry', 1024, 48, 1.25, 1.0], ['mud', 'brown_mud_03', 512, 40, 1.7, 1.0]]) {
  const slope = await photo.rgb(from, 'nor_gl', n), light = await photo.flat(from, 'Diffuse', n, spread, gain)
  await save(`${name}.webp`, n, n, (_u, _v, x, y) => { const i = y * n + x; return [0.5 + (slope[i * 3] - 0.5) * lean, 0.5 + (slope[i * 3 + 1] - 0.5) * lean, light[i]] }, { quality: 84 })
}
// Thin grass, and the garage's worn floor, in colour.
await sharp(photo.file('sparse_grass', 'Diffuse')).resize(512).modulate({ saturation: 0.72 }).webp({ quality: 78, smartSubsample: true }).toFile(join(out, 'grass.webp'))
await sharp(photo.file('garage_floor', 'Diffuse')).webp({ quality: 80, smartSubsample: true }).toFile(join(out, 'floor.webp'))
// Metal. R: brushed aluminium, along u. G: how dull bare steel is, blotch by blotch. B: where old paint has worn through.
{
  const N = 512, brushed = await photo.flat('Metal009', 'Color', N, 10, 7), dull = await photo.flat('Metal038', 'Roughness', N, 60, 3.4), paint = await photo.rgb('PaintedMetal006', 'Color', N)
  await save('metal.webp', N, N, (_u, _v, x, y) => { const i = y * N + x; return [brushed[i], dull[i], step(-0.02, 0.10, paint[i * 3] - paint[i * 3 + 1])] }, { quality: 86 })
}
// Night sky with a town over the hill, and the last of the dusk behind it. Top half of the world only, stored as sqrt(light / 0.16).
{
  const night = readHdr(join(photos, 'moonless_golf', 'moonless_golf.hdr')), dusk = readHdr(join(photos, 'qwantani_dusk_2', 'qwantani_dusk_2.hdr')), W = 2048, H = 512
  const mean = (hdr, row) => { let t = 0; for (let x = 0; x < hdr.w * 3; x++) t += hdr.data[row * hdr.w * 3 + x]; return t / (hdr.w * 3) }
  console.log('sky light, up and at the horizon:', mean(night, 100).toFixed(5), mean(night, 440).toFixed(5), mean(dusk, 100).toFixed(4), mean(dusk, 440).toFixed(4))
  const pick = (hdr, x, y, c) => hdr.data[(y * hdr.w + ((x + hdr.w) % hdr.w)) * 3 + c]
  await save('sky.webp', W, H, (_u, _v, x, y) => [0, 1, 2].map((c) => {
    // The photo's own trees stand below row 430. Ours are drawn separately, so stretch the sky down over them.
    const row = Math.floor((y / H) * 428)
    const light = pick(night, x, row, c) * NIGHT + pick(dusk, x + 1500, Math.floor((y / H) * 470), c) * DUSK
    return Math.sqrt(light / 0.16)
  }), { quality: 88 })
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
  // Real spatter, laid over itself at two sizes, and real dried mud for the lumps.
  const spots = await photo.grey('SurfaceImperfections007', 'Opacity', N), lumps = await photo.flat('brown_mud_dry', 'Diffuse', N, 24, 1.3), fine = blurWrapped(spots, N, 1)
  const raw = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const small = Math.max(fine[((y * 2) % N) * N + ((x * 2) % N)], 0.8 * fine[((y * 3 + 170) % N) * N + ((x * 2 + 90) % N)], 0.7 * fine[((y * 3 + 40) % N) * N + ((x * 3 + 311) % N)])
    raw[y * N + x] = f[y * N + x] * 0.42 + Math.max(spots[y * N + x], small) * 0.52 + (lumps[y * N + x] - 0.5) * 0.55 + soft(x / N, y / N) * 0.62 + body(x / N, y / N) * 0.24
  }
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
  const W = 512, H = 2048, half = H / 2, h = new Float32Array(W * H), skin = await photo.grey('Rubber004', 'Displacement', W), soft = blurWrapped(skin, W, 6), wear = fbm(3, 6, 4, 402, 0.55), scuff = fbm(6, 90, 3, 403, 0.6), nick = fbm(26, 22, 3, 404, 0.6)
  const pseudo = (a, b2) => { const q = Math.sin(a * 12.9 + b2 * 78.2) * 43758.5; return q - Math.floor(q) }
  /** How high the tread stands: u runs along the tile, t across the tread. mm sizes keep the grooves true on both tires. */
  const rearTread = (u, t) => {
    // A checkerboard of small square blocks, laid like bricks: every other pair of rows moves over half a block.
    const rows = 11, along = 5, wide = 352 / rows, long = 210 / along
    const r = t * rows, row = Math.min(rows - 1, Math.floor(r)), a = u * along + (row % 4 > 1 ? 0.5 : 0), col = ((Math.floor(a) % along) + along) % along
    const x = (a - Math.floor(a) - 0.5) * long, y = (r - row - 0.5) * wide
    const groove = Math.min(row === 0 && y < 0 ? 99 : row === rows - 1 && y > 0 ? 99 : wide / 2 - Math.abs(y), long / 2 - Math.abs(x))
    const id = pseudo(col + 1, row + 3)
    // The edge that bites is worn round, the edge behind it stays square. A wear pin sits in the middle of each block.
    const lead = step(9, 0, long / 2 + x) * 0.34 + step(4, 0, long / 2 - x) * 0.14
    const pin = 0.55 * step(1.9, 1.1, Math.hypot(x, y))
    // A thin slit cuts each block in two, along the tire on one and across it on the next.
    const turned = (Math.floor(a) + row) % 2 === 0, slit = turned ? Math.max(Math.abs(y), Math.abs(x) - long * 0.36) : Math.max(Math.abs(x), Math.abs(y) - wide * 0.36)
    return step(1.4, 2.8, groove) * (1 - lead - pin - 0.50 * step(1.3, 0.6, slit) + (id - 0.5) * 0.16)
  }
  const frontTread = (u, t) => {
    // Finer: ribs that wander from side to side, cut across by short bent slits.
    const rows = 8, along = 8, wide = 172 / rows, long = 180 / along
    const wander = 0.17 * Math.sin(u * along * Math.PI * 2), r = t * rows + (t > 0.03 && t < 0.97 ? wander : 0), row = Math.min(rows - 1, Math.max(0, Math.floor(r)))
    const y = (r - row - 0.5) * wide, a = u * along + (row % 2 ? 0.5 : 0), x = (a - Math.floor(a) - 0.5) * long
    const groove = row === 0 && y < 0 ? 99 : row === rows - 1 && y > 0 ? 99 : wide / 2 - Math.abs(y)
    const slit = Math.abs(x - Math.sign(y) * Math.min(3.2, Math.abs(y) * 1.1)), id = pseudo(Math.floor(a) % along + 1, row + 9)
    return step(1.0, 2.2, groove) * (1 - 0.62 * step(1.5, 0.7, slit) * step(wide / 2 + 1, wide / 2 - 3, Math.abs(y)) + (id - 0.5) * 0.07)
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const rear = y < half, v = (y % half) / half, u = x / W, [lo, hi] = rear ? [0.215, 0.785] : [0.285, 0.715]
    let z
    if (v > lo && v < hi) {
      const t = (v - lo) / (hi - lo), top = clamp(rear ? rearTread(u, t) : frontTread(u, t), 0, 1.1)
      z = 0.28 + top * 0.56 + wear(u, v) * 0.09 + nick(u, v) * 0.05 * top + scuff(v, u) * 0.03 * top
    } else {
      const s = v < lo ? v / lo : (1 - v) / (1 - hi), ring = (c, w, a) => a * step(w, w * 0.4, Math.abs(s - c))
      z = 0.80 + ring(0.16, 0.030, 0.10) + ring(0.24, 0.010, 0.07) + scuff(u, v) * 0.03
      // Cuts that run out over the rounded shoulder, and fade.
      const n = rear ? 5 : 8, a = Math.abs(((u * n + 0.5) % 1) - 0.5) * (rear ? 42 : 22), out = step(rear ? 0.78 : 0.84, rear ? 0.90 : 0.93, s)
      z -= 0.46 * out * step(2.9, 1.5, a)
      // The line where the mold closed.
      z += ring(rear ? 0.70 : 0.76, 0.008, 0.06)
    }
    const i = (y % W) * W + x
    h[y * W + x] = clamp(z + (skin[i] - soft[i]) * 0.35)
  }
  const at = (x, y) => h[Math.min(H - 1, Math.max(0, y)) * W + ((x + W) % W)]
  const pack = (_u, _v, x, y) => [0.5 + (at(x - 1, y) - at(x + 1, y)) * 0.85, 0.5 + (at(x, y - 1) - at(x, y + 1)) * 0.85, at(x, y)]
  await save('tire.webp', W, H, pack, { quality: 84 })
  await sharp(join(out, 'tire.webp')).resize(256, 1024).webp({ quality: 84 }).toFile(join(out, 'tire-low.webp'))
}
// Raised lettering for the outer sidewalls, in letters of our own: heavy strokes with cut corners, drawn as lines on a 10 by 14 grid.
// The name is made up, and searched by the Reviewer. Top half: the name. Below it, the three sizes, one row each.
{
  const glyphs = {
    C: ['10,3 7,0 3,0 0,3 0,11 3,14 7,14 10,11'], L: ['0,0 0,14 10,14'], O: ['3,0 7,0 10,3 10,11 7,14 3,14 0,11 0,3 3,0 7,0'], D: ['0,0 6,0 10,4 10,10 6,14 0,14 0,0 6,0'],
    H: ['0,0 0,14', '10,0 10,14', '0,7 10,7'], P: ['0,14 0,0 7,0 10,3 10,5 7,8 0,8'], E: ['10,0 0,0 0,14 10,14', '0,7 8,7'], R: ['0,14 0,0 7,0 10,3 10,5 7,8 0,8', '5,8 10,14'],
    0: ['3,0 7,0 10,3 10,11 7,14 3,14 0,11 0,3 3,0 7,0'], 1: ['1,3 5,0 5,14'], 4: ['7,14 7,0 0,9 10,9'], 5: ['10,0 0,0 0,6 7,6 10,8 10,11 7,14 0,14'],
    6: ['9,0 4,0 0,4 0,11 3,14 7,14 10,11 10,9 7,6 0,6'], 8: ['3,7 0,5 0,2 3,0 7,0 10,2 10,5 7,7 3,7 0,9 0,12 3,14 7,14 10,12 10,9 7,7'], 9: ['1,14 6,14 10,10 10,3 7,0 3,0 0,3 0,5 3,8 10,8'],
    '/': ['1,15 9,-1'], '.': ['4.6,14 5.4,14'], '-': ['2,7 8,7'],
  }
  const advance = { '.': 8, '/': 14, '-': 14 }
  /** Text as SVG lines, stretched to fit a box. */
  const letter = (word, x, y, w, h, stroke) => {
    const steps = [...word].map((k) => advance[k] ?? 16), total = steps.reduce((a, b) => a + b, 0) - 16 + 10 + stroke
    let at = stroke / 2
    const lines = [...word].map((k, i) => { const off = at + ((advance[k] ?? 16) - 16) / 2; at += steps[i]; return glyphs[k].map((p) => `<polyline transform="translate(${off},${stroke / 2})" points="${p}"/>`).join('') }).join('')
    return `<g transform="translate(${x},${y}) scale(${w / total},${h / (14 + stroke)})" fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="3">${lines}</g>`
  }
  // The long way across this picture is half way round the tire.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256"><rect width="1024" height="256" fill="#000"/>${letter('CLODHOPPER', 212, 6, 600, 116, 3.6)}
    ${letter('105/16.0-15', 6, 134, 170, 30, 2.6)}${letter('94/15-15', 6, 176, 128, 30, 2.6)}${letter('85/8.0-15', 6, 218, 142, 30, 2.6)}</svg>`
  await sharp(Buffer.from(svg)).greyscale().webp({ quality: 88 }).toFile(join(out, 'tire-name.webp'))
}
console.log('textures written')
