// Round 1 of the owner's stage 1 fixes, on the keys with help at 80%: AC-1.7 and 1.50 to 1.55, on src/core in plain Node.
// node 42-keys.mjs --clone=<dir> [--core=<folder>] [--only=spin|spin0|reset|straight|taps|build|letgo|turntaps|catch|hold|grip] [--out=<dir>]   Run the parts side by side.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { args, report } from './lib.mjs'
import { loadCore } from './core.mjs'
import { DEGREES, fullLock, keySlider, lane, read, reports, run, spinWatch } from './drivers.mjs'
import { LAP, ahead, turnGap } from './track.mjs'

const options = args(), wanted = part => !options.only || options.only === part
const result = report(options.only ? `42-keys-${options.only}` : '42-keys', options)
const core = await loadCore(options), lock = fullLock(core)
const HELP = 0.8, round = (value, digits = 2) => value === null ? null : +value.toFixed(digits)
const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length
const most = (list, of) => list.reduce((best, item) => Math.max(best, Math.abs(of(item))), 0)
const start = (seed = 1) => core.start({ seed, steeringHelp: HELP })
result.info('AC-1.51', 'steering help on a first visit', core.defaults.steeringHelp ?? 'not found')

/** Drives with the stick to a place on the lap, at a speed. */
function to({ s, t = 8.5, speed = 10, seed = 1 }) {
  const drive = start(seed)
  let gone = 0, last = read(drive.frame).s, there = false
  run(drive, lane({ t, look: 0.8, speed: car => car.turn ? Math.min(speed, 18) : speed, lock }), 80, car => { gone += ahead(last, car.s); last = car.s; return there = gone > 60 && Math.abs(ahead(car.s, s)) < 0.5 })
  return { drive, there }
}

/** Comes to a place at a slow speed and holds it, at the asked help for the last part. Gives the steering the stick had there. It may
 * go on for up to 12 m until the car is calm: within 0.2 m/s of the speed and 0.1 rad of slide. That is tighter than what `ok` asks. */
function slowly({ s, t, speed, help, seed = 1 }) {
  const drive = core.start({ seed, steeringHelp: 1 }), follow = lane({ t, speed: car => { const left = ahead(car.s, s); return left > -20 && left < 80 ? speed : 14 }, lock }), sticks = []
  let gone = 0, last = read(drive.frame).s, near = 0
  const car = run(drive, frame => { const controls = follow(frame); sticks.push(controls.steer); return controls }, 120, now => {
    gone += ahead(last, now.s); last = now.s
    if (gone > 25 && Math.abs(ahead(now.s, s)) < 40 && !near) { near = 1; drive.setHelp(help) } // up to 40 m to settle at the asked help
    return near && ahead(now.s, s) <= 0 && ((Math.abs(now.speed - speed) < 0.2 && Math.abs(now.slide) < 0.1) || ahead(now.s, s) < -12)
  })
  return { drive, car, stick: mean(sticks.slice(-60)), ok: near === 1 && Math.abs(car.speed - speed) < 0.4 && Math.abs(car.slide) < 0.15 }
}
/** Largest slide and the moment of a spin, both only up to the first touch of anything. */
function untilTouch(drive, controls, seconds) {
  const spun = spinWatch(), row = { largest: 0, 'in 1.5 s': 0, spin: null, touched: null }
  let before = 0
  run(drive, controls, seconds, (car, frame, i) => {
    if (reports(frame)) { row.touched = round((i + 1) / 120, 2); row['slide at the touch'] = round(before, 0); row.where = car.t > 13 ? 'wall' : `infield, t ${round(car.t, 0)}`; return true }
    before = Math.abs(car.slide) * DEGREES // the hit itself turns the car's way, so the slide of the step before it counts
    row.largest = Math.max(row.largest, before)
    if (i < 180) row['in 1.5 s'] = round(row.largest, 0)
    if (spun(car)) { row.spin = round((i + 1) / 120, 2); return true }
  })
  row.largest = round(row.largest, 0)
  return row
}
// Places with nothing solid inside them for a car that turns in: the back straight over the empty middle of the infield, and turns out wide.
const PLACES = [['back straight', 180, 8.5], ['turn 1', 100, 11], ['turn 2', 292, 11]]

