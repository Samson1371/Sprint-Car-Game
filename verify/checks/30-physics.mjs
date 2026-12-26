// AC-1.1 to 1.7, 1.9 and 1.11 on src/core in plain Node. Under a minute, no browser.
// node 30-physics.mjs --clone=<dir> [--core=<folder>] [--out=<dir>]
import { createHash } from 'node:crypto'
import { args, report } from './lib.mjs'
import { loadCore } from './core.mjs'
import { DEGREES, fullLock, lane, read, run, slider, sound, spinWatch, wild } from './drivers.mjs'
import { ahead, turnGap } from './track.mjs'

const options = args()
const result = report('30-physics', options)
const core = await loadCore(options)
const G = 9.81, MASS = 646, POWER = 671_000
const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length
const middle = list => list.toSorted((a, b) => a - b)[list.length >> 1]
const degrees = value => +(value * DEGREES).toFixed(1)
const loads = frame => frame.car.wheels.reduce((sum, wheel) => sum + wheel.load, 0)
const lock = fullLock(core)
result.info('AC-1.2', 'names found in src/core', core.names)

{ // How it starts, and at rest
  const drive = core.start(), first = read(drive.frame)
  const behind = ahead(first.s, 0)
  result.check('AC-1.1', 'starts on the front straight, up to 40 m behind the line, over the clay', first.z > 0 && first.turn === 0 && behind > 0 && behind < 40 && first.t > 1 && first.t < 16, `${behind.toFixed(1)} m behind, t ${first.t.toFixed(1)}`)
  result.check('AC-1.1', 'faces the racing direction, engine turning', Math.abs(turnGap(first.heading, first.trackHeading)) < 0.05 && drive.frame.car.engineRpm > 500, { heading: degrees(turnGap(first.heading, first.trackHeading)), rpm: Math.round(drive.frame.car.engineRpm) })
  drive.step({ up: true })
  let moved = 0
  for (let i = 0; i < 60; i++) { drive.step({ up: true }); moved = read(drive.frame).speed }
  result.check('AC-1.1', 'gas works at once: moving half a second after the start', moved > 0.5, `${moved.toFixed(1)} m/s`)
  const still = core.start()
  const end = run(still, () => ({}), 6)
  const weight = loads(still.frame) / G
  result.check('AC-1.2', 'weighs 646 kg: tire loads at rest', Math.abs(weight / MASS - 1) < 0.03, `${weight.toFixed(0)} kg`)
  result.check('AC-1.2', 'left alone it stays put and does not shake', end.speed < 0.3 && Math.hypot(end.x - first.x, end.z - first.z) < 1, `${end.speed.toFixed(2)} m/s, moved ${Math.hypot(end.x - first.x, end.z - first.z).toFixed(2)} m`)
}

{ // The same twice, and real numbers only
  const history = seed => {
    const drive = core.start({ seed }), hash = createHash('sha256'), driver = wild(seed)
    let good = true
    run(drive, driver, 60, (car, frame) => { hash.update(JSON.stringify(frame)); good &&= sound(frame) })
    return { hash: hash.digest('hex').slice(0, 16), good }
  }
  const seeds = [1, 2, 3, 4], one = seeds.map(history), two = seeds.toReversed().map(history).toReversed()
  result.check('AC-1.2', 'same seed and inputs, same 60 s, every number of every step', one.every((item, i) => item.hash === two[i].hash), one.map(item => item.hash))
  result.check('AC-1.2', 'every number is a real number', one.every(item => item.good))
  result.check('AC-1.2', 'different inputs give a different drive', new Set(one.map(item => item.hash)).size === seeds.length)
}

