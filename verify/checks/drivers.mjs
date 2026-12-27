// My own drivers and ways of reading a car. They see only what the RaceFrame shows and know only the contract's track.
import { LAP, SOLIDS, WALL, ahead, locate, place, turnGap } from './track.mjs'
import { seeded } from './random.mjs'

const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
export const DEGREES = 180 / Math.PI

/** Turns a point or direction from car axes to the world. */
export function turned({ x, y, z, w }, [a, b, c]) {
  const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), n = 2 * (x * b - y * a)
  return [a + w * u + y * n - z * v, b + w * v + z * u - x * n, c + w * n + x * v - y * u]
}
/** Plain numbers about the car, worked out from its place, rotation and velocity. */
export function read({ car }) {
  const nose = turned(car.rotation, [0, 0, 1]), up = turned(car.rotation, [0, 1, 0])
  const { x, z } = car.position, { x: vx, z: vz } = car.velocity, speed = Math.hypot(vx, vz), heading = Math.atan2(nose[0], nose[2])
  const course = speed > 1 ? Math.atan2(vx, vz) : heading
  const spot = locate(x, z), sin = Math.sin(spot.heading), cos = Math.cos(spot.heading)
  // Speed along the track and out toward the wall come from the velocity itself: under 1 m/s `course` is only where the nose points.
  return { x, y: car.position.y, z, up: up[1], heading, course, speed, slide: turnGap(heading, course), along: vx * sin + vz * cos, out: vz * sin - vx * cos, s: spot.s, t: spot.t, turn: spot.turn, through: spot.through, trackHeading: spot.heading }
}
/** Every number in a frame is a real number. */
export const sound = value => typeof value === 'number' ? Number.isFinite(value) : value === null || typeof value !== 'object' || Object.values(value).every(sound)

/** The race state says the car touches something. */
export const reports = frame => frame.car.scrape > 0 || frame.events.some(event => event.type === 'hit')
/** Finds knocks from the car's movement alone: near the wall, over 0.5 m/s of its speed toward the wall gone in one step. That is
 * 6 g, and the tires can't do half of it. Then looks whether the race state reported a touch, from 2 steps before to 2 after. */
export function knockWatch() {
  const knocks = []
  let step = 0, said = -99, was = 0
  return { knocks, add(car, frame) {
    step++
    if (reports(frame)) said = step
    if (car.t > 13.5 && was > 0 && was - car.out > 0.5) knocks.push({ step, s: Math.round(car.s), stopped: +(was - car.out).toFixed(1), speed: +car.speed.toFixed(0), seen: false })
    for (const knock of knocks.slice(-3)) if (step - knock.step <= 2 && said >= knock.step - 2) knock.seen = true
    was = car.out
  } }
}
/** Remembers the hit that brought the car to the wall, in degrees to the wall: where it was going, where its nose pointed, and the
 * larger of the two. Small bounces belong to the same hit. A new one starts only after the car's middle was 3.8 m clear of the
 * wall, or once it has gone 10 m along it. If no new touch comes after those 10 m, the old hit still counts, marked `kept`, but only
 * for a car whose nose was in the wall at every step since that hit: whoever left the wall and came back softly has no hit to show.
 * `reach` is how far the drawn car reaches ahead of its middle. */
export function wallHitWatch(reach = null) {
  let hit = null, stayed = false, before = null, scraped = 0
  const toWall = (way, car) => -turnGap(way, car.trackHeading) * DEGREES
  return { get hit() { return hit }, add(car, frame) {
    // The scrape signal fades for a moment after a touch, so only one that rises or holds is a touch.
    const touch = frame.events.some(event => event.type === 'hit') || (frame.car.scrape > 0 && frame.car.scrape >= scraped)
    scraped = frame.car.scrape
    if (car.t < 13.5) hit = null
    if (hit) {
      stayed &&= reach !== null && nosedIn(car, reach)?.what === 'wall'
      hit.along = Math.abs(ahead(hit.s, car.s))
      if (hit.along > 10) hit.kept = true
      if (hit.kept && (touch || !stayed)) hit = null
    }
    if (!hit && touch && car.t >= 13.5) { stayed = reach !== null && nosedIn(car, reach)?.what === 'wall'; const from = before ?? car, course = toWall(from.course, from), nose = toWall(from.heading, from); hit = { s: car.s, speed: from.speed, course, nose, angle: Math.max(course, nose) } }
    before = car
  } }
}
const CORNER = 0.15 // metres around a corner of a solid thing
const NOSE_HALF = 0.455 // half the nose wing's 0.91 m, from the contract
/** What the front of the car stands against, within 0.4 m, and how many degrees off square; null if nothing. `nose` is how far the
 * drawn car reaches ahead of its middle. Something beside the nose or against a wheel doesn't count. */