if (wanted('spin')) { // AC-1.7 with help
  const play = (key, speed, [place, s, t], after = { up: true }) => {
    const { drive, car, ok } = slowly({ s, t, speed, help: HELP })
    let i = 0
    // After 1.5 s the steering key is let go with the gas still down, and one more second counts (the Lead's ruling on task #1).
    const row = untilTouch(drive, () => i++ < 180 ? { up: true, [key]: true } : after, 2.5)
    return { place, speed: round(car.speed, 1), ...row, ok }
  }
  const rows = PLACES.flatMap(place => [3, 6, 9, 11, 14].map(speed => play('left', speed, place)))
  result.check('AC-1.7', 'my driver came in at the asked speed, and touched nothing in the 1.5 s', rows.every(row => row.ok && (row.touched === null || row.touched > 1.5)), rows.filter(row => !row.ok || row.touched !== null))
  result.check('AC-1.7', 'help 80%: gas plus left held 1.5 s from 3, 6, 9, 11 and 14 m/s does not spin it, nor the second after with only the gas held', rows.every(row => row.spin === null), rows.map(({ ok: _, ...row }) => row))
  result.info('AC-1.7', 'largest slide by speed', [3, 6, 9, 11, 14].map((speed, i) => `${speed}: ${Math.max(...rows.filter((_, n) => n % 5 === i).map(row => row.largest))}`))
  result.info('AC-1.7', 'the same with both keys let go after 1.5 s', PLACES.flatMap(place => [3, 6, 9, 11, 14].map(speed => play('left', speed, place, {}))).map(({ place, speed, largest, spin }) => `${place} ${speed}: ${largest}${spin === null ? '' : `, spun at ${spin}`}`))
  result.info('AC-1.7', 'the same with right held', [3, 6, 9, 11, 14].map(speed => play('right', speed, ['back straight', 180, 4])).map(({ ok: _, ...row }) => row))
}

if (wanted('spin0')) { // AC-1.7 without help: from 3, 5 and 6 m/s at all six places (the Lead's rulings on task #3). The highest speeds are reported.
  // A run is left out only if the car touches something before it spins and is already more than 45 degrees sideways at that touch.
  const BEFORE = [8.05, 8.01, 6, 8.03, 8.01, 7] // highest on 257ab01, place by place
  const rows = []
  for (const [place, s, t] of [['turn 1', 65, 4.5], ['turn 1', 85, 6], ['turn 1', 100, 11], ['turn 2', 260, 4.5], ['turn 2', 277, 6], ['turn 2', 292, 8.5]]) for (const speed of [3, 5, 6, 6.5, 7, 7.25, 7.5, 7.75, 8]) {
    const { drive, car, stick, ok } = slowly({ s, t, speed, help: 0 })
    rows.push({ place, t, asked: speed, speed: round(car.speed), stick: round(stick), ...untilTouch(drive, () => ({ steer: stick, gas: 1 }), 5), ok })
  }
  const spins = rows.filter(row => row.spin !== null)
  result.info('AC-1.7', 'help 0, full gas with the steering that held the turn, up to the first touch', rows)
  const slow = rows.filter(row => [3, 5, 6].includes(row.asked)), out = slow.filter(row => row.spin === null && row.touched !== null && row['slide at the touch'] > 45), left = slow.filter(row => !out.includes(row))
  result.info('AC-1.7', 'left out: touched something first, already more than 45 degrees sideways', out)
  result.check('AC-1.7', 'help 0: full gas spins it from 3, 5 and 6 m/s at six places before it touches anything, with 15 of 18 runs or more left', slow.every(row => row.ok) && left.length >= 15 && left.every(row => row.spin !== null), { left: left.length, spun: left.filter(row => row.spin !== null).length, missed: slow.filter(row => !row.ok || (left.includes(row) && row.spin === null)) })
  result.info('AC-1.7', 'highest speed up to 8 m/s from which it spins before it touches anything, by place', Object.entries(Object.groupBy(rows, row => `${row.place} t ${row.t}`)).map(([place, list], i) => {
    const own = list.filter(row => row.spin !== null)
    return `${place}: ${own.length ? Math.max(...own.map(row => row.speed)) : 'none'}, ${own.length} of ${list.length} spin (257ab01: ${BEFORE[i]})`
  }))
  result.info('AC-1.7', 'highest anywhere', spins.length ? Math.max(...spins.map(row => row.speed)) : 'none')
}

