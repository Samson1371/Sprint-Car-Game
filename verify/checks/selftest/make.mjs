// Builds a small stand-in game, right or broken on purpose, to prove the checks pass and fail when they
// should. It is not the game and nothing here goes into it.
// node selftest/make.mjs [--break=<name>]   Then run any check with --clone=<printed folder>.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { HOME, HUBS, PIVOTS, TIRE_WIDTHS, args, tools } from '../lib.mjs'

const wrong = args().break ?? ''
const root = path.join(HOME, 'selftest', wrong || 'good')
fs.rmSync(root, { recursive: true, force: true })
const dist = path.join(root, 'dist')
for (const folder of ['docs', 'public/models', 'dist/models', 'dist/three/loaders', 'dist/three/utils']) fs.mkdirSync(path.join(root, folder), { recursive: true })

const { Document, NodeIO } = await import(pathToFileURL(tools.resolve('@gltf-transform/core')).href)
const document = new Document()
const buffer = document.createBuffer()
const material = document.createMaterial('paint').setBaseColorFactor([0.8, 0.1, 0.1, 1])
const scene = document.createScene()
const car = document.createNode('car')
scene.addChild(car)

function mesh(positions, indices) {
  return document.createMesh().addPrimitive(document.createPrimitive().setMaterial(material)
    .setAttribute('POSITION', document.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(buffer))
    .setIndices(document.createAccessor().setType('SCALAR').setArray(new Uint16Array(indices)).setBuffer(buffer)))
}
function box([w, h, l]) {
  const positions = []
  for (const x of [-w / 2, w / 2]) for (const y of [-h / 2, h / 2]) for (const z of [-l / 2, l / 2]) positions.push(x, y, z)
  return mesh(positions, [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3])
}
/** Several boxes in one object: [size, middle] each. */
function boxes(list) {
  const positions = [], indices = []
  for (const [size, middle] of list) {
    const primitive = box(size).listPrimitives()[0]
    const start = positions.length / 3
    positions.push(...primitive.getAttribute('POSITION').getArray().map((value, i) => value + middle[i % 3]))
    indices.push(...primitive.getIndices().getArray().map(index => index + start))
  }
  return mesh(positions, indices)
}
/** Nose wing: foil, two side boards and a wicker bill, with a rail underneath. */
const wing = (width, chord, long, tall, bill) => boxes([[[width, 0.05, chord], [0, 0, 0]], [[0.01, tall, long], [width / 2, 0, 0]], [[0.01, tall, long], [-width / 2, 0, 0]],
  [[width, bill, 0.004], [0, 0.025 + bill / 2, 0.002 - chord / 2]], [[0.04, 0.05, 0.6], [0.03 * width, -0.05, 0]]])
