// AC-0.7 (parts). node 02-car-parts.mjs --clone=<dir> [--file=<glb>] [--out=<dir>]   Light, no browser.
// Tolerance for sizes the contract states as numbers: 0.01 m. For "about" sizes: 0.15 m.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { args, report, tools } from './lib.mjs'

const load = async name => import(pathToFileURL(tools.resolve(name)).href)
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions')
const { MeshoptDecoder } = await load('meshoptimizer')
const draco = (await load('draco3dgltf')).default

const options = args()
const result = report('02-car-parts', options)
const file = path.resolve(options.file ?? path.join(options.clone, 'public/models/car.glb'))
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
  const out = []
  let triangles = 0
  const walk = node => {
    const matrix = node.getWorldMatrix()
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const position = primitive.getAttribute('POSITION')
      const used = primitive.getIndices()?.getArray() ?? Array.from({ length: position.getCount() }, (_, i) => i)
      triangles += used.length / 3
      for (const index of new Set(used)) out.push(apply(matrix, position.getElement(index, [])))
    }
    for (const child of node.listChildren()) if (!parts.includes(child.getName())) walk(child)
  }
  if (get(name)) walk(get(name))
  const bound = pick => [0, 1, 2].map(axis => out.reduce((best, point) => pick(best, point[axis]), pick === Math.min ? Infinity : -Infinity))
  const min = bound(Math.min), max = bound(Math.max)
  return { out, triangles, min, max, size: max.map((value, axis) => value - min[axis]), middle: max.map((value, axis) => (value + min[axis]) / 2) }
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
const HUBS = { fl: [0.66, 0.32, 1.1], fr: [-0.66, 0.32, 1.1], rl: [0.76, 0.38, -1.1], rr: [-0.855, 0.42, -1.1] }
const WIDTHS = { fl: 0.22, fr: 0.22, rl: 0.36, rr: 0.41 }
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
  near('AC-0.7', `tire_${corner} width`, tire.size[0], WIDTHS[corner])
  near('AC-0.7', `tire_${corner} centered on its hub`, tire.middle[0], x)
  near('AC-0.7', `tire_${corner} touches the ground`, tire.min[1], 0)
}
near('AC-0.7', 'overall width at rear tires', shape.tire_rl.max[0] - shape.tire_rr.min[0], 2)
near('AC-0.7', 'highest point of wing_top', shape.wing_top.max[1], 2.1)
near('AC-0.7', 'wing_top width, about 1.5', shape.wing_top.size[0], 1.5, 0.15)
result.check('AC-0.7', 'wing_top length: wing about 1.5, side boards 1.83 at most', shape.wing_top.size[2] >= 1.35 && shape.wing_top.size[2] <= 1.84, shape.wing_top.size[2].toFixed(3))
result.look('AC-0.7', 'wing_top total height; side boards alone may be 0.76 at most', shape.wing_top.size[1].toFixed(3))
const front = [shape.wing_front.size[0], shape.wing_front.size[2]].sort((a, b) => b - a)
near('AC-0.7', 'wing_front long side, about 0.9', front[0], 0.9, 0.15)
near('AC-0.7', 'wing_front short side, about 0.6', front[1], 0.6, 0.15)

const side = (what, ok, got) => result.check('AC-0.7', what, ok, got)
side('left parts are on +X, right parts on -X', shape.panel_left.middle[0] > 0 && shape.nerf_left.middle[0] > 0 && shape.panel_right.middle[0] < 0 && shape.nerf_right.middle[0] < 0,
  ['panel_left', 'nerf_left', 'panel_right', 'nerf_right'].map(name => shape[name].middle[0].toFixed(2)).join(' '))
side('front parts are ahead of rear parts', shape.bumper_front.min[2] > shape.bumper_rear.max[2] && shape.wing_front.middle[2] > shape.wing_top.middle[2] && shape.hood.middle[2] > shape.driver.middle[2],
  ['bumper_front', 'wing_front', 'hood', 'wing_top', 'driver', 'bumper_rear'].map(name => `${name} ${shape[name].middle[2].toFixed(2)}`).join(', '))
for (const [name, z] of [['axle_front', 1.1], ['axle_rear', -1.1]]) {
  if (!get(name)) continue
  const at = get(name).getWorldMatrix().slice(12, 15)
  side(`${name} pivot at the axle center`, Math.abs(at[2] - z) <= 0.01 && Math.abs(at[0] - shape[name].middle[0]) <= 0.05, `pivot ${show(at)}, middle ${show(shape[name].middle)}`)
}
for (const name of body) {
  if (get(name)) result.look('AC-0.7', `${name} pivot, compare with the contract table`, `pivot ${show(get(name).getWorldMatrix().slice(12, 15))} box ${show(shape[name].min)} to ${show(shape[name].max)}`)
}
const total = parts.reduce((sum, name) => sum + shape[name].triangles, 0)
result.info('AC-0.7', 'model size', `${total} triangles, ${(fs.statSync(file).size / 1e6).toFixed(2)} MB, ${document.getRoot().listTextures().length} textures`)
result.save()