if (wanted('reset')) { // AC-1.50
  const before = [{ left: true, up: true }, { right: true, up: true }, { left: true }, { right: true }, { up: true }, { down: true }, { left: true, up: true, down: true }, { steer: 1, gas: 1 }, { steer: -1, brake: 1 }]
  const rows = before.flatMap(keys => [0.1, 1].map(seconds => {
    const drive = start(), { drive: moving } = keys.left && seconds === 1 ? to({ s: 330, speed: 15 }) : { drive }
    run(moving, () => keys, seconds)
    moving.reset()
    moving.step({})
    const { steer, throttle, brake } = moving.frame.car, one = { steer: round(steer / lock, 3), gas: round(throttle, 3), brake: round(brake, 3) }
    // The front wheels take time to turn, so an old key can hide behind them for one step. It shows in the next half second.
    let after = 0, gas = 0
    run(moving, () => ({}), 0.5, (car, frame) => { after = Math.max(after, Math.abs(frame.car.steer) / lock); gas = Math.max(gas, frame.car.throttle) })
    return { held: Object.keys(keys).join('+'), seconds, ...one, 'steer in the next 0.5 s': round(after, 3), 'gas in the next 0.5 s': round(gas, 3) }
  }))
  result.check('AC-1.50', 'one step after R with no keys: steering, gas and brake are 0, after nine kinds of input held 0.1 and 1 s', rows.every(row => Math.abs(row.steer) < 0.001 && row.gas < 0.001 && row.brake < 0.001), rows)
  result.check('AC-1.50', 'and nothing old comes through in the half second after that: under 2% steering, no gas', rows.every(row => row['steer in the next 0.5 s'] < 0.02 && row['gas in the next 0.5 s'] < 0.001))
}

