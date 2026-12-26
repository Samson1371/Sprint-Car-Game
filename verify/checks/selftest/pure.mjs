// Tests the parts of the checks that need no browser. node selftest/pure.mjs   (after selftest/make.mjs)
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { HOME, HUBS, PIVOTS, angleGap, brightness, difference, findCar, isBuildOf, serve, tools } from '../lib.mjs'
import { longestSlow, summary } from '../frames.mjs'
import { added, cause, saysBackToLow, waiting } from '../messages.mjs'
import { covered, crosses, measurePart, readModel, shells, touches } from '../model.mjs'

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

// Contact between pieces: a flat sheet, a bar through it, a bar just over it, a bar well clear of it.
const sheet = [[[-1, 0, -1], [1, 0, -1], [1, 0, 1]], [[-1, 0, -1], [1, 0, 1], [-1, 0, 1]]]
const bar = (low, high, x = 0.1) => [[[x, low, 0], [x + 0.01, low, 0], [x, high, 0.01]], [[x, high, 0.01], [x + 0.01, low, 0], [x + 0.01, high, 0.01]]]
const [flat, through, over, clear] = [sheet, bar(-0.5, 0.5), bar(0.003, 0.5), bar(0.05, 0.5)].map(faces => shells(faces)[0])
assert.deepEqual([through, over, clear].map(piece => crosses(flat, piece)), [true, false, false])
assert.deepEqual([through, over, clear].map(piece => touches(flat, piece, 0.005)), [true, true, false])
assert.equal(shells([...sheet, ...bar(0.05, 0.5), ...bar(0.05, 0.5, 0.3)]).length, 3)

// The helmet view: the right wing is clear of the way ahead, a wing hung in front of the eyes is not.
const wing = measurePart(await readModel(path.join(HOME, 'selftest/good/public/models/car.glb')), 'wing_top').faces
const way = (x, y) => [-x * 1.2, y * 0.675, 1] // looking level and straight ahead; the car's left is +X
const look = covered(wing, [0, 1.23, -0.48], way)
assert.ok(look.share > 0.02 && look.share < 0.5 && (look.lowestAhead ?? 90) >= 5, JSON.stringify(look))
const blocked = covered(wing.map(face => face.map(([x, y, z]) => [x, y - 0.35, z])), [0, 1.23, -0.48], way)
assert.ok(blocked.lowestAhead < 5, JSON.stringify(blocked))
console.log('helmet view of the stand-in wing', look)

// What the player is told.
assert.equal(cause(['Loading the track']), null)
assert.equal(cause(['Dirt Night', 'The game could not start', 'A file did not download. Check your connection.']), 'file')
assert.equal(cause(['This game needs WebGL, and it is turned off in this browser.']), 'graphics')
assert.equal(cause(['Something went wrong.']), 'unclear')
assert.deepEqual(waiting(['Loading the track', 'Loading failed', 'Garage']), ['Loading the track'])
const plain = ['Settings', 'Low', 'High', 'Volume']
assert.ok(saysBackToLow(added(plain, [...plain, 'High could not be loaded, so the game is back on Low.'])))
assert.ok(!saysBackToLow(added(plain, plain)) && !saysBackToLow(added(plain, [...plain, 'Loading High'])))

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