/** Turns a shape front edge down. */
function tilted(shape, degrees) {
  const position = shape.listPrimitives()[0].getAttribute('POSITION'), list = position.getArray()
  const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180)
  for (let i = 0; i < list.length; i += 3) [list[i + 1], list[i + 2]] = [list[i + 1] * c - list[i + 2] * s, list[i + 2] * c + list[i + 1] * s]
  position.setArray(list)
  return shape
}
/** Top wing: foil, boards, bill, two rails, a middle bracket and four braces a side. */
function topWing() {
  const chord = wrong === 'chord' ? 1.7 : 1.52, long = wrong === 'wing' ? 1.95 : 1.83
  const list = [[[1.52, 0.05, chord], [0, 0, 0]], [[0.01, 0.76, long], [0.76, 0, 0]], [[0.01, 0.76, long], [-0.76, 0, 0]], [[1.52, 0.038, 0.004], [0, 0.044, 0.002 - chord / 2]],
    ...[0.25, -0.25, 0].map(x => [[0.04, 0.05, 0.6], [x, -0.05, 0]])]
  const shape = boxes(list), primitive = shape.listPrimitives()[0]
  const positions = [...primitive.getAttribute('POSITION').getArray()], indices = [...primitive.getIndices().getArray()]
  const beam = points => { // a bar through these points, in one piece
    const start = positions.length / 3
    for (const [x, y, z] of points) for (const up of [0, 0.02]) for (const ahead of [-0.01, 0.01]) positions.push(x, y + up, z + ahead)
    const one = box([1, 1, 1]).listPrimitives()[0].getIndices().getArray()
    for (let i = 0; i < points.length - 1; i++) indices.push(...one.map(index => index + start + 4 * i))
  }
  // Foot and board end of each brace along the wing. The end braces lean out past the foil, whose edges are at 0.76.
  const places = [[0.72, 0.82], [0.25, 0.27], [-0.25, -0.27], [-0.72, -0.82]]
  if (wrong === 'fifth') places.push([0, 0])
  for (const side of [1, -1]) for (const [n, [foot, head]] of places.entries()) {
    if (side === 1 && ((wrong === 'brace' && n === 1) || (wrong === 'endbrace' && n === 3))) continue
    const loose = wrong === 'loose' && n === 1
    const low = [side * 0.55, loose ? 0.05 : 0.02, wrong === 'endfoot' && n === 0 && side === 1 ? 0.8 : foot], high = [side * (loose ? 0.74 : 0.757), wrong === 'lowbrace' ? 0.15 : 0.33, head]
    beam(wrong === 'bent' && n === 2 ? [low, [side * 0.65, 0.12, foot], high] : [low, high])
  }
  return tilted(mesh(positions, indices), wrong === 'angle' ? 10 : 22)
}
function tube(radius, width, sides = 32) {
  const positions = [], indices = []
  for (let i = 0; i < sides; i++) for (const x of [-width / 2, width / 2]) positions.push(x, radius * Math.cos(2 * Math.PI * i / sides), radius * Math.sin(2 * Math.PI * i / sides))
  for (let i = 0; i < sides; i++) {
    const a = 2 * i, b = 2 * ((i + 1) % sides)
    indices.push(a, a + 1, b + 1, a, b + 1, b)
  }
  return mesh(positions, indices)
}
const part = (name, at, shape, parent = car) => {
  const pivot = PIVOTS[name] ?? at
  const position = shape.listPrimitives()[0].getAttribute('POSITION')
  position.setArray(position.getArray().map((value, i) => value + at[i % 3] - pivot[i % 3]))
  const node = document.createNode(name).setTranslation(wrong === 'pivot' && name === 'hood' ? pivot.map(value => value + 0.05) : pivot).setMesh(shape)
  parent.addChild(node)
  return node
}
part('hood', [0, 0.6, 0.9], box([0.5, 0.3, 0.9]))
// The slider posts and cylinder reach up to the wing's rails.
part('frame', [0, 0, 0], boxes([[[0.6, 0.5, 2.4], [0, 0, 0]], ...[0.25, -0.25, 0].map(x => [[0.03, 1.4, 0.03], [x, wrong === 'slider' ? 0.9 : 0.95, -0.5]]), ...(wrong === 'cage' ? [[[0.04, 1.9, 0.04], [0.5, 0.95, -0.5]]] : [])]))
part('panel_left', [0.35, 0.6, 0], box([0.03, 0.4, 1]))
part('panel_right', [-0.35, 0.6, 0], box([0.03, 0.4, 1]))
part('wing_top', [0, wrong === 'height' ? 1.405 : 1.705, wrong === 'overhang' ? -0.8 : -0.5], topWing())
part('wing_front', [0, 0.75, wrong === 'nose' ? 1.45 : 1.3], wing(0.91, 0.61, 0.66, 0.3, 0.05))
part('bumper_front', [0, 0.4, 1.65], box([0.5, 0.1, 0.1]))
part('bumper_rear', [0, 0.4, -1.7], box([0.5, 0.1, 0.1]))
part('nerf_left', [0.5, 0.35, 0], box([0.1, 0.1, 0.8]))
part('nerf_right', [-0.5, 0.35, 0], box([0.1, 0.1, 0.8]))
part('axle_front', [0, 0.344, 1.1], box([1.1, 0.06, 0.06]))
part('axle_rear', [0, 0.4, -1.1], box([1.1, 0.06, 0.06]))
part('steering_wheel', [0, 0.95, 0.15], box([0.35, 0.3, 0.03]))
if (wrong !== 'part') part('driver', [0, 0.85, -0.4], box([0.45, 0.8, 0.4]))
for (const [corner, [x, height, z]] of Object.entries(HUBS)) {
  const width = TIRE_WIDTHS[corner], radius = wrong === 'tire' && corner === 'rr' ? 0.46 : height
  const wheel = part(`wheel_${corner}`, [x, radius, z], tube(0.381 / 2, width * 0.8))
  part(`tire_${corner}`, [0, 0, 0], tube(radius, width), wrong === 'parent' ? car : wheel)
}
await new NodeIO().write(path.join(root, 'public/models/car.glb'), document)
fs.copyFileSync(path.join(root, 'public/models/car.glb'), path.join(root, 'public/models/car-low.glb'))
fs.cpSync(path.join(root, 'public/models'), path.join(dist, 'models'), { recursive: true })
fs.writeFileSync(path.join(root, 'docs/ASSETS.md'), '| File | What | By | Tool | License | Date |\n|---|---|---|---|---|---|\n'
  + (wrong === 'asset' ? '' : '| `public/models/car.glb`, `public/models/car-low.glb` | Test car | Verifier | gltf-transform | own work | 2026-12-25 |\n'))

const three = path.join(HOME, 'node_modules/three')
for (const [from, to] of [['build/three.module.js', 'three.module.js'], ['build/three.core.js', 'three.core.js'], ['examples/jsm/loaders/GLTFLoader.js', 'loaders/GLTFLoader.js'],
  ['examples/jsm/utils/BufferGeometryUtils.js', 'utils/BufferGeometryUtils.js'], ['examples/jsm/utils/SkeletonUtils.js', 'utils/SkeletonUtils.js']]) {
  fs.copyFileSync(path.join(three, from), path.join(dist, 'three', to))
}
const here = import.meta.dirname
fs.copyFileSync(path.join(here, 'game.js'), path.join(dist, 'game.js'))
fs.writeFileSync(path.join(dist, 'index.html'), fs.readFileSync(path.join(here, 'index.html'), 'utf8').replace('BREAK_NAME', wrong))
console.log(`--clone="${root}"`)