if (wanted('straight')) { // AC-1.51
  /** Gas held, or 0.3 s on and 0.3 s off, and no steering key. Nose and sideways way from where it started, plus is left. */
  const go = (drive, tapped, seconds) => {
    const from = read(drive.frame), rows = []
    let i = 0
    run(drive, () => ({ up: !tapped || i++ % 72 < 36 }), seconds, car => { rows.push({ nose: turnGap(car.heading, from.heading) * DEGREES, side: (car.x - from.x) * Math.cos(from.heading) - (car.z - from.z) * Math.sin(from.heading) }) })
    const worst = (list, key) => list.reduce((best, row) => Math.abs(row[key]) > Math.abs(best) ? row[key] : best, 0), three = rows.slice(0, 360)
    return { nose: round(worst(three, 'nose')), side: round(worst(three, 'side')), end: rows.at(-1), still: from.speed < 0.3 }
  }
  const good = row => row.still && Math.abs(row.nose) <= 2 && Math.abs(row.side) <= 0.5
  // A stop within 10 m of the turn, or crooked on the track, has its own limits (PLAN.md assumption 16).
  const straightStop = row => row.x >= -32 && Math.abs(row['nose off the track']) <= 2, fair = row => row.still && Math.abs(row.nose) <= 3 && Math.abs(row.side) <= 1
  const show = rows => rows.map(({ end: _, still, ...row }) => still ? row : { ...row, still })
  /** Rolls to a stop on the front straight, going straight. */
  const stopped = (x, t) => {
    const { drive } = to({ s: LAP + x - 12, t, speed: 6 }), slow = lane({ t, speed: 2, lock })
    run(drive, frame => { const { steer } = slow(frame); return { steer: read(frame).speed > 1 ? steer : 0, brake: 0.12 } }, 8, car => car.speed < 0.05)
    return drive
  }
  // The lanes that count are the ones a car starts in or is put back in by R (the Lead's ruling on task #1).
  const put = [2, 4.5, 8.5, 12, 15].map(t => { const { drive } = to({ s: LAP - 30, t }); drive.reset(); drive.step({}); return { left: t, back: round(read(drive.frame).t, 1) } })
  const lanes = [...new Set([round(read(start().frame).t, 1), ...put.map(row => row.back)])].sort((a, b) => a - b), within = t => t >= lanes[0] - 0.5 && t <= lanes.at(-1) + 0.5
  result.info('AC-1.51', 'lanes R puts the car back in, metres from the inside edge', put)
  for (const tapped of [false, true]) {
    const name = tapped ? 'tapped 0.3 s on, 0.3 s off' : 'held', rows = [1, 2, 3].map(seed => ({ from: 'Drive', seed, ...go(start(seed), tapped, 5) })), others = [], crooked = []
    for (const [x, t] of [[-38, 8.5], [-28, 8.5], [-20, 8.5], [0, 8.5], [-30, 4.5], [-30, 12]]) {
      const drive = stopped(x, t), at = read(drive.frame)
      const row = { from: 'stop', x: round(at.x, 1), t: round(at.t, 1), 'nose off the track': round(turnGap(at.heading, at.trackHeading) * DEGREES), ...go(drive, tapped, 3) }
      ;(!within(at.t) ? others : straightStop(row) ? rows : crooked).push(row)
    }
    const judged = rows.filter(row => row.from === 'stop')
    result.check('AC-1.51', `my driver made three straight stops, 10 m or more out of the turn, gas ${name}`, judged.length >= 3 && judged.some(row => row.x < -24), judged.map(row => `x ${row.x}, nose ${row['nose off the track']}`))
    result.check('AC-1.51', `from a stop, gas ${name}: within 0.5 m and 2 degrees for 3 s`, rows.every(good), show(rows))
    result.check('AC-1.51', `from a stop near the turn or crooked on the track, gas ${name}: within 1 m and 3 degrees for 3 s`, crooked.length > 0 && crooked.every(fair), show(crooked))
    if (others.length) result.info('AC-1.51', `from other lanes, gas ${name}, not judged`, show(others))
    if (tapped) result.info('AC-1.51', 'the tapped run from Drive after 5 s', rows.slice(0, 3).map(row => `${round(row.end.side, 1)} m to the left, nose ${round(row.end.nose, 1)}`))
    const after = []
    for (const [i, keys] of [{}, { left: true }, { right: true }, { up: true }, { left: true, up: true }, { right: true, up: true }].entries()) for (const place of [null, { s: LAP - 38, t: 4.5 }, { s: i % 2 ? LAP - 20 : LAP - 6, t: 12 }]) {
      const drive = place ? to(place).drive : start()
      run(drive, () => keys, 0.7)
      drive.reset()
      after.push({ held: Object.keys(keys).join('+') || 'nothing', x: round(read(drive.frame).x, 0), ...go(drive, tapped, 3) })
    }
    result.check('AC-1.51', `the same right after R, whatever was held before it, gas ${name}`, after.every(good), show(after))
  }
  const still = start()
  run(still, () => ({}), 2)
  result.check('AC-1.51', 'no fixed trim: standing with no keys, the front wheels point straight ahead', Math.abs(still.frame.car.steer) * DEGREES < 0.1, `${round(still.frame.car.steer * DEGREES, 3)} degrees`)
}

