// Builds a small stand-in game, right or broken on purpose, to prove the checks pass and fail when they
// should. It is not the game and nothing here goes into it.
// node selftest/make.mjs [--break=<name>]   Then run any check with --clone=<printed folder>.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { HOME, args, tools } from '../lib.mjs'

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
  const node = document.createNode(name).setTranslation(at).setMesh(shape)
  parent.addChild(node)
  return node
}
part('hood', [0, 0.6, 0.9], box([0.5, 0.3, 0.9]))
part('frame', [0, 0, 0], box([0.6, 0.5, 2.4]))
part('panel_left', [0.35, 0.6, 0], box([0.03, 0.4, 1]))
part('panel_right', [-0.35, 0.6, 0], box([0.03, 0.4, 1]))
part('wing_top', [0, 1.75, -0.2], box([1.5, 0.7, wrong === 'wing' ? 2.4 : 1.8]))
part('wing_front', [0, 0.7, 1.6], box([0.9, 0.2, 0.6]))
part('bumper_front', [0, 0.4, 1.9], box([0.5, 0.1, 0.1]))
part('bumper_rear', [0, 0.4, -1.7], box([0.5, 0.1, 0.1]))
part('nerf_left', [0.5, 0.35, 0], box([0.1, 0.1, 0.8]))
part('nerf_right', [-0.5, 0.35, 0], box([0.1, 0.1, 0.8]))
part('axle_front', [0, 0.32, 1.1], box([1.1, 0.06, 0.06]))
part('axle_rear', [0, 0.4, -1.1], box([1.1, 0.06, 0.06]))
part('steering_wheel', [0, 0.95, 0.15], box([0.35, 0.3, 0.03]))
if (wrong !== 'part') part('driver', [0, 0.85, -0.4], box([0.45, 0.8, 0.4]))
for (const [corner, x, z, radius, width] of [['fl', 0.66, 1.1, 0.32, 0.22], ['fr', -0.66, 1.1, 0.32, 0.22], ['rl', 0.76, -1.1, 0.38, 0.36], ['rr', -0.855, -1.1, wrong === 'tire' ? 0.46 : 0.42, 0.41]]) {
  const wheel = part(`wheel_${corner}`, [x, radius, z], tube(radius * 0.5, width * 0.8))
  part(`tire_${corner}`, [0, 0, 0], tube(radius, width), wrong === 'parent' ? car : wheel)
}
await new NodeIO().write(path.join(root, 'public/models/car.glb'), document)
fs.copyFileSync(path.join(root, 'public/models/car.glb'), path.join(dist, 'models/car.glb'))
fs.writeFileSync(path.join(root, 'docs/ASSETS.md'), '| File | What | By | Tool | License | Date |\n|---|---|---|---|---|---|\n'
  + (wrong === 'asset' ? '' : '| `public/models/car.glb` | Test car | Verifier | gltf-transform | own work | 2026-12-25 |\n'))

const three = path.join(HOME, 'node_modules/three')
for (const [from, to] of [['build/three.module.js', 'three.module.js'], ['build/three.core.js', 'three.core.js'], ['examples/jsm/loaders/GLTFLoader.js', 'loaders/GLTFLoader.js'],
  ['examples/jsm/utils/BufferGeometryUtils.js', 'utils/BufferGeometryUtils.js'], ['examples/jsm/utils/SkeletonUtils.js', 'utils/SkeletonUtils.js']]) {
  fs.copyFileSync(path.join(three, from), path.join(dist, 'three', to))
}
const here = import.meta.dirname
fs.copyFileSync(path.join(here, 'game.js'), path.join(dist, 'game.js'))
fs.writeFileSync(path.join(dist, 'index.html'), fs.readFileSync(path.join(here, 'index.html'), 'utf8').replace('BREAK_NAME', wrong))
console.log(`--clone="${root}"`)
