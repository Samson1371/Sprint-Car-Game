// AC-0.7 (parts). node 02-car-parts.mjs --clone=<dir> [--file=<glb>] [--out=<dir>]   Light, no browser.
// Sizes: docs/CAR-CONTRACT.md and Part A of docs/REAL-CAR-SPECS.md, commit 30e9b8f. Tolerance 0.01 m.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { HUBS, PIVOTS, TIRE_WIDTHS, args, report, tools } from './lib.mjs'

const options = args()
if (!options.file) { // both models, High and Low, each with its own report
  const codes = ['car.glb', 'car-low.glb'].map(name => spawnSync(process.execPath,
    [import.meta.filename, ...process.argv.slice(2), `--file=${path.join(options.clone, 'public/models', name)}`], { stdio: 'inherit' }).status)
  process.exit(codes.some(Boolean) ? 1 : 0)
}

const load = async name => import(pathToFileURL(tools.resolve(name)).href)
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions')
const { MeshoptDecoder } = await load('meshoptimizer')
const draco = (await load('draco3dgltf')).default

const file = path.resolve(options.file)
const result = report(`02-car-parts-${path.basename(file, '.glb')}`, options)
if (!result.check('AC-0.7', 'model file exists', fs.existsSync(file), file)) { result.save(); process.exit() }

await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco.createDecoderModule() })
const document = await io.read(file)
const nodes = document.getRoot().listNodes()

const CORNERS = ['fl', 'fr', 'rl', 'rr']
const wheels = CORNERS.map(corner => `wheel_${corner}`)
const tires = CORNERS.map(corner => `tire_${corner}`)
const body = ['frame', 'hood', 'panel_left', 'panel_right', 'wing_top', 'wing_front', 'bumper_front', 'bumper_rear',
  'nerf_left', 'nerf_right', 'axle_front', 'axle_rear', 'steering_wheel', 'driver']
const parts = [...body, ...wheels, ...tires]
const byName = Object.groupBy(nodes, node => node.getName())
const get = name => byName[name]?.[0]

for (const name of ['car', ...parts]) {
  result.check('AC-0.7', `exactly one object named ${name}`, byName[name]?.length === 1, `${byName[name]?.length ?? 0} found`)
}
for (const name of [...body, ...wheels]) {
  if (get(name)) result.check('AC-0.7', `${name} is a child of car`, get(name).getParentNode()?.getName() === 'car', get(name).getParentNode()?.getName() ?? 'no parent')
}
for (const corner of CORNERS) {
  const tire = get(`tire_${corner}`)
  if (tire) result.check('AC-0.7', `tire_${corner} is a child of wheel_${corner}`, tire.getParentNode()?.getName() === `wheel_${corner}`, tire.getParentNode()?.getName() ?? 'no parent')
}
const extra = nodes.map(node => node.getName()).filter(name => name !== 'car' && !parts.includes(name))
result.info('AC-0.7', 'objects not in the contract', extra.length ? extra.join(', ') : 'none')

const apply = (m, [x, y, z]) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i])

/** Every drawn corner point of a part in car space, without the parts that hang from it. */
function points(name) {
  const out = [], faces = []
  let triangles = 0
  const walk = node => {
    const matrix = node.getWorldMatrix()
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const position = primitive.getAttribute('POSITION')
      const used = primitive.getIndices()?.getArray() ?? Array.from({ length: position.getCount() }, (_, i) => i)
      triangles += used.length / 3
      const placed = new Map([...new Set(used)].map(index => [index, apply(matrix, position.getElement(index, []))]))
      out.push(...placed.values())
      for (let i = 0; i < used.length; i += 3) faces.push([0, 1, 2].map(k => placed.get(used[i + k])))
    }
    for (const child of node.listChildren()) if (!parts.includes(child.getName())) walk(child)
  }
  if (get(name)) walk(get(name))
  const bound = pick => [0, 1, 2].map(axis => out.reduce((best, point) => pick(best, point[axis]), pick === Math.min ? Infinity : -Infinity))
  const min = bound(Math.min), max = bound(Math.max)
  return { out, faces, triangles, min, max, size: max.map((value, axis) => value - min[axis]), middle: max.map((value, axis) => (value + min[axis]) / 2) }
}
const shape = Object.fromEntries(parts.map(name => [name, points(name)]))
const show = list => `[${list.map(value => value.toFixed(3)).join(', ')}]`
const near = (ac, what, got, want, tolerance = 0.01) =>
  result.check(ac, what, Math.abs(got - want) <= tolerance, `want ${want} ±${tolerance}, got ${got.toFixed(3)}`)