if (wanted('taps')) { // AC-1.52
  const LENGTH = 84, leftOf = car => LENGTH / 2 - Math.sign(car.z) * car.x // metres of straight still ahead
  /** Out of a turn onto a straight with the stick, then no steering for a while with the gas key keeping 27 m/s. It tries a few ways
   * through the turn and takes the first that is at 27 m/s and hardly sliding when the tap is due, with room for the second after it. */
  const at27 = (seed, t, straight, off) => {
    const approach = ([corner, most, look]) => {
      const drive = start(seed), follow = lane({ t, look, speed: car => car.turn && car.through < 0.7 ? corner : 28, lock })
      let gone = 0, last = read(drive.frame).s, ready = false
      run(drive, frame => { const controls = follow(frame); return { ...controls, gas: Math.min(most, controls.gas) } }, 40, car => { gone += ahead(last, car.s); last = car.s; return ready = gone > 60 && !car.turn && (car.z > 0) === (straight === 'front') && car.speed > 27 && Math.abs(car.slide) * DEGREES < 2 && leftOf(car) > 27.5 * (off + 1.06) })
      run(drive, frame => ({ up: read(frame).speed < 27 }), off)
      const car = read(drive.frame)
      return { drive, ok: ready && car.speed > 26.4 && car.speed < 27.8 && Math.abs(car.slide) * DEGREES < 4 && leftOf(car) > 28.5 }
    }
    const ways = [22, 21, 23, 20, 24].flatMap(corner => [0.5, 0.7, 0.6].flatMap(gas => [0.8, 0.6].map(look => [corner, gas, look])))
    const found = WAYS.get(`${seed} ${t} ${straight} ${off}`) ?? ways.find(way => approach(way).ok) ?? ways[0]
    WAYS.set(`${seed} ${t} ${straight} ${off}`, found)
    return approach(found)
  }
  const WAYS = new Map()
  const measure = off => {
    const rows = []
    for (const [seed, straight] of [[1, 'back'], [2, 'front']]) for (const t of [6, 9]) for (const up of [true, false]) {
      const play = (controls, seconds) => {
        const { drive, ok } = at27(seed, t, straight, off), list = [], from = read(drive.frame)
        let i = 0
        run(drive, () => ({ up, ...(i++ < seconds * 120 ? controls : {}) }), 1.05, car => { list.push(car) })
        return { list, from, ok }
      }
      const plain = play({}, 0), row = { straight, t, gas: up ? 'held' : 'off', speed: round(plain.from.speed, 1), 'slide without': round(most(plain.list, car => car.slide) * DEGREES), ok: plain.ok && plain.list.slice(0, 120).every(car => !car.turn) }
      for (const [key, sign] of [['left', 1], ['right', -1]]) {
        const tap = play({ [key]: true }, 0.1).list, press = play({ [key]: true }, 0.3).list
        const moved = tap.slice(0, 120).map((car, i) => sign * ((car.x - plain.list[i].x) * Math.cos(plain.list[i].course) - (car.z - plain.list[i].z) * Math.sin(plain.list[i].course)))
        row[key] = { tap: round(moved.at(-1), 3), least: round(Math.min(...moved), 3), most: round(Math.max(...moved), 3), press: round(most(press, car => car.slide) * DEGREES) }
      }
      rows.push(row)
    }
    return rows
  }
  const rows = measure(1), both = rows.flatMap(row => [row.left, row.right])
  result.info('AC-1.52', 'all runs, hands off the steering for 1 s first. tap: metres toward the key 1 s after it. press: largest slide', rows)
  result.check('AC-1.52', 'my driver got to 27 m/s on a straight, with room for the whole second', rows.every(row => row.ok), rows.map(row => row.speed))
  result.check('AC-1.52', 'a 0.1 s tap moves the car toward the key, 1 cm or more after 1 s, and never the other way', both.every(item => item.tap >= 0.01 && item.least > -0.005), both.map(item => item.tap))
  result.check('AC-1.52', 'and never more than 0.15 m within the second', both.every(item => item.most <= 0.15), both.map(item => item.most))
  // A car that still slides without the press isn't going straight yet: there the press may only add 3 degrees (PLAN.md assumption 17).
  const presses = rows.flatMap(row => ['left', 'right'].map(key => ({ on: `${row.straight}, t ${row.t}, gas ${row.gas}, ${key}`, press: row[key].press, without: row['slide without'] })))
  const straight = presses.filter(item => item.without <= 2), sliding = presses.filter(item => item.without > 2)
  result.check('AC-1.52', 'a 0.3 s press slides it no more than 5 degrees, where the car goes straight without it', straight.every(item => item.press <= 5), straight)
  result.check('AC-1.52', 'and adds no more than 3 degrees where it still slides without it', sliding.every(item => item.press <= item.without + 3 + 1e-9), sliding)
  result.check('AC-1.52', '12 of the 16 presses or more were on a car going straight', presses.length === 16 && straight.length >= 12, `${straight.length} of ${presses.length}`)
  result.info('AC-1.52', 'with the stick let go only 0.2 s before, not judged: tap in metres, slide of the press', measure(0.2).flatMap(row => [row.left, row.right]).map(item => `${item.most} / ${item.press}`))
}

