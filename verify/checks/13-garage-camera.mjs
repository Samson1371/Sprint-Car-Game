// AC-0.8: the camera never goes through the car or the floor. HEAVY: needs the machine.
// node 13-garage-camera.mjs --clone=<dir> [--seed=1] [--out=<dir>]
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { PAD, VIEWS, args, aroundCar, openPage, report, show, sleep, tools, withGame } from './lib.mjs'
import { freePoint } from './devices.mjs'

const options = args()
const result = report('13-garage-camera', options)
const seed = Number(options.seed ?? 1)
let next = seed
const random = () => { // mulberry32
  next = (next + 0x6d2b79f5) | 0
  let t = Math.imul(next ^ (next >>> 15), 1 | next)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Distance from the camera to the nearest point of the car model.
const load = async name => import(pathToFileURL(tools.resolve(name)).href)
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions')
const { MeshoptDecoder } = await load('meshoptimizer')
await MeshoptDecoder.ready
const file = options.file ?? path.join(options.clone, 'public/models/car.glb')
const cloud = []
if (fs.existsSync(file)) {
  const document = await new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await (await load('draco3dgltf')).default.createDecoderModule() }).read(file)
  const at = (m, [x, y, z]) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i])
  for (const node of document.getRoot().listNodes()) {
    const m = node.getWorldMatrix()
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const position = primitive.getAttribute('POSITION')
      const index = primitive.getIndices()?.getArray() ?? Array.from({ length: position.getCount() }, (_, i) => i)
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map(k => at(m, position.getElement(index[i + k], [])))
        cloud.push(a, b, c, a.map((value, k) => (value + b[k] + c[k]) / 3)) // middles too, for big flat panels
      }
    }
  }
}
const gap = point => Math.sqrt(cloud.reduce((best, item) => Math.min(best, (item[0] - point[0]) ** 2 + (item[1] - point[1]) ** 2 + (item[2] - point[2]) ** 2), Infinity))

await withGame(options, async ({ url, browser }) => {
  const { page, log, close } = await openPage(browser, url, { init: [PAD, 'window.__pad.plug(true)'] })
  await show(page, VIEWS[1])
  await sleep(1500)
  const spot = await freePoint(page)
  const poses = []
  let unread = 0
  const sample = async name => {
    const pose = await aroundCar(page)
    if (!pose) unread++
    else poses.push({ name, height: pose.at[1], gap: gap(pose.at), distance: pose.distance, at: pose.at.map(value => +value.toFixed(2)) })
    return pose
  }
  const drag = async (x, y) => {
    await page.mouse.move(spot.x, spot.y)
    await page.mouse.down()
    await page.mouse.move(spot.x + x, spot.y + y, { steps: 10 })
    await page.mouse.up()
  }
  const wheel = async (count, amount) => {
    await page.mouse.move(spot.x, spot.y)
    for (let i = 0; i < count; i++) { await page.mouse.wheel(0, amount); await sleep(30) }
  }
  const stick = async (index, value, time) => {
    await page.evaluate(input => window.__pad.axis(...input), [index, value])
    await sleep(time)
    await page.evaluate(which => window.__pad.axis(which, 0), index)
  }

  if (!await sample('start')) result.look('AC-0.8', 'car not found in the drawing, so heights and gaps are not measured', 'judge the screenshots')
  if (result.check('AC-0.8', 'there is open picture to drag on', Boolean(spot))) {
    // The worst corners: as close and as low, high, front, side and back as it goes.
    for (const [rise, lift] of [['low', -500], ['high', 500]]) {
      for (let i = 0; i < 4; i++) await drag(0, lift)
      for (const zoom of ['in', 'out']) {
        await wheel(40, zoom === 'in' ? -300 : 300)
        for (let side = 0; side < 8; side++) {
          await drag(130, 0)
          await sleep(300)
          await sample(`${rise} ${zoom} ${side}`)
          if (side % 2 === 0) await page.screenshot({ path: result.file(`${rise}-${zoom}-${side}.png`) })
        }
      }
    }
    // Then a seeded mix of mouse and controller, sampled while moving.
    for (let i = 0; i < 40; i++) {
      const pick = random()
      if (pick < 0.4) await drag((random() - 0.5) * 800, (random() - 0.5) * 600)
      else if (pick < 0.7) await wheel(Math.ceil(random() * 12), random() < 0.7 ? -300 : 300)
      else await stick(random() < 0.5 ? 2 : 3, random() < 0.5 ? -1 : 1, 200 + random() * 800)
      await sample(`mix ${i}`)
    }
    if (unread) result.look('AC-0.8', `${unread} of ${unread + poses.length} camera places could not be measured`, 'too little of the car was drawn; judge the pictures')
    if (poses.length) {
      const lowest = poses.toSorted((a, b) => a.height - b.height)[0]
      const nearest = poses.toSorted((a, b) => a.gap - b.gap)[0]
      const distances = poses.map(pose => pose.distance)
      result.info('AC-0.8', 'samples', `${poses.length}, seed ${seed}, distance ${Math.min(...distances).toFixed(2)} to ${Math.max(...distances).toFixed(2)} m`)
      result.check('AC-0.8', 'camera stays above the ground the car stands on', lowest.height > 0.03, lowest)
      if (cloud.length) result.check('AC-0.8', 'camera stays at least 0.15 m from the car', nearest.gap > 0.15, nearest)
      else result.check('AC-0.8', 'car model file can be read', false)
    }
    result.look('AC-0.8', 'open the low/high in/out pictures: nothing cut open, no floor from below', '16 pictures')
  }
  result.check('AC-0.16', 'no errors during the garage run', log.problems.length === 0, log.problems.join(' ; ') || 'none')
  await close()
})
result.save({ seed })