{ // Full gas down the straight: one axle, no gears, wing, stagger, power
  const drive = core.start(), rows = [], follow = lane({ t: 8.5, speed: car => car.turn ? 17 : 90, lock })
  let before = null
  run(drive, follow, 45, (car, frame) => {
    const { wheels, engineRpm } = frame.car
    if (before) rows.push({ car, spin: turnGap(car.heading, before.heading) * 120, rl: { ...wheels[2] }, rr: { ...wheels[3] }, rpm: engineRpm, gas: frame.car.throttle })
    before = car
  })
  const fastest = Math.max(...rows.map(row => row.car.speed))
  result.info('AC-1.2', 'fastest on the straight', `${fastest.toFixed(1)} m/s`)
  const apart = Math.max(...rows.map(row => Math.abs(row.rl.spinSpeed - row.rr.spinSpeed)))
  result.check('AC-1.2', 'both rear wheels always turn at one speed', apart < 0.01, `most apart ${apart.toFixed(4)} rad/s`)
  const idle = Math.min(...rows.map(row => row.rpm)), geared = rows.filter(row => row.rpm > idle * 1.6 && row.rr.spinSpeed > 5).map(row => row.rpm / row.rr.spinSpeed)
  // The engine and the axle may be a step apart while the tires spin up, so the outer 2% each way is left out. A second gear would be far outside.
  const inner = geared.toSorted((a, b) => a - b).slice(Math.floor(geared.length * 0.02), Math.ceil(geared.length * 0.98))
  const spread = inner.length ? (inner.at(-1) - inner[0]) / middle(geared) : 1
  result.check('AC-1.2', 'no gears: engine speed over axle speed never changes', spread < 0.05, `ratio ${middle(geared)?.toFixed(3)}, spread ${(spread * 100).toFixed(1)}%, top ${Math.round(Math.max(...rows.map(row => row.rpm)))} rpm`)
  const straight = rows.filter(row => row.car.turn === 0 && Math.abs(row.car.slide) < 0.06)
  // Rolling radius from the slip each rear tire reports: slip is axle speed times radius against the ground speed at that tire.
  const radius = (tire, x) => middle(straight.filter(row => row.gas > 0.5 && row.car.speed > 8 && tire(row).slip > 2).map(row => {
    const ground = row.car.speed * Math.cos(row.car.slide) - row.spin * x, across = -row.car.speed * Math.sin(row.car.slide) + row.spin * 1.1
    return (ground + Math.sqrt(Math.max(0, tire(row).slip ** 2 - across ** 2))) / row.rr.spinSpeed
  }))
  const left = radius(row => row.rl, 0.73), right = radius(row => row.rr, -0.855), inches = 2 * Math.PI * (right - left) / 0.0254
  result.check('AC-1.2', '11 inches of stagger, from how fast each rear tire slips', Math.abs(inches - 11) < 1.5, `${inches?.toFixed(1)} in; radius ${left?.toFixed(3)} and ${right?.toFixed(3)} m`)
  const gains = rows.slice(30).map((row, i) => 0.5 * MASS * (row.car.speed ** 2 - rows[i].car.speed ** 2) / 0.25)
  result.check('AC-1.2', 'never gains speed faster than 900 hp could give', Math.max(...gains) < POWER * 1.05, `most ${(Math.max(...gains) / 1000).toFixed(0)} kW of ${POWER / 1000} kW`)
  result.look('AC-1.2', 'about 900 hp: tires slip long before full power, so running can only show the upper limit. The Reviewer reads the number', '')
}

{ // Wing load at three speeds, read only within 6 m of x = 0 on the front straight. Elsewhere the changing banking adds load of its own.
  const pass = target => {
    const drive = core.start(), near = []
    let gone = 0, last = read(drive.frame).s, inside = false, passes = 0
    run(drive, lane({ t: 8.5, speed: car => car.turn ? Math.min(target, 17) : target, lock }), 110, (car, frame) => {
      gone += ahead(last, car.s); last = car.s
      const here = gone > 150 && car.z > 0 && Math.abs(car.x) < 6 // not the first time past, just after the start
      if (here && Math.abs(car.slide) < 0.15) near.push({ speed: car.speed, load: loads(frame) })
      if (inside && !here) passes++
      inside = here
      return passes === 3
    })
    return near.length ? { speed: mean(near.map(row => row.speed)), newtons: mean(near.map(row => row.load)) - MASS * G, passes } : null
  }
  const extra = [12, 20, 90].map(pass), [slow, medium, fast] = extra
  const got = extra.map(item => item ? `${item.speed.toFixed(1)} m/s +${item.newtons.toFixed(0)} N (${item.passes} passes)` : 'never got there').join(', ')
  // Too close together, the three speeds would say nothing about how the load grows.
  if (extra.every(Boolean) && medium.speed > slow.speed + 4 && fast.speed > medium.speed + 4) result.check('AC-1.2', 'wing load grows with speed: more at each step, and faster than the speed itself', slow.newtons > 0 && slow.newtons < medium.newtons && medium.newtons < fast.newtons && fast.newtons / slow.newtons > 1.2 * fast.speed / slow.speed, got)
  else result.look('AC-1.2', 'wing load not measured: my driver did not pass x = 0 at three speeds far enough apart', got)
}