for (const name of parts) result.check('AC-0.7', `${name} has geometry`, shape[name].triangles > 0, `${shape[name].triangles} triangles`)

const car = get('car')
if (car) {
  const m = car.getWorldMatrix()
  result.check('AC-0.7', 'car origin at 0,0,0 with no turn or scale', m.every((value, i) => Math.abs(value - (i % 5 === 0 ? 1 : 0)) < 1e-3), show(m.slice(12, 15)))
}
for (const corner of CORNERS) {
  const [x, radius, z] = HUBS[corner]
  for (const name of [`wheel_${corner}`, `tire_${corner}`]) {
    if (!get(name)) continue
    const m = get(name).getWorldMatrix()
    const at = m.slice(12, 15)
    result.check('AC-0.7', `${name} pivot at the hub center`, Math.hypot(at[0] - x, at[1] - radius, at[2] - z) <= 0.01, `want ${show([x, radius, z])}, got ${show(at)}`)
    // Wheels spin about local X and steer about local Y, so those axes must line up with the car's.
    const length = Math.hypot(m[0], m[1], m[2]), height = Math.hypot(m[4], m[5], m[6])
    if (name.startsWith('wheel')) result.check('AC-0.7', `${name} local X points left and local Y up`, m[0] / length > 0.9998 && m[5] / height > 0.9998, `x·left ${(m[0] / length).toFixed(4)}, y·up ${(m[5] / height).toFixed(4)}`)
  }
  const tire = shape[`tire_${corner}`]
  if (!tire.out.length) continue
  const hub = get(`tire_${corner}`).getWorldMatrix().slice(12, 15)
  near('AC-0.7', `tire_${corner} radius`, tire.out.reduce((best, point) => Math.max(best, Math.hypot(point[1] - hub[1], point[2] - hub[2])), 0), radius)
  near('AC-0.7', `tire_${corner} width`, tire.size[0], TIRE_WIDTHS[corner])
  near('AC-0.7', `tire_${corner} centered on its hub`, tire.middle[0], x)
  near('AC-0.7', `tire_${corner} touches the ground`, tire.min[1], 0)
}
near('AC-0.7', 'overall width at rear tires', shape.tire_rl.max[0] - shape.tire_rr.min[0], 1.98)
for (const corner of CORNERS) {
  // 15 inches is the barrel the tire sits on. Rim lips and the beadlock ring are bigger.
  const [, y, z] = HUBS[corner]
  const barrel = shape[`wheel_${corner}`].out.filter(point => Math.abs(2 * Math.hypot(point[1] - y, point[2] - z) - 0.381) <= 0.01).map(point => point[0])
  const wide = barrel.reduce((most, x) => Math.max(most, x), -Infinity) - barrel.reduce((least, x) => Math.min(least, x), Infinity)
  result.check('AC-0.7', `wheel_${corner} has a 0.381 m barrel`, wide >= TIRE_WIDTHS[corner] * 0.3, `${wide.toFixed(3)} m wide; largest ring ${Math.max(shape[`wheel_${corner}`].size[1], shape[`wheel_${corner}`].size[2]).toFixed(3)} m`)
}