export function noseAgainst(car, nose, room = 0.4) {
  const sin = Math.sin(car.heading), cos = Math.cos(car.heading), found = []
  const add = (what, toward) => found.push({ what, off: Math.abs(turnGap(car.heading, toward)) * DEGREES })
  for (const side of [-1, -0.5, 0, 0.5, 1]) {
    const x = car.x + nose * sin + side * NOSE_HALF * cos, z = car.z + nose * cos - side * NOSE_HALF * sin, spot = locate(x, z)
    if (spot.t > WALL - room) add('wall', spot.heading - Math.PI / 2)
    for (const item of SOLIDS) {
      const s = Math.sin(item.heading), c = Math.cos(item.heading), dx = item.x - x, dz = item.z - z
      const across = dx * c - dz * s, along = dx * s + dz * c // from the nose to the thing's middle, in the thing's own axes
      const gap = [across - clamp(across, -item.half[0], item.half[0]), along - clamp(along, -item.half[1], item.half[1])]
      if (Math.hypot(...gap) > room) continue
      const world = (a, b) => Math.atan2(a * c + b * s, b * c - a * s)
      // On a corner of the thing there are two faces to be square to. A nose that points anywhere between them points at the corner.
      if (Math.hypot(...gap) < CORNER && Math.abs(Math.abs(across) - item.half[0]) < CORNER && Math.abs(Math.abs(along) - item.half[1]) < CORNER) {
        const one = turnGap(car.heading, world(across, 0)) * DEGREES, two = turnGap(car.heading, world(0, along)) * DEGREES
        found.push({ what: item.kind, corner: true, off: one * two < 0 && Math.abs(one - two) < 91 ? 0 : Math.min(Math.abs(one), Math.abs(two)) })
        continue
      }
      // A little inside the thing: toward its middle through the nearest face.
      if (!gap[0] && !gap[1]) item.half[0] - Math.abs(across) < item.half[1] - Math.abs(along) ? gap[0] = across : gap[1] = along
      add(item.kind, world(...gap))
    }
  }
  return found.sort((a, b) => a.off - b.off)[0] ?? null
}
/** The only stop that may need R: the nose against something, less than 45 degrees off square. AC-1.12 lets no shallower one stick. */
export const nosedIn = (car, nose) => { const found = noseAgainst(car, nose); return found && found.off < 45 ? found : null }
/** How long a stopped car may try to drive off: some seconds. If its nose stood against something on the infield and came free within
 * them, it has up to `extra` seconds from that moment (PLAN.md assumption 18). Never at the wall. `against` is what nosedIn() says.
 * over() is asked after every step and is true when the time is up; `freed` is when the nose came free, in seconds. */
export function tryClock(seconds, extra = 0) {
  let step = 0, pinned = false, freed = null
  const end = Math.round(seconds * 120)
  return { get freed() { return freed && freed / 120 }, get late() { return step > end }, over(against, speed) {
    step++
    if (against?.what === 'wall') { pinned = false; freed = null } // the wall gives no extra time, also not later on
    else if (step <= end) {
      if (against && speed < 1) { pinned = true; freed = null } // passing a tire closely isn't standing against it
      else if (!against && pinned && freed === null) freed = step
    }
    return step >= end && (freed === null || step >= freed + extra * 120)
  } }
}

/** Largest front wheel angle for a full steering input, measured on the car itself while it stands still. */
export function fullLock(core) {
  const drive = core.start()
  for (let i = 0; i < 120; i++) drive.step({ steer: 1 })
  return Math.abs(drive.frame.car.steer) || 0.4
}

/** Points the front wheels where the car should go, allowing for its slide. Returns -1 to 1. */
const aim = (car, target, lock, gain = 1.6) => clamp((clamp(gain * turnGap(target, car.course), -0.3, 0.3) - car.slide) / lock, -1, 1)
const bearing = (car, spot) => Math.atan2(spot.x - car.x, spot.z - car.z)