/** Drives a lap at a set speed, then hands over at a place on the lap. Repeats exactly each time it is called. */
function handOver({ speed, at, t = 8.5, help, corner = 14 }) {
  const drive = core.start(help === undefined ? {} : { steeringHelp: 1 }), gas = [] // full help on the way there, the asked help for the last second
  const follow = lane({ t, speed: car => ahead(car.s, at) > 0 && ahead(car.s, at) < 60 ? speed : corner, lock })
  let gone = 0, last = read(drive.frame).s, there = false
  const car = run(drive, follow, 120, (now, frame) => {
    gone += ahead(last, now.s); last = now.s
    gas.push(frame.car.throttle)
    return there = gone > 150 && Math.abs(ahead(now.s, at)) < 1
  })
  if (help === undefined) return { drive, car, there, gas: mean(gas.slice(-60)) }
  drive.setHelp(help)
  return { drive, car: run(drive, lane({ t, speed, lock }), 1), there, gas: null }
}

{ // AC-1.3 lift and turn in
  const rows = []
  for (const speed of [16, 20, 24]) for (const steer of [0.5, 1]) {
    const peak = lift => {
      const { drive, car, there, gas } = handOver({ speed, at: 24 })
      let most = 0
      run(drive, () => ({ steer, gas: lift ? 0 : gas }), 1.2, now => { most = Math.max(most, now.slide) })
      return { most, from: car.speed, there, gas }
    }
    const steady = peak(false), lifted = peak(true)
    rows.push({ speed: +steady.from.toFixed(1), steer, gas: +steady.gas.toFixed(2), steady: degrees(steady.most), lifted: degrees(lifted.most), ok: steady.there && lifted.there })
  }
  const more = rows.map(row => row.lifted - row.steady)
  result.check('AC-1.3', 'the back steps out further on a lift in at least 5 of 6 tries, by 2 degrees or more in the middle one', rows.every(row => row.ok) && more.filter(value => value > 0).length >= 5 && middle(more) >= 2, rows)
}

{ // AC-1.4 the gas steers. The steering is held still so only the gas can make the difference.
  const rows = []
  const source = () => slider({ lock, t: 7.5, angle: 0.45, corner: 19.5, straight: 22, hold: 2.5, calm: 0.17 })
  for (const own of [true, false]) { // my own slide first, the game's test driver if mine can't hold this car
    if (rows.length >= 4) break
    for (let moment = 1; moment <= 8; moment++) {
      const play = change => {
        const drive = core.start(), driver = own ? source() : null, tester = own ? null : core.testDriver()
        let steer = 0, gas = [], slides = [], seen = 0, inside = false
        const watch = (car, frame) => {
          slides.push(car.slide); gas.push(frame.car.throttle)
          if (car.through > 0.35 && car.through < 0.7) {
            const recent = slides.slice(-36)
            if (!inside && Math.min(...recent) > 0.14 && Math.max(...recent) - Math.min(...recent) < 0.06) { inside = true; seen++ }
          } else inside = false
          return seen === moment
        }
        if (own) run(drive, frame => { const controls = driver(frame); steer = controls.steer; return controls }, 70, watch)
        else {
          for (let i = 0; i < 70 * 120; i++) { const frame = tester.step(drive); if (watch(read(frame), frame)) break }
          steer = drive.frame.car.steer / lock
        }
        if (seen < moment) return null
        const base = mean(gas.slice(-36)), from = slides.at(-1), after = []
        run(drive, () => ({ steer, gas: Math.min(1, Math.max(0, base + change)) }), 0.5, car => { after.push(car.slide) })
        return { from, base, end: after.at(-1), most: Math.max(...after) }
      }
      const same = play(0)
      if (!same) break
      const up = play(0.3), down = play(-same.base / 2) // half the gas: a full lift is AC-1.3's business
      rows.push({ driver: own ? 'mine' : 'game', slide: degrees(same.from), gas: +same.base.toFixed(2), same: degrees(same.end), more: degrees(up.end), less: degrees(down.end) })
    }
  }
  const share = test => rows.filter(test).length / Math.max(1, rows.length)
  result.check('AC-1.4', 'found at least four steady slides to test', rows.length >= 4, rows.length)
  result.check('AC-1.4', 'more gas gives a bigger slide half a second later than the same gas', share(row => row.more > row.same + 0.5) >= 0.8, rows)
  result.check('AC-1.4', 'less gas gives a smaller one', share(row => row.less < row.same - 0.5) >= 0.8)
  result.info('AC-1.4', 'read word for word: slide grows from where it was on more gas, shrinks on less', `${rows.filter(row => row.more > row.slide).length} and ${rows.filter(row => row.less < row.slide).length} of ${rows.length}`)
}

