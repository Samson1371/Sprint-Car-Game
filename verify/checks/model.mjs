// Reads a car model file and measures its parts in car space. Used by 02-car-parts and 10-views.
import { pathToFileURL } from 'node:url'
import { HUBS, PIVOTS, tools } from './lib.mjs'

const load = async name => import(pathToFileURL(tools.resolve(name)).href)
export const PARTS = [...Object.keys(PIVOTS), ...Object.keys(HUBS).flatMap(corner => [`wheel_${corner}`, `tire_${corner}`])]

export async function readModel(file) {
  const { NodeIO } = await load('@gltf-transform/core')
  const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions')
  const { MeshoptDecoder } = await load('meshoptimizer')
  const draco = (await load('draco3dgltf')).default
  await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco.createDecoderModule() })
  return io.read(file)
}

const apply = (m, [x, y, z]) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i])

/** Every drawn corner point and triangle of a part in car space, without the parts that hang from it. */
export function measurePart(document, name) {
  const top = document.getRoot().listNodes().find(node => node.getName() === name)
  const out = [], faces = []
  let triangles = 0
  const walk = node => {
    const matrix = node.getWorldMatrix()
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const position = primitive.getAttribute('POSITION')
      const used = primitive.getIndices()?.getArray() ?? Array.from({ length: position.getCount() }, (_, i) => i)
      triangles += used.length / 3
      const placed = new Map([...new Set(used)].map(index => [index, apply(matrix, position.getElement(index, []))]))
      for (const point of placed.values()) out.push(point) // one at a time: a big part has more points than a call can take
      for (let i = 0; i < used.length; i += 3) faces.push([0, 1, 2].map(k => placed.get(used[i + k])))
    }
    for (const child of node.listChildren()) if (!PARTS.includes(child.getName())) walk(child)
  }
  if (top) walk(top)
  const bound = pick => [0, 1, 2].map(axis => out.reduce((best, point) => pick(best, point[axis]), pick === Math.min ? Infinity : -Infinity))
  const min = bound(Math.min), max = bound(Math.max)
  return { out, faces, triangles, min, max, size: max.map((value, axis) => value - min[axis]), middle: max.map((value, axis) => (value + min[axis]) / 2) }
}

/** Cuts triangles with an upright plane at this x and returns the outline as short lines of two [ahead, up] points. */
export function linesAt(faces, x) {
  return faces.map(face => [[0, 1], [1, 2], [2, 0]].flatMap(([a, b]) => {
    const p = face[a], q = face[b]
    if ((p[0] - x) * (q[0] - x) >= 0) return []
    const t = (x - p[0]) / (q[0] - p[0])
    return [[p[2] + t * (q[2] - p[2]), p[1] + t * (q[1] - p[1])]]
  })).filter(line => line.length === 2)
}
export const cutAt = (faces, x) => linesAt(faces, x).flat()
export const span = list => [list.reduce((least, value) => Math.min(least, value), Infinity), list.reduce((most, value) => Math.max(most, value), -Infinity)]

/** Length and height of an outline in its own tilt: the tightest box at any tilt up to 45 degrees. Minus is front edge low. */
export function box(line) {
  let best = null
  for (let degrees = -45; degrees <= 45; degrees += 0.25) {
    const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180)
    const along = span(line.map(([z, y]) => z * c + y * s)), up = span(line.map(([z, y]) => y * c - z * s))
    const length = along[1] - along[0], height = up[1] - up[0]
    if (!best || length * height < best.area) best = { area: length * height, length, height, degrees }
  }
  return best
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const bounds = faces => [0, 1, 2].map(axis => span(faces.flatMap(face => face.map(point => point[axis]))))

/** Splits triangles into the separate pieces they form. Corners closer than half a millimetre are one corner. */
export function shells(faces) {
  const parent = new Map()
  const root = key => { while (parent.get(key) !== key) key = parent.get(key); return key }
  const keys = faces.map(face => face.map(point => point.map(value => Math.round(value * 2000)).join()))
  for (const list of keys) {
    for (const key of list) if (!parent.has(key)) parent.set(key, key)
    for (const key of list.slice(1)) parent.set(root(key), root(list[0]))
  }
  const groups = Map.groupBy(faces.keys(), index => root(keys[index][0]))
  return [...groups.values()].map(list => { const own = list.map(index => faces[index]); return { faces: own, box: bounds(own) } })
}

