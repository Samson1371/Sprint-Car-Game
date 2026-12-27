// AC-1.5, 1.8, 1.12, 1.16, 1.19 and 1.20 on src/core in plain Node: the beginner, the test driver, lap counting and the
// crash bots. node 32-bots.mjs --clone=<dir> [--only=beginner|test|laps|bots] [--workers=4]
// Bots: --share=0.1 for a small batch first, --run=wild:17 to replay one run (wild:17-30 for a few), --extra=0 to take away the extra time of a
// nose that came free from something on the infield. The full batch is a heavy job: ask the Lead.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import path from 'node:path'
import { args, report } from './lib.mjs'
import { loadCore } from './core.mjs'
import { DEGREES, beginner, fullLock, lane, lapCounter, leave, nosedIn, read, reports as touches, run, sound, spinWatch, swapCounter, toward, tryClock, wallHitWatch, wild } from './drivers.mjs'
import { seeded } from './random.mjs'
import { LAP, WALL, carShape, place, readTrack, turnGap } from './track.mjs'

const options = isMainThread ? args() : workerData.options
const core = await loadCore(options), lock = fullLock(core)
const middle = list => list.toSorted((a, b) => a - b)[list.length >> 1]
const round = (value, digits = 1) => value === null || value === undefined ? null : +value.toFixed(digits)

// ---------- One bot run ----------
const FASTEST = 75 // m/s, 168 mph. No car with this power gets there; anything over it is a broken number.
const models = options.models ?? path.join(options.clone, 'public/models'), driving = !isMainThread || options.run
const track = driving ? await readTrack(path.join(models, 'track.glb')) : null
const nose = driving ? Math.max(...(await carShape(path.join(models, 'car.glb'))).map(point => point[2])) : null // how far the drawn car reaches ahead

