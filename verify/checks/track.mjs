// The oval from docs/CAR-CONTRACT.md, and the clay and wall as drawn in track.glb. Nothing here comes from the game's code.
import { measurePart, readModel } from './model.mjs'

export const HALF = 42, INNER = 26, MIDDLE = 34.5, CLAY = 17, WALL = 17.3
const ARC = Math.PI * MIDDLE
export const LAP = 4 * HALF + 2 * ARC
const wrap = (value, size) => ((value % size) + size) % size
export const turnGap = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)) // signed, a from b

/** Where a point is: s metres round the lap from the line in the racing direction, t metres out from the inside edge, the
 * track's heading there (forward is sin, cos), and in a turn how far through it, 0 to 1. */
export function locate(x, z) {
  if (Math.abs(x) <= HALF) return z > 0 ? { s: wrap(x, LAP), t: z - INNER, heading: Math.PI / 2, turn: 0, through: null }
    : { s: 2 * HALF + ARC - x, t: -z - INNER, heading: -Math.PI / 2, turn: 0, through: null }
  const side = Math.sign(x), a = Math.atan2(side * (x - side * HALF), side * z) // 0 at the start of the turn, pi at its end
  return { s: (side > 0 ? HALF : 3 * HALF + ARC) + a * MIDDLE, t: Math.hypot(x - side * HALF, z) - INNER, heading: Math.PI / 2 + a + (side > 0 ? 0 : Math.PI), turn: side > 0 ? 1 : 2, through: a / Math.PI }
}
export function place(s, t) {
  let at = wrap(s, LAP)
  const r = INNER + t
  if (at <= HALF) return { x: at, z: r, heading: Math.PI / 2 }
  if ((at -= HALF) <= ARC) { const a = at / MIDDLE; return { x: HALF + r * Math.sin(a), z: r * Math.cos(a), heading: Math.PI / 2 + a } }
  if ((at -= ARC) <= 2 * HALF) return { x: HALF - at, z: -r, heading: 1.5 * Math.PI }
  if ((at -= 2 * HALF) <= ARC) { const a = at / MIDDLE; return { x: -HALF - r * Math.sin(a), z: -r * Math.cos(a), heading: 1.5 * Math.PI + a } }
  return { x: at - ARC - HALF, z: r, heading: Math.PI / 2 }
}
/** Progress from a to b in the racing direction, the short way: minus means backwards. */
export const ahead = (from, to) => { const way = wrap(to - from, LAP); return way > LAP / 2 ? way - LAP : way }

const marker = (side, n) => { const a = n * Math.PI / 10; return { kind: 'tire', x: side * (HALF + (INNER - 1.7) * Math.sin(a)), z: side * (INNER - 1.7) * Math.cos(a), half: [0.78, 0.26], heading: Math.PI / 2 + a + (side > 0 ? 0 : Math.PI) } }
/** Solid things on the infield. `half` is half the size across and along, in the thing's own heading. */
export const SOLIDS = [
  ...[1, -1].flatMap(side => Array.from({ length: 9 }, (_, i) => marker(side, i + 1))).map(item => ({ ...item, half: [item.half[1], item.half[0]] })),
  ...[[22, 19, 1.25], [-28, 20.5, 1.9], [52, 7, 0.4], [-48, -9, -2.6]].map(([x, z, heading]) => ({ kind: 'truck', x, z, heading, half: [0.975, 2.65] })),
  ...[[14, 21.5], [15.1, 21.8], [-20, -20], [-6, 21]].map(([x, z]) => ({ kind: 'barrel', x, z, heading: 0, half: [0.29, 0.29] })),
]