if (wanted('build')) { // AC-1.52, holding builds up
  // The key is at full steering when the front wheels stop building up: from then on they only drift with the car's speed. That is the
  // moment when the next 0.05 s adds less than a fifth of the fastest 0.05 s, read to within 1% of the angle. Then the wheels must stand where a full stick has
  // them, within a tenth. Help is off for this: with help the wheels also move by themselves, and the keys build up the same way.
  const rows = [0, 5, 8, 12, 18, 25].flatMap(speed => ['left', 'right'].map(key => {
    const steer = controls => {
      const drive = speed ? to({ s: speed > 18 ? LAP - 12 : LAP - 30, speed, t: 8.5 }).drive : start(), from = read(drive.frame), wheels = [0], slides = [0]
      drive.setHelp(0)
      run(drive, () => ({}), 0.3)
      run(drive, () => controls, 1.2, (car, frame) => { wheels.push(Math.abs(frame.car.steer)); slides.push(Math.abs(car.slide) * DEGREES) })
      return { from, wheels, slides }
    }
    const stick = steer({ steer: key === 'left' ? 1 : -1 }), held = steer({ [key]: true })
    const growth = held.wheels.slice(6).map((value, n) => value - held.wheels[n]), fastest = Math.max(...growth), near = growth.findIndex((value, n) => n >= growth.indexOf(fastest) && value < 0.2 * fastest)
    const i = near < 0 ? -1 : held.wheels.findIndex(value => value >= 0.99 * held.wheels[near + 6])
    return { speed: round(stick.from.speed, 1), key, seconds: i < 0 ? null : round(i / 120), 'wheels then, degrees': i < 0 ? null : round(held.wheels[i] * DEGREES, 1), 'full stick': round(stick.wheels[24] * DEGREES, 1), 'slide then': i < 0 ? null : round(held.slides[i], 1) }
  }))
  result.check('AC-1.52', 'a held key gets to full steering at every speed', rows.every(row => row.seconds !== null && row['wheels then, degrees'] >= 0.9 * row['full stick']), rows)
  result.check('AC-1.52', 'and takes 0.4 s or more to get there (the Lead\'s ruling on task #1)', rows.every(row => row.seconds === null || row.seconds >= 0.4), rows.map(row => row.seconds))
}