const STOP = Symbol('replayed as far as asked')
/** Watches every step for a car that is broken, whoever drives. */
function guard(stopAt = Infinity) {
  const seen = { fault: null, high: 0, low: 0, tip: 1, fastest: 0, hits: 0, hardest: 0, stands: [], freed: [] }
  let step = 0, up = 0, hitStep = 0, was = null
  const wall = wallHitWatch(nose)
  const fail = why => { seen.fault ??= { why, at: round(step / 120, 2) } }
  return Object.assign(seen, { lastHit: () => wall.hit && { ...wall.hit, step: hitStep }, watch(car, frame) {
    step++
    if (!sound(frame)) return fail('a number is not a real number'), true
    wall.add(car, frame)
    if (wall.hit !== was) { was = wall.hit; hitStep = step }
    if (step === stopAt) throw STOP
    const height = car.y - (track.height(car.x, car.z) ?? 0)
    seen.high = Math.max(seen.high, height); seen.low = Math.min(seen.low, height); seen.tip = Math.min(seen.tip, car.up); seen.fastest = Math.max(seen.fastest, car.speed)
    up = height > 0.6 ? up + 1 : 0
    for (const event of frame.events) if (event.type === 'hit') { seen.hits++; seen.hardest = Math.max(seen.hardest, event.speed) }
    if (height < -0.25) fail(`under the ground: ${round(height, 2)} m`)
    if (height > 2 || up > 120) fail(`flying: ${round(height, 2)} m up`)
    if (car.t > WALL + 0.3) fail('outside the wall')
    if (car.up < 0.5) fail('not right side up')
    if (car.speed > FASTEST) fail(`${round(car.speed)} m/s`)
    return seen.fault !== null
  } })
}
const EXTRA = Number(options.extra ?? 6) // seconds, the Lead's ruling on task #1
/** Tries to drive off for up to 12 s: 10 m from here and rolling. If it can't, `stand` is what its nose was against in the last second. */
function drivesOff(drive, seen, seconds = 12, extra = 0) {
  const from = read(drive.frame), clock = tryClock(seconds, extra)
  let away = false, stand = null, last = -999, took = 0
  run(drive, leave({ t: 8.5, speed: 11, lock }), seconds + extra, (car, frame, i) => {
    const now = nosedIn(car, nose)
    took = (i + 1) / 120
    if (now) { stand = now; last = i } else if (i - last > 120) stand = null
    const up = clock.over(now, car.speed)
    return seen.watch(car, frame) || (away = Math.hypot(car.x - from.x, car.z - from.z) > 10 && car.speed > 3) || up
  })
  if (clock.late) seen.freed.push({ freed: round(clock.freed), took: round(took), away })
  return { away, stand, took: round(took) }
}
function rescue(drive, seen) {
  const at = read(drive.frame), place = `s ${round(at.s, 0)}, t ${round(at.t)}, heading ${round(turnGap(at.heading, at.trackHeading) * DEGREES, 0)} off, ${round(at.speed)} m/s`
  const first = drivesOff(drive, seen, 12, EXTRA)
  if (first.away || seen.fault) return
  // At the wall, R is excused only after a hit of 45 degrees or more (Lead's ruling).
  const hit = first.stand?.what === 'wall' ? seen.lastHit() : null, shallow = first.stand?.what === 'wall' && !(hit?.angle >= 45)
  if (shallow) seen.fault = { why: `stuck nose in after ${hit ? `a hit at ${round(hit.angle, 0)} degrees` : 'no hit the race state showed'}: ${place}` }
  else if (first.stand) seen.stands.push({ what: first.stand.what, off: round(first.stand.off, 0), corner: first.stand.corner ?? false, hit: hit && { step: hit.step, speed: round(hit.speed), course: round(hit.course, 0), nose: round(hit.nose, 0), ...(hit.kept ? { kept: true, along: round(hit.along) } : {}) } })
  else { const end = read(drive.frame); seen.fault = { why: `stuck without R: ${place}; after ${first.took} s of trying at x ${round(end.x)}, z ${round(end.z)}, t ${round(end.t)}, heading ${round(turnGap(end.heading, end.trackHeading) * DEGREES, 0)} off` } }
  drive.reset()
  if (!drivesOff(drive, seen, 8).away && !seen.fault) seen.fault = { why: `does not drive away after R: ${place}` }
}
function botRun(kind, seed) {
  const drive = core.start({ seed }), seen = guard()
  play(kind, seed, drive, seen)
  // Who turned the nose in? Where a car that was going less than 45 degrees to the wall ended nose in, the same drive again up to
  // that hit, and from there a driver who only wants to leave.
  for (const stand of seen.stands.filter(item => item.hit && item.hit.course < 45)) {
    const again = core.start({ seed }), from = guard()
    try { play(kind, seed, again, guard(stand.hit.step)) } catch (stop) { if (stop !== STOP) throw stop }
    stand.leaves = drivesOff(again, from).away
  }
  // The simulation puts a car with bad numbers back by itself, so the frames alone would hide it.
  const recoveries = drive.simulation.recoveries ?? 0
  if (recoveries) seen.fault ??= { why: `the car went bad and was put back by the game ${recoveries} times` }
  const { watch: _, lastHit: __, ...rest } = seen
  return { kind, seed, ...rest }
}
function play(kind, seed, drive, seen) {
  if (kind === 'wild') {
    run(drive, wild(seed), 60, seen.watch)
    if (!seen.fault) rescue(drive, seen)
  } else {
    // Into the wall over and over for a minute, at a speed and angle drawn from the seed, and off it again each time.
    const random = seeded(seed * 104729)
    let left = 60, tries = 0
    while (left > 0 && !seen.fault) {
      const angle = (4 + 84 * random()) / DEGREES, speed = 7 + 27 * random(), run1 = 1.5 + 3 * random(), t = 3 + 9 * random()
      const step = seconds => { left -= seconds; return seconds }
      run(drive, lane({ t, speed: car => car.turn ? Math.min(17, speed) : speed, lock }), step(run1), seen.watch)
      let hit = false
      if (!seen.fault) run(drive, frame => { const car = read(frame); return { steer: Math.min(1, Math.max(-1, (2 * turnGap(car.trackHeading - angle, car.course) - car.slide) / lock)), gas: 1 } }, step(5), (car, frame) => seen.watch(car, frame) || (hit = touches(frame)))
      // Some keep the gas down against the wall for a while, as a stubborn player would.
      if (!seen.fault && hit && random() < 0.5) run(drive, () => ({ gas: 1, steer: random() < 0.5 ? 0 : -1 }), step(1.5), seen.watch)
      if (!seen.fault) rescue(drive, seen)
      left -= 3
      tries++
    }
    seen.tries = tries
  }
}