/** Cuts a part with an upright plane at this x and returns the outline points as [ahead, up]. */
function cut(name, x) {
  const line = []
  for (const face of shape[name].faces) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const p = face[a], q = face[b]
    if ((p[0] - x) * (q[0] - x) >= 0) continue
    const t = (x - p[0]) / (q[0] - p[0])
    line.push([p[2] + t * (q[2] - p[2]), p[1] + t * (q[1] - p[1])])
  }
  return line
}
/** Length and height of an outline in its own tilt: the tightest box at any tilt up to 30 degrees. */
function box(line) {
  let best = null
  for (let degrees = -30; degrees <= 30; degrees += 0.25) {
    const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180)
    const along = line.map(([z, y]) => z * c + y * s), up = line.map(([z, y]) => y * c - z * s)
    const range = list => list.reduce((most, value) => Math.max(most, value), -Infinity) - list.reduce((least, value) => Math.min(least, value), Infinity)
    const length = range(along), height = range(up)
    if (!best || length * height < best.area) best = { area: length * height, length, height, degrees }
  }
  return best
}
/** Front edge to back edge in a straight line, without the wicker bill that stands on the back edge. */
function chord(line) {
  let far = { length: 0 }
  for (const front of line) for (const back of line) {
    const length = Math.hypot(front[0] - back[0], front[1] - back[1])
    if (front[0] > back[0] && length > far.length) far = { length, front, back }
  }
  const along = far.front.map((value, i) => (value - far.back[i]) / far.length)
  const height = ([z, y]) => y * along[0] - z * along[1]
  const back = line.filter(point => Math.hypot(point[0] - far.back[0], point[1] - far.back[1]) < 0.07).sort((a, b) => height(a) - height(b))[0]
  return Math.hypot(far.front[0] - back[0], far.front[1] - back[1])
}
const ahead = line => line.reduce((most, point) => Math.max(most, point[0]), -Infinity)

/** Checks a wing: the thinnest cut between the boards is the bare foil, without rails or mounts. */
function wing(name, want) {
  const part = shape[name]
  if (!part.faces.length) return null
  const middle = part.middle[0], half = part.size[0] / 2
  result.check('AC-0.7', `${name} width: foil ${want.width} m plus thin side boards`, part.size[0] >= want.width - 0.01 && part.size[0] <= want.width + 0.05, part.size[0].toFixed(3))
  const foil = [-0.8, -0.63, -0.41, -0.22, 0.03, 0.17, 0.39, 0.58, 0.77].map(share => cut(name, middle + share * half)).filter(line => line.length)
    .map(line => ({ line, ...box(line) })).sort((a, b) => a.height - b.height)[0]
  if (!result.check('AC-0.7', `${name} has a foil between its side boards`, Boolean(foil))) return null
  const tilt = [Math.cos(foil.degrees * Math.PI / 180), Math.sin(foil.degrees * Math.PI / 180)]
  near('AC-0.7', `${name} foil length`, chord(foil.line), want.chord)
  const reach = line => line.reduce((most, [z, y]) => Math.max(most, z * tilt[0] + y * tilt[1]), -Infinity)
  // The wicker bill stands on the foil, so it is allowed on top of the foil's own thickness.
  result.check('AC-0.7', `${name} foil thickness with its wicker bill is ${want.thick} + ${want.wicker} m at most`, foil.height <= want.thick + want.wicker + 0.01, `${foil.height.toFixed(3)}, tilt ${foil.degrees} degrees`)
  for (const [label, sign] of [['left', 1], ['right', -1]]) {
    const edge = middle + sign * half
    const boards = [0.002, 0.004, 0.008, 0.015].map(depth => cut(name, edge - sign * depth)).filter(line => line.length).map(line => ({ line, ...box(line) })).sort((a, b) => b.length - a.length)[0]
    if (!result.check('AC-0.7', `${name} has a ${label} side board`, Boolean(boards))) continue
    near('AC-0.7', `${name} ${label} side board length`, boards.length, want.board[0])
    near('AC-0.7', `${name} ${label} side board height`, boards.height, want.board[1])
    if (want.past) result.check('AC-0.7', `${name} ${label} side board is ${want.past} m past the front edge at most`, reach(boards.line) - reach(foil.line) <= want.past + 0.01,
      `${(reach(boards.line) - reach(foil.line)).toFixed(3)} along the wing's ${foil.degrees} degree tilt; ${(ahead(boards.line) - ahead(foil.line)).toFixed(3)} level with the ground`)
  }
  return foil
}
near('AC-0.7', 'highest point of wing_top', shape.wing_top.max[1], 2.1)
wing('wing_top', { width: 1.52, chord: 1.52, thick: 0.23, wicker: 0.038, board: [1.83, 0.76] })
result.check('AC-0.7', 'wing_top does not stick out past the rear tires', shape.wing_top.min[0] >= -1.07 && shape.wing_top.max[0] <= 0.93 && shape.wing_top.min[2] >= -1.53,
  `x ${shape.wing_top.min[0].toFixed(3)} to ${shape.wing_top.max[0].toFixed(3)} (allowed -1.06 to 0.92), back z ${shape.wing_top.min[2].toFixed(3)} (allowed -1.52)`)