/** Follows a lane at a set speed. speed may be a number or a function of the car. */
export function lane({ t = 8.5, speed = 15, lock, look = 0.45 }) {
  let push = 0.15
  return frame => {
    const car = read(frame), wanted = typeof speed === 'function' ? speed(car) : speed
    const steer = aim(car, bearing(car, place(car.s + Math.max(6, look * car.speed), t)), lock)
    const miss = wanted - car.speed
    push = clamp(push + miss * 0.0008, 0, 0.8)
    // Ease off when the back is a long way out, like anyone would.
    const ease = clamp(1.6 - Math.abs(car.slide) * 1.6, 0.05, 1)
    return { steer, gas: clamp((push + miss * 0.12) * ease, 0, Math.min(1, 0.25 + car.speed * 0.05)), brake: miss < -2.5 ? clamp(-miss * 0.08, 0, 0.6) : 0 }
  }
}
/** Drives off after a stop: like `lane`, but a car that hardly moves for a second gets more and more gas, up to all of it within two
 * more. `lane` alone gives a quarter at a standstill, which can just hold a car still on the bank. */
export function leave(options) {
  const follow = lane(options)
  let still = 0
  return frame => {
    const controls = follow(frame), slow = Math.hypot(frame.car.velocity.x, frame.car.velocity.z) < 2
    still = slow ? still + 1 / 120 : Math.max(0, still - 1 / 40)
    return still > 1 ? { ...controls, gas: Math.max(controls.gas, Math.min(1, 0.25 + 0.375 * (still - 1))), brake: 0 } : controls
  }
}
/** Drives straight at a spot, however the car is turned. */
export const toward = ({ x, z, speed, lock }) => frame => {
  const car = read(frame), miss = speed - car.speed
  return { steer: aim(car, Math.atan2(x - car.x, z - car.z), lock, 2), gas: clamp(0.12 + miss * 0.15, 0, 0.7), brake: miss < -2 ? 0.4 : 0 }
}
/** Holds a slide through the turns and gathers the car up on the straights. Steering keeps the lane, gas keeps the angle. */
export function slider({ t = 8.5, angle = 20 / DEGREES, lock, corner = 18, straight = 22, hold = 1.5, calm = 0.25 }) {
  let push = 0.4, before = 0
  const follow = lane({ t, lock, speed: () => straight })
  return frame => {
    const car = read(frame), rate = (car.slide - before) * 120
    before = car.slide
    const soon = place(car.s + Math.max(4, car.speed * 0.5), t), bends = Math.abs(turnGap(soon.heading, Math.PI / 2)) > 0.05 && Math.abs(turnGap(soon.heading, -Math.PI / 2)) > 0.05
    if (!bends) { push = 0.4; return follow(frame) }
    const miss = angle - car.slide
    push = clamp(push + miss * 0.006, 0.05, 0.95)
    // Too straight: turn in a little harder to start the back moving.
    const steer = clamp(aim(car, bearing(car, place(car.s + Math.max(6, 0.4 * car.speed), t)), lock) + clamp(miss * 0.6, 0, 0.2) / lock, -1, 1)
    return { steer, gas: clamp(push + miss * hold - rate * calm, 0, clamp(1 - (car.speed - corner) * 0.25, 0, 1)), brake: car.speed > corner + 5 ? 0.3 : 0 }
  }
}

/** Holds one slide through a turn on the keys alone. It knows the front wheel angle it wants and holds left or right until the
 * wheels are there, whatever the keys' own speed is. The gas key keeps the slide. No key changes faster than a finger can. */
export function keySlider({ t, angle, corner, straight = 24, push, early, lock }) {
  let side = 0, held = 0, on = false, since = 0, before = 0
  return frame => {
    const car = read(frame), rate = (car.slide - before) * 120
    before = car.slide
    const bends = Math.abs(Math.sin(place(car.s + Math.max(4, car.speed * early), t).heading - Math.PI / 2)) > 0.05
    const short = angle - car.slide - 0.15 * rate, spot = place(car.s + Math.max(6, (bends ? 0.45 : 0.8) * car.speed), t)
    const want = clamp(1.6 * turnGap(bearing(car, spot), car.course), -0.3, 0.3) - car.slide + (bends ? clamp(short * push, 0, 0.5) : 0)
    const miss = clamp(want, -lock, lock) - frame.car.steer
    if (++held >= 8) { const next = Math.abs(miss) < 0.05 ? 0 : Math.sign(miss); if (next !== side) { side = next; held = 0 } }
    if (++since >= 10) { const next = car.speed < (bends ? corner : straight) && (!bends || short > (on ? -0.08 : 0)); if (next !== on) { on = next; since = 0 } }
    return { left: side > 0, right: side < 0, up: on }
  }
}

/** Someone's first drive: keys only, seeing the car as it was 0.25 s ago, with clumsy aim that differs by seed. Small
 * corrections are short taps, big ones a held key, the way people use keys. */