if (!isMainThread) {
  for (const [kind, seed] of workerData.jobs) parentPort.postMessage(botRun(kind, seed))
} else if (options.run) {
  const [kind, seeds] = options.run.split(':'), [first, last] = seeds.split('-').map(Number)
  if (last === undefined) console.log(JSON.stringify(botRun(kind, first), null, 2))
  else for (let seed = first; seed <= last; seed++) { const { fault, stands, freed } = botRun(kind, seed); console.log(`${kind}:${seed} ${fault?.why ?? 'fine'} | needed R: ${stands.map(stand => stand.what).join(', ') || 'no'} | extra time: ${JSON.stringify(freed)}`) }
} else await main()

async function main() {
  const result = report(options.only ? `32-bots-${options.only}` : '32-bots', options)
  const wanted = name => !options.only || options.only === name
  result.info('AC-1.8', 'steering help used, as on a first visit', core.defaults.steeringHelp ?? 'the simulation\'s own')

  if (wanted('beginner')) {
    const all = Array.from({ length: 40 }, (_, n) => { // only the first ten are judged
      const drive = core.start({ seed: n + 1 }), laps = lapCounter(), swaps = swapCounter(), row = { seed: n + 1, seconds: null, mine: null, resets: 0, spins: 0, swaps: 0, drove: 0 }
      const driver = beginner(n + 1)
      let spinning = 0
      run(drive, frame => { const controls = driver(frame); if (controls.reset) row.resets++; return controls }, 60, (car, frame, i) => {
        laps.add(car, 1 / 120)
        row.swaps = swaps.add(car); row.drove = round((i + 1) / 120)
        const now = Math.abs(car.slide) > 1.6 && car.speed > 2
        if (now && !spinning) row.spins++
        spinning = now ? 120 : Math.max(0, spinning - 1)
        if (row.mine === null && laps.result.laps) row.mine = round((i + 1) / 120)
        if (row.seconds === null && frame.lap.last !== null) row.seconds = round((i + 1) / 120)
        return row.mine !== null && row.seconds !== null
      })
      return row
    })
    const rows = all.slice(0, 10), finished = row => row.seconds !== null && row.mine !== null
    result.check('AC-1.8', 'the beginner finishes a full lap within 60 s of Drive on 10 seeds of 10', rows.every(finished), rows)
    const sum = of => all.reduce((total, row) => total + of(row), 0)
    result.info('AC-1.8', 'over 40 seeds, reported only: laps finished, side-to-side swaps a minute, spins, R', { finished: all.filter(finished).length, failed: all.filter(row => !finished(row)).map(row => row.seed), 'swaps a minute': round(sum(row => row.swaps) / sum(row => row.drove) * 60), spins: sum(row => row.spins), R: sum(row => row.resets) })
  }

  if (wanted('test')) {
    // 20 laps: contact, spins, and for each pass through a turn's middle third the average slide and front wheel angle.
    const drive = core.start(), driver = core.testDriver(), laps = lapCounter(), spun = spinWatch(), passes = [], times = []
    let pass = null, contact = null, spin = null, last = -1, seconds = 0, fastest = 0
    for (; seconds < 20 * 45 && laps.result.laps < 20 && !spin; seconds += 1 / 120) {
      const frame = driver.step(drive), car = read(frame)
      laps.add(car, 1 / 120)
      fastest = Math.max(fastest, car.speed)
      if (touches(frame)) contact ??= { at: round(seconds), s: round(car.s, 0), t: round(car.t) }
      if (spun(car)) spin = { at: round(seconds), s: round(car.s, 0) }
      if (car.through !== null && car.through > 1 / 3 && car.through < 2 / 3) { pass ??= { turn: car.turn, slide: 0, steer: 0, n: 0 }; pass.slide += car.slide; pass.steer += frame.car.steer; pass.n++ } else if (pass) { passes.push({ turn: pass.turn, slide: pass.slide / pass.n * DEGREES, steer: pass.steer / pass.n * DEGREES }); pass = null }
      // Two laps can take exactly as long, so a finished lap shows by the clock starting over.
      if (frame.lap.current !== null) { if (frame.lap.current < last && frame.lap.last !== null) times.push(frame.lap.last); last = frame.lap.current }
    }
    const spread = key => { const list = passes.map(item => item[key]); return `${round(Math.min(...list))} to ${round(Math.max(...list))}, middle ${round(middle(list))}` }
    result.check('AC-1.19', 'the test driver finishes 20 laps in a row', laps.result.laps === 20 && times.length === 20, `${laps.result.laps} by my count, ${times.length} by the game's, in ${round(seconds)} s`)
    result.check('AC-1.19', 'without a spin', spin === null, spin ?? '')
    result.check('AC-1.19', 'without touching the wall', contact === null, contact ?? '')
    result.check('AC-1.19', 'slide angle averages 12 to 35 degrees through the middle third of every turn', passes.length >= 40 && passes.every(item => item.slide >= 12 && item.slide <= 35), `${passes.length} passes: ${spread('slide')} degrees`)
    result.check('AC-1.5', 'front wheels point right of the centerline through the middle third of every turn', passes.length >= 40 && passes.every(item => item.steer < 0), `${spread('steer')} degrees, minus is right`)
    result.info('AC-1.19', 'lap times, best and middle, and top speed', times.length ? `${round(Math.min(...times), 2)} s, ${round(middle(times), 2)} s, ${round(fastest)} m/s` : 'none')
  }

  if (wanted('laps')) lapRules(result)
  if (wanted('bots')) await bots(result)
  result.save()
}