const nose = wing('wing_front', { width: 0.91, chord: 0.61, thick: 0.09, wicker: 0.05, board: [0.66, 0.3], past: 0.025 })
if (nose) {
  const tip = ahead(nose.line), axle = ahead(cut('axle_front', 0.2)), bumper = shape.bumper_front.max[2]
  result.check('AC-0.7', 'wing_front front edge is 0.51 m ahead of the front axle at most', tip - axle <= 0.52, `${(tip - axle).toFixed(3)} (edge z ${tip.toFixed(3)}, axle front z ${axle.toFixed(3)})`)
  result.check('AC-0.7', 'wing_front front edge is 0.025 m or more behind the front of the bumper', bumper - tip >= 0.015, (bumper - tip).toFixed(3))
}
result.look('AC-0.7', 'Part A items to find in the garage pictures', 'wing slider and cylinder, both wicker bills, flat top surface, square corners, rivets and dents, torsion bars, quick-change rear end, '
  + 'eight intake stacks in two rows of four, magneto, fuel lines, headers both sides, oil tank and lines, no turbo or hood scoop')

const side = (what, ok, got) => result.check('AC-0.7', what, ok, got)
side('left parts are on +X, right parts on -X', shape.panel_left.middle[0] > 0 && shape.nerf_left.middle[0] > 0 && shape.panel_right.middle[0] < 0 && shape.nerf_right.middle[0] < 0,
  ['panel_left', 'nerf_left', 'panel_right', 'nerf_right'].map(name => shape[name].middle[0].toFixed(2)).join(' '))
side('front parts are ahead of rear parts', shape.bumper_front.min[2] > shape.bumper_rear.max[2] && shape.wing_front.middle[2] > shape.wing_top.middle[2] && shape.hood.middle[2] > shape.driver.middle[2],
  ['bumper_front', 'wing_front', 'hood', 'wing_top', 'driver', 'bumper_rear'].map(name => `${name} ${shape[name].middle[2].toFixed(2)}`).join(', '))
for (const [name, want] of Object.entries(PIVOTS)) {
  if (!get(name)) continue
  const at = get(name).getWorldMatrix().slice(12, 15)
  result.check('AC-0.7', `${name} pivot`, Math.hypot(...at.map((value, i) => value - want[i])) <= 0.01, `want ${show(want)}, got ${show(at)}`)
}
const total = parts.reduce((sum, name) => sum + shape[name].triangles, 0)
result.info('AC-0.7', 'model size', `${total} triangles, ${(fs.statSync(file).size / 1e6).toFixed(2)} MB, ${document.getRoot().listTextures().length} textures`)
result.save()