{ // AC-1.6 grip slow and fast, both on the slick middle of a straight
  /** Gets up to a speed on a straight, out wide, going straight. */
  const upTo = speed => {
    const drive = core.start(), follow = lane({ t: 12, speed: speed < 20 ? speed : car => car.turn ? 20 : 95, lock })
    let gone = 0, last = read(drive.frame).s, fastest = 0, there = false
    const car = run(drive, follow, 60, now => {
      gone += ahead(last, now.s); last = now.s
      if (now.turn === 0) fastest = Math.max(fastest, now.speed)
      return there = gone > 60 && now.turn === 0 && now.t > 10 && Math.abs(now.slide) < 0.08 && now.speed > speed - 0.3 && now.speed < speed + 1
    })
    return { drive, car, there, fastest }
  }
  const grip = speed => {
    let best = { grip: 0 }
    for (const steer of [0.1, 0.2, 0.35, 0.5, 0.75, 1]) {
      const { drive, car } = upTo(speed), course = []
      run(drive, () => ({ steer, gas: 0.15 }), 1.6, (now, frame) => {
        if (!frame.car.wheels.every(wheel => wheel.surface === 'slick') || now.speed < 4) return true
        course.push({ course: now.course, speed: now.speed })
      })
      for (let i = 24; i < course.length; i++) {
        const force = turnGap(course[i].course, course[i - 24].course) / 0.2 * mean([course[i].speed, course[i - 24].speed])
        if (force > best.grip) best = { grip: force, steer, from: +car.speed.toFixed(1), at: +course[i].speed.toFixed(1) }
      }
    }
    return best
  }
  // The AC asks for 40 m/s, or the game's test driver's top speed if the car can't reach 40 on this track.
  const top = (() => {
    const drive = core.start(), driver = core.testDriver()
    let fastest = 0
    for (let i = 0; i < 75 * 120; i++) fastest = Math.max(fastest, read(driver.step(drive)).speed)
    return fastest
  })()
  result.info('AC-1.6', "the test driver's top speed", `${top.toFixed(1)} m/s`)
  const reached = upTo(40), wanted = reached.there ? 40 : Math.min(40, top), speed = Math.min(wanted, reached.there ? 40 : reached.fastest - 1)
  const slow = grip(12), fast = grip(speed), times = fast.grip / slow.grip
  const got = { 'asked for': +wanted.toFixed(1), times: +times.toFixed(2), slow: `${(slow.grip / G).toFixed(2)} g`, fast: `${(fast.grip / G).toFixed(2)} g`, details: [slow, fast] }
  // If my driver can't reach the speed asked for, passing at a lower speed is harder, so it still counts.
  if (speed === wanted || times >= 1.3) result.check('AC-1.6', `corners at least 1.3 times harder at ${speed.toFixed(1)} m/s than at 12 m/s`, slow.grip > 0 && times >= 1.3, got)
  else result.look('AC-1.6', `my driver only reached ${reached.fastest.toFixed(1)} m/s, and grip there is not yet 1.3 times. Measure again at ${wanted.toFixed(1)} another way`, got)
}

