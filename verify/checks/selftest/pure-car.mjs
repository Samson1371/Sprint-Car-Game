// Tests the knock rule and the nose-in rule on made-up cars. node selftest/pure-car.mjs   No browser, no game code.
import assert from 'node:assert/strict'
import { DEGREES, knockWatch, noseAgainst, nosedIn, read, tryClock, wallHitWatch } from '../drivers.mjs'
import { SOLIDS, WALL, place } from '../track.mjs'

const NOSE = 1.7, OUT = -Math.PI / 2
/** A frame of a car at a place, its nose and its travel given as angles from the racing direction, plus toward the inside. */
const frameAt = (s, t, nose, travel, speed, scrape = 0) => {
  const spot = place(s, t), yaw = spot.heading + nose, way = spot.heading + travel
  return { car: { position: { x: spot.x, y: 0, z: spot.z }, rotation: { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, velocity: { x: speed * Math.sin(way), y: 0, z: speed * Math.cos(way) }, scrape }, events: [] }
}
const knocks = frames => { const watch = knockWatch(); for (const frame of frames) watch.add(read(frame), frame); return watch.knocks }

// ---------- Knocks ----------
for (const s of [10, 80, 190, 300]) for (const nose of [OUT, OUT / 2, 0.6, 2.5]) {
  // Rolling backward, slower and slower, then faster again, through 1 m/s both ways. Nothing is touched.
  const speeds = Array.from({ length: 81 }, (_, i) => 0.8 + Math.abs(i - 40) * 0.01)
  assert.deepEqual(knocks(speeds.map(speed => frameAt(s, 15, nose, nose + Math.PI, speed))), [], `rolling backward at s ${s}`)
}
const stop = (speed, scrape) => [speed, speed, 0, 0, 0].map((now, i) => frameAt(80, 15.4, OUT, OUT, now, i > 1 ? scrape : 0))
for (const speed of [0.7, 1, 1.5, 8]) {
  assert.deepEqual(knocks(stop(speed, 0)).map(knock => knock.seen), [false], `a silent stop from ${speed} m/s is found`)
  assert.deepEqual(knocks(stop(speed, 0.2)).map(knock => knock.seen), [true], `a reported stop from ${speed} m/s is fine`)
}
// Backing into the wall is a knock too.
assert.deepEqual(knocks([0.9, 0.9, 0, 0, 0].map(speed => frameAt(80, 15.4, -OUT, OUT, speed))).map(knock => knock.seen), [false])

// ---------- Nose in ----------
const car = (x, z, heading) => ({ x, z, heading })
for (const s of [10, 80, 190, 300]) {
  const at = (gap, off) => { const spot = place(s, WALL - gap - NOSE * Math.cos(off / DEGREES)); return car(spot.x, spot.z, spot.heading + OUT + off / DEGREES) }
  assert.equal(nosedIn(at(0.05, 0), NOSE)?.what, 'wall')
  assert.ok(Math.abs(nosedIn(at(0.05, 0), NOSE).off) < 2)
  assert.equal(nosedIn(at(0.05, 40), NOSE)?.what, 'wall')
  assert.equal(nosedIn(at(0.05, 50), NOSE), null, 'too shallow to be excused')
  assert.equal(nosedIn(at(1.2, 0), NOSE), null, 'pointing at the wall but not at it')
}
for (const item of [SOLIDS.find(thing => thing.kind === 'tire'), SOLIDS.find(thing => thing.kind === 'truck'), SOLIDS.find(thing => thing.kind === 'barrel')]) {
  // Against the long face, coming along `item.heading + 90 degrees`.
  const facing = item.heading + Math.PI / 2
  const at = (gap, off, shift = 0) => {
    const heading = facing + off / DEGREES, back = item.half[0] + gap
    const x = item.x - back * Math.sin(facing) + shift * Math.sin(item.heading) - NOSE * Math.sin(heading), z = item.z - back * Math.cos(facing) + shift * Math.cos(item.heading) - NOSE * Math.cos(heading)
    return car(x, z, heading)
  }
  assert.equal(nosedIn(at(0.1, 0), NOSE)?.what, item.kind)
  assert.equal(nosedIn(at(0.9, 0), NOSE), null, `${item.kind}: near is not against`)
  assert.equal(nosedIn(at(0.1, 180), NOSE), null, `${item.kind}: pointing away`)
  // A car held by its side: the thing stands beside the seat.
  assert.equal(noseAgainst(car(item.x - (item.half[0] + 0.9) * Math.sin(facing), item.z - (item.half[0] + 0.9) * Math.cos(facing), item.heading), NOSE)?.off < 45, false, `${item.kind}: beside the car`)
  if (item.kind === 'barrel') continue
  assert.equal(nosedIn(at(0.05, 60), NOSE), null, `${item.kind}: 60 degrees off square`)
  assert.equal(nosedIn(at(0.1, 0, item.half[1] + 0.3), NOSE)?.what, item.kind, `${item.kind}: half the nose on it`)
}
// The stop the bots found at 08f40bd, wild:109: the corner of a marker tire against the front edge. It points at the corner.
assert.deepEqual(nosedIn(car(63.4, 9.21, 112.5 / DEGREES), 1.62), { what: 'tire', corner: true, off: 0 })
// The same corner, with the car going along the tire's long face or away from it: not nose in.
{
  const item = SOLIDS.find(thing => thing.kind === 'truck'), s = Math.sin(item.heading), c = Math.cos(item.heading)
  const corner = { x: item.x + item.half[0] * c + item.half[1] * s, z: item.z - item.half[0] * s + item.half[1] * c }
  const at = heading => car(corner.x - NOSE * Math.sin(heading), corner.z - NOSE * Math.cos(heading), heading)
  assert.equal(nosedIn(at(item.heading + Math.PI * 1.25), NOSE)?.off, 0, 'straight at the corner')
  assert.equal(nosedIn(at(item.heading), NOSE), null, 'going past the end of it')
  assert.equal(nosedIn(at(item.heading + Math.PI / 4), NOSE), null, 'pointing away')
}

// ---------- Which hit brought it there ----------
const hitAfter = frames => { const watch = wallHitWatch(); for (const frame of frames) watch.add(read(frame), frame); return watch.hit && Math.round(watch.hit.angle) }
const steep = angle => -angle / DEGREES, touch = (s, angle, speed = 5) => [frameAt(s, 14.5, steep(angle), steep(angle), speed), frameAt(s, 15.2, steep(angle), steep(angle), speed, 0.3)]
assert.equal(hitAfter(touch(10, 20)), 20)
assert.equal(hitAfter(touch(10, 70)), 70)
// Hits at 20 degrees, bounces off a little, and noses in square: still the hit at 20.
assert.equal(hitAfter([...touch(10, 20), frameAt(12, 14.2, steep(60), steep(60), 1), ...touch(13, 88, 1)]), 20)
// Clear of the wall in between, or 10 m further along it: a new hit.
assert.equal(hitAfter([...touch(10, 20), frameAt(20, 9, 0, 0, 5), ...touch(30, 70)]), 70)
assert.equal(hitAfter([...touch(10, 70), ...touch(22, 10)]), 10)
// A scrape that only fades is not a hit.
assert.equal(hitAfter([frameAt(10, 12, 0, 0, 5, 0.5), frameAt(10, 14, 0, 0, 5, 0.3)]), null)
// The hit 10 m back, with the nose in the wall. `in(s, angle)` stands with its nose 5 cm from the wall, silent.
{
  const inWall = (s, angle) => frameAt(s, WALL - 0.05 - NOSE * Math.sin(angle / DEGREES), steep(angle), steep(angle), 1), along = (from, to, angle) => Array.from({ length: Math.round((to - from) * 4) + 1 }, (_, i) => inWall(from + i / 4, angle))
  const hitIn = (s, angle, speed = 5) => [inWall(s, angle), { ...frameAt(s, WALL - 0.05 - NOSE * Math.sin(angle / DEGREES), steep(angle), steep(angle), speed, 0.3) }]
  const last = frames => { const watch = wallHitWatch(NOSE); for (const frame of frames) watch.add(read(frame), frame); return watch.hit && { angle: Math.round(watch.hit.angle), kept: watch.hit.kept ?? false } }
  assert.deepEqual(last([...hitIn(10, 88), ...along(10, 23, 85)]), { angle: 88, kept: true }, 'steep, 13 m along, nose still in, no new touch: excused')
  assert.deepEqual(last([...hitIn(10, 88), ...along(10, 18, 85)]), { angle: 88, kept: false }, 'under 10 m it is an ordinary hit')
  assert.deepEqual(last([...hitIn(10, 30), ...along(10, 23, 70)]), null, 'a nose turned in only later was not in the wall since the hit')
  // Comes back softly: with a touch the new angle counts, without one there is no hit to show. Neither excuses.
  const away = [frameAt(14, 14.2, 0, 0, 5), frameAt(19, 14.2, 0, 0, 5)], far = [frameAt(14, 9, 0, 0, 5), frameAt(19, 9, 0, 0, 5)]
  for (const gone of [away, far]) {
    assert.deepEqual(last([...hitIn(10, 88), ...gone, ...hitIn(22, 30, 1), ...along(22, 24, 80)]), { angle: 30, kept: false }, 'back at 30 degrees')
    assert.deepEqual(last([...hitIn(10, 88), ...gone, ...along(22, 24, 80)]), null, 'back without a touch')
  }
  // Leaves within the 10 m, is back softly before they are over, then goes on along the wall.
  assert.deepEqual(last([...hitIn(10, 88), frameAt(12, 14.2, 0, 0, 5), ...along(14, 23, 80)]), null, 'back early and silent')
  assert.deepEqual(last([...hitIn(10, 88), ...along(10, 21, 85), ...hitIn(21.5, 40, 1)]), { angle: 40, kept: false }, 'a new touch always replaces the kept hit')
}

// ---------- How long it may try to drive off ----------
/** When the time is up, for a car whose nose stands against things from and to the given seconds: [what, from, to, speed]. */
const timeUp = (extra, ...stands) => { const clock = tryClock(12, extra); for (let i = 1; i < 60 * 120; i++) { const now = stands.find(([, from, to]) => i / 120 > from && i / 120 <= to); if (clock.over(now ? { what: now[0] } : null, now ? now[3] ?? 0 : 6)) return Math.round(i / 12) / 10 } }
assert.equal(timeUp(6), 12, 'never against anything')
assert.equal(timeUp(6, ['tire', 0, 9]), 15, 'free from a tire after 9 s: 6 s from there')
assert.equal(timeUp(0, ['tire', 0, 9]), 12, 'the same without the extra time')
assert.equal(timeUp(6, ['tire', 0, 3]), 12, 'free early: no more than the 12 s')
assert.equal(timeUp(6, ['tire', 0, 99]), 12, 'never free')
assert.equal(timeUp(6, ['tire', 0, 12.5]), 12, 'free too late')
assert.equal(timeUp(6, ['tire', 0, 4], ['truck', 5, 10]), 16, 'the last time it came free counts')
assert.equal(timeUp(6, ['tire', 0, 9], ['tire', 13, 99]), 15, 'against it again later: nothing more')
assert.equal(timeUp(6, ['wall', 0, 9]), 12, 'nothing extra at the wall')
assert.equal(timeUp(6, ['tire', 0, 9], ['wall', 10, 11]), 12, 'nor for one that then goes to the wall')
assert.ok(timeUp(6, ['tire', 0, 9], ['wall', 13, 99]) <= 13.1, 'also when it gets there in the extra time')
assert.equal(timeUp(6, ['tire', 10, 11, 5]), 12, 'passing one closely is not standing against it')
console.log('knocks, nose in, hits and the time to drive off: as expected')