/** Where a line crosses a triangle, as a share of the line's length, or null. */
export function hit(from, way, [a, b, c]) {
  const e1 = sub(b, a), e2 = sub(c, a), h = cross(way, e2), det = dot(e1, h)
  if (Math.abs(det) < 1e-14) return null
  const s = sub(from, a), u = dot(s, h) / det
  if (u < 0 || u > 1) return null
  const q = cross(s, e1), v = dot(way, q) / det
  return v < 0 || u + v > 1 ? null : dot(e2, q) / det
}
/** Distance from a point to a triangle. */
export function toTriangle(p, [a, b, c]) {
  const n = cross(sub(b, a), sub(c, a)), size = Math.sqrt(dot(n, n))
  if (size > 1e-12 && [[a, b], [b, c], [c, a]].every(([from, to]) => dot(cross(sub(to, from), sub(p, from)), n) >= 0)) return Math.abs(dot(sub(p, a), n)) / size
  return Math.min(...[[a, b], [b, c], [c, a]].map(([from, to]) => {
    const way = sub(to, from), t = Math.min(1, Math.max(0, dot(sub(p, from), way) / (dot(way, way) || 1)))
    return Math.hypot(...from.map((value, i) => value + t * way[i] - p[i]))
  }))
}
const close = (a, b, reach) => a.every((range, axis) => range[0] <= b[axis][1] + reach && b[axis][0] <= range[1] + reach)

/** True if the two pieces pass through each other. */
export function crosses(a, b) {
  if (!close(a.box, b.box, 0)) return false
  const test = (one, two) => {
    const targets = two.faces.map(face => ({ face, box: bounds([face]) })).filter(item => close(item.box, one.box, 0))
    return one.faces.some(face => {
      const own = bounds([face])
      return close(own, two.box, 0) && targets.some(item => close(own, item.box, 0) && [[0, 1], [1, 2], [2, 0]].some(([i, k]) => {
        const at = hit(face[i], sub(face[k], face[i]), item.face)
        return at !== null && at >= 0 && at <= 1
      }))
    })
  }
  return test(a, b) || test(b, a)
}
/** True if the two pieces pass through each other or come within this distance. */
export function touches(a, b, reach) {
  if (!close(a.box, b.box, reach)) return false
  const near = (one, two) => one.faces.some(face => face.some(point => close(point.map(value => [value, value]), two.box, reach) && two.faces.some(other => toTriangle(point, other) <= reach)))
  return crosses(a, b) || near(a, b) || near(b, a)
}

/** The two ends of a long thin piece, how thick it is, and how far it strays from a straight line between them. */
export function rod(piece) {
  const points = [...new Map(piece.faces.flat().map(point => [point.map(value => value.toFixed(5)).join(), point])).values()]
  const mean = list => [0, 1, 2].map(axis => list.reduce((sum, point) => sum + point[axis], 0) / list.length)
  let from = points[0], to = points[0]
  for (const a of points) for (const b of points) if (Math.hypot(...sub(a, b)) > Math.hypot(...sub(from, to))) [from, to] = [a, b]
  let ends
  for (let turn = 0; turn < 4; turn++) { // start from the longest diagonal, then settle on the middle line
    const way = sub(to, from), length = Math.hypot(...way), place = point => dot(sub(point, from), way) / length
    const [low, high] = span(points.map(place))
    ends = [points.filter(point => place(point) < low + 0.025), points.filter(point => place(point) > high - 0.025)]
    ;[from, to] = ends.map(mean)
  }
  const way = sub(to, from), length = Math.hypot(...way)
  const off = point => Math.hypot(...cross(sub(point, from), way)) / length
  const thick = Math.max(...ends.flat().map(off))
  return { ends: [from, to].map((middle, i) => ({ middle, points: ends[i] })), length, thick: 2 * thick, bend: Math.max(...points.map(off)) - thick }
}

/** How much of a picture these triangles cover, seen from `eye`. `way(x, y)` gives the direction of a spot in the picture. */
export function covered(faces, eye, way, across = 96, down = 54) {
  const spots = []
  for (let row = 0; row < down; row++) for (let column = 0; column < across; column++) {
    const ray = way((column + 0.5) / across * 2 - 1, 1 - (row + 0.5) / down * 2)
    if (!faces.some(face => { const at = hit(eye, ray, face); return at !== null && at > 0 })) continue
    // Degrees to the side of straight ahead (+Z), and degrees above level.
    spots.push({ side: Math.atan2(ray[0], ray[2]) * 180 / Math.PI, rise: Math.atan2(ray[1], Math.hypot(ray[0], ray[2])) * 180 / Math.PI })
  }
  // The grid is only good to a degree or so. The lowest part ahead is always on an edge, so read that off the edges.
  const rises = []
  for (const face of faces) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) for (let i = 0; i <= 40; i++) {
    const to = sub(face[a].map((value, axis) => value + (face[b][axis] - value) * i / 40), eye)
    if (Math.abs(Math.atan2(to[0], to[2])) * 180 / Math.PI <= 25) rises.push(Math.atan2(to[1], Math.hypot(to[0], to[2])) * 180 / Math.PI)
  }
  return { share: spots.length / (across * down), lowestAhead: rises.length ? span(rises)[0] : null, lowest: spots.length ? Math.min(...spots.map(spot => spot.rise)) : null }
}