function lapRules(result) {
  /** Drives to spots one after the other, then hands back what the game's clock showed at the end. */
  const tour = (drive, stops, speed = 6, watch) => {
    let stop = 0
    run(drive, frame => { const car = read(frame), goal = stops[Math.min(stop, stops.length - 1)]; return toward({ ...goal, speed, lock })(frame) }, 25 + 8 * stops.length, (car, frame) => {
      watch?.(car, frame)
      const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), now = stops[stop], next = stops[stop + 1]
      if (gap(now, car) < 3.5 || (next && gap(next, car) < gap(next, now))) stop++
      return stop >= stops.length
    })
    return stop >= stops.length
  }
  const around = (from, to, t = 8.5, step = 8) => { const list = []; const way = Math.sign(to - from); for (let s = from; way * (to - s) > 0; s += way * step) list.push(place(s, t)); return [...list, place(to, t)] }
  const clock = drive => ({ ...drive.frame.lap })

  { // Honest laps: the clock starts at the line and agrees with mine.
    const drive = core.start(), laps = lapCounter(), first = clock(drive), shown = [], mine = []
    let last = null, started = null, running = true, before = 0
    run(drive, lane({ t: 8.5, speed: 15, lock }), 130, (car, frame, i) => {
      laps.add(car, 1 / 120)
      if (started === null && frame.lap.current !== null) started = { x: round(car.x), current: round(frame.lap.current, 3) }
      if (frame.lap.current !== null) { if (frame.lap.current < before - 1e-9 && frame.lap.current > 0.1) running = false; before = frame.lap.current }
      if (frame.lap.last !== last) { last = frame.lap.last; shown.push(last); mine.push(laps.result.last) }
      return shown.length >= 3
    })
    result.check('AC-1.16', 'no lap times before the first lap, and the clock starts at the line', !first.last && !first.best && started !== null && Math.abs(started.x) < 4, { first, started })
    result.check('AC-1.16', 'three laps driven, three lap times, each within 0.1 s of mine', shown.length === 3 && shown.every((time, i) => Math.abs(time - mine[i]) < 0.1), { game: shown.map(time => round(time, 3)), mine: mine.map(time => round(time, 3)) })
    result.check('AC-1.16', 'best is the quickest of them, and the current time only runs forward', running && Math.abs(drive.frame.lap.best - Math.min(...shown)) < 1e-6, clock(drive))
  }
  const cheat = (name, stops, speed, back = 0) => {
    const drive = core.start(), crossed = { forward: 0, back: 0 }
    let x = null
    const done = tour(drive, stops, speed, car => {
      if (x !== null && car.z > 20 && Math.abs(car.x) < 5 && Math.sign(x) !== Math.sign(car.x)) crossed[car.x > x ? 'forward' : 'back']++
      x = car.x
    })
    result.check('AC-1.16', name, done && crossed.back >= back && drive.frame.lap.last === null && drive.frame.lap.best === null, { finished: done, crossed, clock: clock(drive) })
  }
  // Turning round on the track, always to the left: out by the wall one way, back by the inside edge the other way.
  const about = [place(8, 13.5), place(20, 13.5), place(26, 8.5), place(20, 3.5), place(8, 3.5)], again = [place(-20, 3.5), place(-26, 8.5), place(-20, 13.5), place(-6, 13), place(14, 10)]
  const door = { x: -4, z: 26.5 }
  // Every one starts with a fair crossing, so a lap is open.
  cheat('cutting across the infield past turns 1 and 2 never counts', [place(-3, 4), place(5, 3), { x: 10, z: 25 }, { x: 8, z: 16 }, { x: 0, z: 0 }, { x: -4, z: -14 }, { x: -6, z: -28 }, ...around(2 * 42 + Math.PI * 34.5 + 10, LAP + 14)])
  cheat('cutting across the infield past turns 3 and 4 never counts', [...around(6, 2 * 42 + Math.PI * 34.5 - 14), { x: 10, z: -26 }, { x: 4, z: -12 }, { x: 0, z: 0 }, { x: -3, z: 14 }, door, place(-1, 8.5), place(14, 8.5)])
  cheat('going back over the line and over it again never counts', [...about, ...again], 6, 1)
  cheat('a lap the wrong way round never counts', [...about, ...around(-6, -LAP - 20)], 9, 2)
  cheat('the wrong way round, then turning and crossing the line, never counts', [...about, ...around(-6, -LAP - 10, 6), ...again], 7, 2)
  { // Backwards is over with once the car goes round properly.
    const drive = core.start()
    tour(drive, [...about, ...again])
    const none = drive.frame.lap.last === null
    run(drive, lane({ t: 8.5, speed: 15, lock }), 45, (car, frame) => frame.lap.last !== null)
    result.check('AC-1.16', 'after that, a proper lap counts again', none && drive.frame.lap.last !== null, clock(drive))
  }
  { // Nobody touching anything
    const drive = core.start(), from = read(drive.frame)
    let far = 0
    run(drive, () => ({}), 60, car => { far = Math.max(far, Math.hypot(car.x - from.x, car.z - from.z), car.speed) })
    result.check('AC-1.20', 'left alone for a minute it stays put', far < 1, `${round(far, 2)} m or m/s at most`)
  }
}