export function beginner(seed) {
  const random = seeded(seed * 7919), past = []
  const t = 7 + random() * 3, straight = 11 + random() * 3, corner = 9 + random() * 2, strength = 0.7 + random() * 0.4
  let side = 0, press = 0, wait = 0, up = false, down = false, lost = 0
  return frame => {
    past.push(read(frame))
    const car = past.length > 30 ? past.shift() : past[0] // 30 steps are 0.25 s
    if (wait-- <= 0) {
      wait = 24 + Math.floor(random() * 18) // looks again every 0.2 to 0.35 s
      const spot = place(car.s + Math.max(12, car.speed * 1.2), t + random() * 2 - 1)
      // A beginner looks at where the car goes and at where it points.
      const miss = turnGap(bearing(car, spot), car.course) - 0.7 * car.slide
      side = Math.abs(miss) < 0.04 ? 0 : Math.sign(miss)
      press = wait * clamp(Math.abs(miss) / strength, 0.1, 1)
      const soon = place(car.s + 18, t), bends = Math.abs(turnGap(soon.heading, place(car.s, t).heading)) > 0.1
      const limit = bends ? corner : straight
      up = car.speed < limit && Math.abs(car.slide) < 0.3
      down = car.speed > limit + 5
    }
    // Facing the wrong way or going nowhere for two seconds: press R, as the screen tells them to.
    lost = car.speed < 2 || Math.abs(turnGap(car.heading, car.trackHeading)) > 1.8 || car.t < -3 ? lost + 1 : 0
    const reset = lost > 240
    if (reset) { lost = 0; past.length = 0 }
    const held = press-- > 0
    return { left: held && side > 0, right: held && side < 0, up, down, reset }
  }
}
/** Random held controls, changed every 0.2 to 1.5 s. Keys in half the runs, analog in the rest. */
export function wild(seed) {
  const random = seeded(seed), analog = seed % 2 === 0
  let now = {}, left = 0
  return () => {
    if (left-- <= 0) {
      left = Math.round((0.2 + 1.3 * random()) * 120)
      const side = random(), pedal = random()
      now = analog ? { steer: random() * 2 - 1, gas: pedal < 0.75 ? random() : 0, brake: pedal > 0.88 ? random() : 0 }
        : { left: side < 0.42, right: side > 0.72, up: pedal < 0.75, down: pedal > 0.88 }
    }
    return now
  }
}

/** My own lap count: a lap is once round in the racing direction, with the car over the clay the whole way. */
export function lapCounter() {
  let last = null, gone = 0, laps = 0, open = false, off = false, time = 0, best = null, latest = null
  return {
    add(car, seconds) {
      time += seconds
      if (last !== null) {
        const move = ahead(last, car.s)
        gone += move
        if (car.t < -4) off = true
        const crossed = car.z > 0 && Math.abs(car.x) < 20 && move > 0 && last > LAP / 2 && car.s < LAP / 2
        if (crossed) {
          if (open && !off && gone > LAP - 30) { laps++; latest = time; best = best === null ? time : Math.min(best, time) }
          open = true; off = false; gone = 0; time = 0
        }
      }
      last = car.s
    },
    get result() { return { laps, last: latest, best, open } },
  }
}

/** Counts how often the car swings back across the track: it turns around sideways after at least `least` metres one way. */
export function swapCounter(least = 4) {
  let side = 0, far = null, swaps = 0
  return { add(car) {
    far ??= car.t
    if (side === 0) { if (Math.abs(car.t - far) >= least) { side = Math.sign(car.t - far); far = car.t } }
    else if ((car.t - far) * side > 0) far = car.t
    else if (Math.abs(car.t - far) >= least) { side = -side; far = car.t; swaps++ }
    return swaps
  } }
}

/** Drives for some seconds. watch(car, frame, step) is called after each step; return true to stop. Returns the last reading. */
export function run(drive, driver, seconds, watch) {
  let car = read(drive.frame)
  for (let i = 0; i < seconds * 120; i++) {
    const controls = driver(drive.frame)
    if (controls.reset) drive.reset()
    drive.step(controls)
    car = read(drive.frame)
    if (watch?.(car, drive.frame, i)) break
  }
  return car
}
/** Spun round: going more backwards than sideways, or turned a full circle while well sideways. */
export function spinWatch() {
  let last = null, turned = 0, spun = false
  return car => {
    if (last !== null && Math.abs(car.slide) > 0.7) turned += turnGap(car.heading, last)
    last = car.heading
    if ((Math.abs(car.slide) > Math.PI / 2 && car.speed > 1) || Math.abs(turned) > 2 * Math.PI) spun = true
    return spun
  }
}