if (wanted('letgo') || wanted('turntaps')) { // AC-1.57
  const RADIUS = 34.5, TURNING = { 8: 25, 14: 27, 16: 31 } // degrees a second; the lane asks for 13, 23 and 27
  /** In a turn at a speed: hands off the steering for 0.4 s, then left held until the car turns
   * faster than the lane asks, then let go. So every build is let go at the same speed and the same turning. The gas key keeps the speed. */
  const letGo = (turn, through, t, speed) => {
    const { drive, there } = to({ s: (turn === 1 ? 42 : 126 + Math.PI * RADIUS) + through * Math.PI * RADIUS, t, speed }), past = []
    const gas = frame => ({ up: read(frame).speed < speed }), rate = () => past.length > 12 ? turnGap(past.at(-1), past.at(-13)) * 10 * DEGREES : 0
    run(drive, gas, 0.4, car => { past.push(car.course) })
    let held = 0
    run(drive, frame => ({ ...gas(frame), left: true }), 2, car => { past.push(car.course); return ++held >= 6 && rate() >= TURNING[speed] })
    return { drive, gas, from: read(drive.frame), rate: rate(), held: held / 120, ok: there && rate() >= TURNING[speed] && Math.abs(read(drive.frame).speed - speed) < 1.5 }
  }
  if (wanted('letgo')) {
    const BEFORE = { 8: 23.5, 14: 18.4, 16: 18.8 } // degrees in the second after letting go, average on 257ab01
    const rows = [8, 14, 16].flatMap(speed => [1, 2].flatMap(turn => [0.12, 0.35].flatMap(through => [6, 9].map(t => {
      const { drive, gas, from, rate, held, ok } = letGo(turn, through, t, speed)
      let touched = false, slide = 0
      const half = run(drive, gas, 0.5, (car, frame) => { touched ||= reports(frame); slide = Math.max(slide, Math.abs(car.slide) * DEGREES) }), end = run(drive, gas, 0.5, (car, frame) => { touched ||= reports(frame); slide = Math.max(slide, Math.abs(car.slide) * DEGREES) })
      return { speed, 'let go at': round(from.speed, 1), turn, through, t, held: round(held), 'turning at, deg/s': round(rate, 1), 'after 0.5 s': round(turnGap(half.course, from.course) * DEGREES, 1), change: round(turnGap(end.course, from.course) * DEGREES, 1), slide: round(slide, 0), ok: ok && !touched }
    }))))
    const average = Object.fromEntries([8, 14, 16].map(speed => [speed, round(mean(rows.filter(row => row.speed === speed).map(row => row.change)), 1)]))
    result.info('AC-1.57', 'every release', rows)
    result.check('AC-1.57', 'my driver let go at the asked speed and turning, and touched nothing', rows.every(row => row.ok), rows.filter(row => !row.ok))
    result.check('AC-1.57', `let go of left in a turn: the course changes in the next second at least three quarters as much as on 257ab01 (${Object.values(BEFORE).join(', ')} degrees), average of 8 releases per speed`, [8, 14, 16].every(speed => average[speed] >= 0.75 * BEFORE[speed]), average)
  }
  if (wanted('turntaps')) {
    const rows = [8, 14, 16].flatMap(speed => [[1, 0.12, 7], [2, 0.3, 7]].flatMap(([turn, through, t]) => [0.25, 0.6].map(wait => {
      const play = (key, seconds) => {
        const { drive, gas, ok } = letGo(turn, through, t, speed)
        let i = 0, touched = false
        run(drive, gas, wait)
        const car = run(drive, frame => ({ ...gas(frame), ...(key && i++ < seconds * 120 ? { [key]: true } : {}) }), 1, (_, frame) => { touched ||= reports(frame) })
        return { car, ok: ok && !touched }
      }
      const plain = play(), row = { speed, turn, 'after letting go': wait, ok: plain.ok }
      for (const [key, sign] of [['right', -1], ['left', 1]]) for (const seconds of [0.1, 0.2]) {
        const { car, ok } = play(key, seconds)
        row.ok &&= ok
        row[`${key} ${seconds}`] = round(sign * ((car.x - plain.car.x) * Math.cos(plain.car.course) - (car.z - plain.car.z) * Math.sin(plain.car.course)), 3)
      }
      return row
    })))
    const moved = rows.flatMap(row => ['right 0.1', 'right 0.2', 'left 0.1', 'left 0.2'].map(name => row[name]))
    result.check('AC-1.57', 'my driver was in the turn at the asked speed, and touched nothing', rows.every(row => row.ok))
    result.check('AC-1.57', 'a tap in a turn puts the car to the side of the key, against hands off, 1 s later (metres that way)', moved.every(value => value > 0), rows)
  }
}

if (wanted('catch')) { // AC-1.53
  // The stick throws the car, so the throw is the same on every build's keys: full steering, no gas, until it slides 20 degrees.
  // Then only keys: steer into the slide while it is over 5 degrees. Caught: under 5 degrees, and still under after half a second.
  const LIMIT = 1.208, GIVEN_UP = 5 // measured on 257ab01 on 2026-12-27. The method and this number don't change any more.
  const rows = []
  for (const [place, s, t] of [['front', LAP - 30, 7], ['front', LAP - 30, 10], ['back', 160, 7], ['back', 160, 10]]) for (const speed of [16, 18, 20, 22]) for (const side of [1, -1]) {
    const { drive, there } = to({ s, t, speed })
    let reached = false
    const thrown = run(drive, () => ({ steer: side }), 1.5, car => reached = car.slide * side * DEGREES >= 20)
    let since = null, caught = null, worst = 20, touched = false
    const spun = spinWatch()
    if (reached) run(drive, frame => { const slide = read(frame).slide * DEGREES; return { right: slide > 5, left: slide < -5 } }, GIVEN_UP, (car, frame, i) => {
      touched ||= reports(frame)
      const slide = Math.abs(car.slide) * DEGREES
      worst = Math.max(worst, slide)
      since = slide < 5 ? since ?? (i + 1) / 120 : null
      if (since !== null && (i + 1) / 120 - since >= 0.5) caught = since
      return caught !== null || spun(car)
    })
    rows.push({ place, t, side: side > 0 ? 'nose left' : 'nose right', speed: round(thrown.speed, 1), ok: there && reached, seconds: round(caught), worst: round(worst, 0), ...(touched ? { touched } : {}) })
  }
  const time = mean(rows.map(row => row.seconds ?? GIVEN_UP))
  result.check('AC-1.53', 'my throw reached 20 degrees every time', rows.every(row => row.ok), rows)
  result.check('AC-1.53', `catching takes no longer than on 257ab01: ${LIMIT} s on average over ${rows.length} throws, one not caught counts as ${GIVEN_UP} s`, time <= LIMIT + 0.005, { average: round(time, 3), 'not caught': rows.filter(row => row.seconds === null).length })
}