async function bots(result) {
  const share = Number(options.share ?? 1), jobs = [...Array.from({ length: Math.ceil(120 * share) }, (_, i) => ['wild', i + 1]), ...Array.from({ length: Math.ceil(80 * share) }, (_, i) => ['wall', i + 1])]
  const count = Math.min(Number(options.workers ?? 4), jobs.length), began = Date.now(), rows = []
  await Promise.all(Array.from({ length: count }, (_, n) => new Promise((done, failed) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { options, jobs: jobs.filter((_, i) => i % count === n) } })
    worker.on('message', row => rows.push(row)); worker.on('error', failed); worker.on('exit', code => code ? failed(new Error(`worker stopped: ${code}`)) : done())
  })))
  const bad = rows.filter(row => row.fault), worst = (kind, key, pick = Math.max) => { const list = rows.filter(row => row.kind === kind); const value = pick(...list.map(row => row[key])); return `${round(value, 2)} (seed ${list.find(row => row[key] === value)?.seed})` }
  result.check('AC-1.20', `${jobs.length} runs of 60 s, none broken or stuck`, rows.length === jobs.length && !bad.length, bad.length ? bad.slice(0, 12).map(row => `${row.kind}:${row.seed} ${row.fault.why}${row.fault.at ? ` at ${row.fault.at} s` : ''}`) : `${Math.round((Date.now() - began) / 1000)} s on ${count} threads`)
  if (share < 1) result.info('AC-1.20', 'small batch only; the AC asks for 120 wild and 80 wall', '')
  for (const kind of ['wild', 'wall']) result.info('AC-1.20', `${kind}: worst cases`, `highest ${worst(kind, 'high')} m, lowest ${worst(kind, 'low', Math.min)} m, most tipped ${worst(kind, 'tip', Math.min)}, fastest ${worst(kind, 'fastest')} m/s, hardest hit ${worst(kind, 'hardest')} m/s`)
  for (const kind of ['wild', 'wall']) {
    const stands = rows.filter(row => row.kind === kind).flatMap(row => row.stands), kinds = [...new Set(stands.map(stand => stand.what))]
    result.info('AC-1.12', `${kind}: stops that needed R, all nose in, and the most degrees off square`, kinds.map(what => { const list = stands.filter(stand => stand.what === what); return `${what} ${list.length}, up to ${Math.max(...list.map(stand => stand.off))}` }).join('; ') || 'none')
    result.info('AC-1.12', `${kind}: of those, stopped by the corner of a solid thing`, stands.filter(stand => stand.corner).length)
    const sideways = rows.filter(row => row.kind === kind).flatMap(row => row.stands.filter(stand => stand.leaves !== undefined).map(stand => ({ seed: row.seed, ...stand })))
    if (sideways.length) result.info('AC-1.12', `${kind}: went to the wall at under 45 degrees with the nose at 45 or more, then needed R: seed, m/s, travel, nose, and whether it leaves when driven away from that hit on`, `${sideways.length}: ${sideways.map(stand => `${stand.seed} ${stand.hit.speed} ${stand.hit.course} ${stand.hit.nose} ${stand.leaves ? 'leaves' : 'STAYS'}`).join('; ')}`)
  }
  const kept = rows.flatMap(row => row.stands.filter(stand => stand.hit?.kept).map(({ hit }) => `${row.kind}:${row.seed} ${Math.max(hit.course, hit.nose)} degrees (travel ${hit.course}, nose ${hit.nose}), ${hit.along} m`))
  result.info('AC-1.12', 'excused by a hit more than 10 m back along the wall, with the nose in the wall ever since and no new touch: seed, hit angle, metres since the hit', kept.length ? `${kept.length}: ${kept.join('; ')}` : 'none')
  const freed = rows.filter(row => row.freed.length)
  result.info('AC-1.20', `runs that used the extra ${EXTRA} s after the nose came free from something on the infield: when it came free, and when it was away`, freed.length ? `${freed.length}: ${freed.map(row => `${row.kind}:${row.seed} ${row.freed.map(item => `${item.freed} s, ${item.away ? `away at ${item.took} s` : 'NOT away'}`).join(' and ')}`).join('; ')}` : 'none')
  const wall = rows.filter(row => row.kind === 'wall')
  result.check('AC-1.20', 'every wall run did hit the wall', wall.every(row => row.hits > 0), `${wall.reduce((sum, row) => sum + row.hits, 0)} hits in ${wall.reduce((sum, row) => sum + row.tries, 0)} tries`)
}