/** Finds triangles near a spot quickly. */
function grid(faces, size = 2) {
  const cells = new Map()
  for (const face of faces) {
    const [x0, x1] = [Math.min(...face.map(p => p[0])), Math.max(...face.map(p => p[0]))], [z0, z1] = [Math.min(...face.map(p => p[2])), Math.max(...face.map(p => p[2]))]
    for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++) for (let k = Math.floor(z0 / size); k <= Math.floor(z1 / size); k++) {
      const key = i * 10007 + k
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key).push(face)
    }
  }
  return (x, z) => cells.get(Math.floor(x / size) * 10007 + Math.floor(z / size)) ?? []
}
/** Height of a triangle over a spot, or null if the spot is outside it. */
function over([a, b, c], x, z) {
  const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
  if (Math.abs(det) < 1e-9) return null
  const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det
  return u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6 ? null : u * a[1] + v * b[1] + (1 - u - v) * c[1]
}

export async function readTrack(file) {
  const document = await readModel(file)
  const near = grid([...measurePart(document, 'clay').faces, ...measurePart(document, 'ground').faces])
  /** Height of the drawn clay or infield at a spot, or null. */
  const height = (x, z) => near(x, z).reduce((best, face) => { const y = over(face, x, z); return y !== null && (best === null || y > best) ? y : best }, null)
  /** Which way is up out of the ground there. */
  const normal = (x, z, step = 0.15) => {
    const at = (dx, dz) => height(x + dx, z + dz) ?? height(x, z)
    const n = [at(-step, 0) - at(step, 0), 2 * step, at(0, -step) - at(0, step)], long = Math.hypot(...n)
    return n.map(value => value / long)
  }
  // The wall is every upright drawn face whose corners stand at the contract's distance.
  const faces = measurePart(document, 'props').faces.filter(face => face.every(p => Math.abs(locate(p[0], p[2]).t - WALL) < 0.06))
  const near2 = grid(faces, 4)
  /** How far out the drawn wall stands at a place round the lap: where a level line outward first meets it. */
  const wallAt = s => {
    const spot = place(s, 0), out = [Math.sin(spot.heading - Math.PI / 2), Math.cos(spot.heading - Math.PI / 2)], hit = place(s, WALL)
    let best = Infinity
    for (const face of near2(hit.x, hit.z)) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      const a = face[i], b = face[j], ex = b[0] - a[0], ez = b[2] - a[2], det = out[0] * ez - out[1] * ex
      if (Math.abs(det) < 1e-6) continue
      const along = ((a[0] - spot.x) * out[1] - (a[2] - spot.z) * out[0]) / det
      if (along > -1e-6 && along < 1 + 1e-6) best = Math.min(best, ((a[0] - spot.x) * ez - (a[2] - spot.z) * ex) / det)
    }
    return best < Infinity ? best : null
  }
  return { height, normal, wallAt, faces: faces.length, wallTop: s => { const { x, z } = place(s, CLAY + 0.1); return (height(x, z) ?? 0) + 0.95 } }
}

/** Points on the outside of the drawn car, in car axes: the furthest corner in each of many directions, wings and body included. */
export async function carShape(file) {
  const document = await readModel(file)
  const all = ['frame', 'hood', 'wing_top', 'wing_front', 'bumper_front', 'bumper_rear', 'nerf_left', 'nerf_right', 'panel_left', 'panel_right',
    ...['fl', 'fr', 'rl', 'rr'].map(corner => `tire_${corner}`)].flatMap(name => measurePart(document, name).out)
  const chosen = new Set()
  for (const low of [true, false]) {
    const points = low ? all.filter(p => p[1] < 1) : all // the wall is 0.95 m high, so what is low matters most
    // Also tilted down and up, because the car leans with the bank and then another point is the outermost.
    for (let i = 0; i < 72; i++) for (const tilt of [-0.4, -0.2, 0, 0.2]) {
      const x = Math.sin(i * Math.PI / 36), z = Math.cos(i * Math.PI / 36)
      chosen.add(points.reduce((best, p) => p[0] * x + p[2] * z + p[1] * tilt > best[0] * x + best[2] * z + best[1] * tilt ? p : best))
    }
  }
  return [...chosen]
}