if (wanted('hold')) { // AC-1.54
  const tables = []
  for (const [name, set] of Object.entries({ low: { t: 7, angle: 0.4, corner: 22, push: 0.8, early: 0.6 }, small: { t: 7, angle: 0.3, corner: 22, push: 1.6, early: 0.3 }, middle: { t: 9, angle: 0.4, corner: 22, push: 1.6, early: 0.6 }, fast: { t: 7, angle: 0.4, corner: 25, push: 1.6, early: 0.6 } })) {
    const turns = []
    let spins = 0
    for (const seed of [1, 2]) {
      const drive = start(seed), spun = spinWatch()
      let pass = null
      run(drive, keySlider({ ...set, lock }), 45, (car, frame) => {
        if (spun(car)) { spins++; return true }
        if (car.turn && !pass) pass = { turn: car.turn, from: car.through, least: 99, middle: [], wall: false }
        if (pass && car.turn) {
          pass.least = Math.min(pass.least, car.slide * DEGREES)
          if (car.through > 1 / 3 && car.through < 2 / 3) pass.middle.push(car.slide * DEGREES)
          if (reports(frame)) pass.wall = true
        } else if (pass) { if (pass.from < 0.1 && pass.middle.length) turns.push({ turn: pass.turn, middle: round(mean(pass.middle), 1), least: round(pass.least, 1), wall: pass.wall }); pass = null }
      })
    }
    // Between entry and exit the slide may touch zero, but 2 degrees the other way is a swap.
    const good = turns.filter(turn => !turn.wall && turn.middle >= 12 && turn.least > -2)
    tables.push({ driver: name, spins, held: good.length, of: turns.length, ends: new Set(good.map(turn => turn.turn)).size, turns: turns.map(turn => `${turn.turn}: ${turn.middle}, least ${turn.least}${turn.wall ? ', wall' : ''}`) })
  }
  // The Lead's ruling on task #3: one driver in every turn, as on 257ab01, where all four of them do it. The others are reported.
  const clean = tables.filter(row => !row.spins && row.of >= 10 && row.held === row.of)
  result.info('AC-1.54', 'my four keys-only drivers, 45 s on each of two seeds: average slide in the middle third of each turn, and the least anywhere in it', tables)
  result.check('AC-1.54', 'at least one of them holds one slide of 12 degrees or more, with no swap, spin or wall, in all 10 turns', clean.length > 0, tables.map(row => `${row.driver}: ${row.held} of ${row.of}, ${row.spins} spins`))
}

if (wanted('grip')) { // AC-1.55
  const { carConfig } = await import(pathToFileURL(path.resolve(options.clone, 'config/car.ts')).href)
  const { front, rear } = carConfig.tires
  result.check('AC-1.55', 'rear peakAcross is between 0.28 and 0.30', rear.peakAcross >= 0.28 && rear.peakAcross <= 0.3, { rear: rear.peakAcross, front: front.peakAcross })
  const git = (...rest) => execFileSync('git', ['-C', path.resolve(options.clone), ...rest], { encoding: 'utf8' })
  const changed = git('diff', '--unified=0', '257ab01', 'HEAD', '--', 'tests', 'vitest.bots.config.ts', 'vite.config.ts')
  fs.writeFileSync(result.file('tests.diff'), changed)
  result.look('AC-1.55', 'every changed line in the tests: none may be looser, except AC-1.7 as the owner decided. 01 runs the tests', { file: result.file('tests.diff'), removed: changed.split('\n').filter(line => /^-(?!--)/.test(line)).length, added: changed.split('\n').filter(line => /^\+(?!\+\+)/.test(line)).length })
}
result.save({ lock })