{ // AC-1.7 too much gas while slow
  const tryIt = ({ speed, at, controls, help }) => {
    const { drive, car, there } = handOver({ speed, at, help })
    const watch = spinWatch()
    let most = 0
    const before = car.speed
    let when = null
    run(drive, controls(drive), 4, (now, frame, i) => { most = Math.max(most, Math.abs(now.slide)); if (watch(now)) { when = +(i / 120).toFixed(1); return true } })
    return { from: +before.toFixed(1), where: at < 42 ? 'straight' : 'turn', spun: when !== null, after: when, most: degrees(most), there }
  }
  const full = side => () => () => ({ steer: side, gas: 1 }), keys = () => () => ({ left: true, up: true })
  const rows = [3, 5.5, 7.8].flatMap(speed => [5, 100].flatMap(at => [{ speed, at, controls: full(1) }, { speed, at, controls: keys }])).map(tryIt)
  result.check('AC-1.7', 'default settings: full gas and full left steering from 8 m/s or less always spins it, analog and keys', rows.every(row => row.there && row.spun), rows)
  result.info('AC-1.7', 'the same with full right steering', [3, 7.8].map(speed => tryIt({ speed, at: 5, controls: full(-1) })))
  const held = [5.5, 7.8].map(speed => tryIt({ speed, at: 100, help: 0, controls: drive => { const steer = drive.frame.car.steer / lock; return () => ({ steer, gas: 1 }) } }))
  result.check('AC-1.7', 'steering help 0: full gas spins it with only the steering that was holding the turn', held.every(row => row.there && row.spun), held)
}

{ // AC-1.9 steering help changes the driving, at once
  const follow = (help, later) => {
    const drive = core.start({ steeringHelp: help }), driver = wild(5), path = []
    run(drive, driver, 12, (car, frame, i) => { if (later !== undefined && i === 480) drive.setHelp(later); path.push([car.x, car.z, car.heading]) })
    return path
  }
  const gap = (a, b, step) => Math.hypot(a[step][0] - b[step][0], a[step][1] - b[step][1]) + Math.abs(turnGap(a[step][2], b[step][2]))
  const [none, half, all] = [0, 0.5, 1].map(help => follow(help))
  result.check('AC-1.9', '0, 50 and 100% help drive differently on the same inputs', gap(none, half, 1439) > 0.5 && gap(half, all, 1439) > 0.5, [gap(none, half, 1439), gap(half, all, 1439)].map(value => +value.toFixed(1)))
  const changed = follow(1, 0)
  result.check('AC-1.9', 'changing it while driving works at once', gap(all, changed, 470) === 0 && gap(all, changed, 480 + 60) > 0.01, `${gap(all, changed, 540).toFixed(3)} apart after half a second`)
}

{ // AC-1.11 the three grips feel different: how hard it can turn at one speed, by lane
  const rows = [['tacky', 5.2], ['slick', 12.4], ['loose', 16]].map(([name, t]) => {
    let best = 0
    for (const steer of [0.3, 0.5, 0.75, 1]) {
      const { drive, there } = handOver({ speed: 14, at: 2, t })
      if (!there) continue
      const course = []
      run(drive, () => ({ steer, gas: 0.1 }), 1.2, (now, frame) => { if (!frame.car.wheels.every(wheel => wheel.surface === name)) return course.length > 0; course.push({ course: now.course, speed: now.speed }) })
      for (let i = 24; i < course.length; i++) best = Math.max(best, turnGap(course[i].course, course[i - 24].course) / 0.2 * course[i].speed / G)
    }
    return { name, grip: +best.toFixed(2) }
  })
  const [tacky, slick, loose] = rows.map(row => row.grip)
  result.check('AC-1.11', 'most grip at the bottom, less in the middle, and the loose dirt is different again', tacky > slick * 1.05 && Math.min(tacky, slick, loose) > 0 && Math.abs(loose / slick - 1) > 0.03 && loose < tacky, rows)
}
result.save({ lock })
