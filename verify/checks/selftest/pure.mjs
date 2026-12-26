// Tests the parts of the checks that need no browser. node selftest/pure.mjs   (after selftest/make.mjs)
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { HOME, HUBS, PIVOTS, angleGap, brightness, difference, findCar, isBuildOf, serve, tools } from '../lib.mjs'
import { longestSlow, summary } from '../frames.mjs'

const frames = parts => {
  const times = [0]
  for (const [fps, seconds] of parts) for (let i = 0; i < Math.round(fps * seconds); i++) times.push(times.at(-1) + 1000 / fps)
  return times
}
assert.equal(longestSlow(frames([[60, 20]])), 0)
assert.equal(longestSlow(frames([[30, 20]])), 0, 'a steady 30 is not under 30')
assert.ok(longestSlow(frames([[29, 20]])) >= 19)
assert.ok(longestSlow(frames([[60, 5], [25, 3.2], [60, 10]])) >= 3)
assert.ok(longestSlow(frames([[60, 5], [25, 2], [60, 10]])) < 3)
assert.ok(longestSlow(frames([[60, 5], [1, 1], [60, 10]])) < 3, 'one long hitch is not three slow seconds')
const mixed = summary(frames([[60, 9.9], [10, 0.6]]))
assert.equal(mixed.frames, 600)
assert.equal(mixed.slowest1, 10)
assert.equal(mixed.longestMs, 100)
assert.equal(mixed.average, 57.1)

const { Group, Vector3 } = await import(pathToFileURL(path.join(HOME, 'node_modules/three/build/three.module.js')).href)
const car = new Group()
car.position.set(12, 0.3, -7)
car.rotation.set(0.05, 2.2, 0.08)
const add = (at, turn = 0) => {
  const item = new Group()
  item.position.set(...at)
  item.rotation.y = turn
  car.add(item)
  return item
}
const hubs = Object.values(HUBS).map(at => add(at, 0.3))
const body = Object.values(PIVOTS).map(at => add(at))
car.updateMatrixWorld(true)
const noise = Array.from({ length: 40 }, (_, i) => { const item = new Group(); item.position.set(Math.sin(i) * 20, i % 5, Math.cos(i * 3) * 20); item.updateMatrixWorld(); return item })
const found = findCar([...noise, ...hubs, ...body].map(item => item.matrixWorld.toArray()))
assert.ok(found, 'car found from its parts')
const eye = [0.1, 1.2, -0.4]
found.toLocal(car.localToWorld(new Vector3(...eye)).toArray()).forEach((value, i) => assert.ok(Math.abs(value - eye[i]) < 1e-3))
const few = findCar([...noise, ...body.slice(-5)].map(item => item.matrixWorld.toArray()))
few.toLocal(car.localToWorld(new Vector3(...eye)).toArray()).forEach((value, i) => assert.ok(Math.abs(value - eye[i]) < 1e-3, 'five parts are enough'))
assert.equal(findCar(noise.map(item => item.matrixWorld.toArray())), null)
assert.ok(Math.abs(angleGap(3.1, -3.1) - 0.0832) < 1e-3)

const sha = 'a7780382d837620a5e91910dc048f4bb2a20083e'
assert.ok(isBuildOf('a778038', sha) && isBuildOf('s0-a778038', sha) && !isBuildOf('dev', sha) && !isBuildOf('b778038', sha) && !isBuildOf(undefined, sha))

const { PNG } = tools('pngjs')
const black = new PNG({ width: 10, height: 10 }), half = new PNG({ width: 10, height: 10 })
half.data.fill(255, 0, 200)
assert.equal(difference(black, half), 0.5)
assert.equal(brightness(black).spread, 0)
assert.ok(brightness(half).spread > 100)

const server = await serve(path.join(HOME, 'selftest/good/dist'))
try {
  const get = async url => (await fetch(new URL(url, server.url))).status
  assert.equal(await get('./'), 200)
  assert.equal(await get('./models/car.glb'), 200)
  assert.equal(await get('./models/Car.glb'), 404, 'letter case counts, like GitHub Pages')
  assert.equal(await get('/models/car.glb'), 404, 'nothing is served outside the subfolder')
  assert.equal(server.missing.length, 2)
} finally {
  await server.close()
}
console.log('pure self-test: all passed')
