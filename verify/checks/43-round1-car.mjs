// Round 1, the car itself: AC-1.46, 1.47 and 1.48, on both models and src/core. Light, no browser.
// node 43-round1-car.mjs --clone=<dir> [--file=<glb>] [--out=<dir>]   Pivots, width, the wing's angle and Part A's sizes are in 02-car-parts.mjs.
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { HUBS, args, report } from './lib.mjs'
import { loadCore } from './core.mjs'
import { fullLock, keySlider, read, run, toward, wild } from './drivers.mjs'
import { hit, measurePart, readModel, shells, span } from './model.mjs'

const options = args()
if (!options.file) { // both models, High and Low, each with its own report
  const codes = ['car.glb', 'car-low.glb'].map(name => spawnSync(process.execPath,
    [import.meta.filename, ...process.argv.slice(2), `--file=${path.join(options.clone, 'public/models', name)}`], { stdio: 'inherit' }).status)
  process.exit(codes.some(Boolean) ? 1 : 0)
}
const low = options.file.includes('low'), result = report(`43-round1-${path.basename(options.file, '.glb')}`, options)
const document = await readModel(path.resolve(options.file)), core = await loadCore(options), lock = fullLock(core)
const { carConfig } = await import(pathToFileURL(path.resolve(options.clone, 'config/car.ts')).href)
const FULL_STEERING = 0.75 // radians, the Lead's ruling on task #3
const round = (value, digits = 3) => +value.toFixed(digits)

// ---------- What the drive uses ----------
const pairs = { front: new Map(), rear: new Map() }
const note = ({ car: { wheels } }) => { for (const [end, a, b] of [['front', 0, 1], ['rear', 2, 3]]) { const pair = [wheels[a].travel, wheels[b].travel].map(value => Math.round(value * 100) / 100); pairs[end].set(pair.join(), pair) } }
{ const drive = core.start(), driver = core.testDriver(); for (let i = 0; i < 45 * 120; i++) note(driver.step(drive)) }
run(core.start({ steeringHelp: 0.8 }), keySlider({ t: 9, angle: 0.4, corner: 22, push: 1.6, early: 0.6, lock }), 45, (_, frame) => note(frame))
for (const seed of [1, 2, 3, 5]) run(core.start({ seed }), wild(seed), 40, (_, frame) => note(frame))
const ranges = Object.fromEntries(Object.entries(pairs).map(([end, map]) => [end, [0, 1].map(i => span([...map.values()].map(pair => pair[i])))]))
result.info('AC-1.46', 'wheel travel in 4 minutes of laps, slides and wall hits, metres, left and right', ranges)

// ---------- A spinning tire against still parts ----------
/** The tire's outline as it spins: short lines of [across, out from the hub], and how far out it is at each place across. */
function spinning(corner) {
  const hub = HUBS[corner], tire = measurePart(document, `tire_${corner}`), own = tire.middle[0] // its own place in the model
  const lines = new Map()
  for (const face of tire.faces) {
    const flat = face.map(point => [point[0] - own, Math.hypot(point[1] - hub[1], point[2] - hub[2])])
    for (const [i, k] of [[0, 1], [1, 2], [2, 0]]) lines.set([flat[i], flat[k]].map(point => point.map(value => Math.round(value * 500)).join()).sort().join(), [flat[i], flat[k]])
  }
  const list = [...lines.values()], half = tire.size[0] / 2
  const inner = Math.min(...list.flat().map(point => point[1]))
  const outAt = x => list.reduce((most, [a, b]) => {
    if ((a[0] - x) * (b[0] - x) > 0) return most
    return Math.max(most, a[0] === b[0] ? Math.max(a[1], b[1]) : a[1] + (x - a[0]) / (b[0] - a[0]) * (b[1] - a[1]))
  }, 0)
  const outs = Array.from({ length: 101 }, (_, i) => outAt((i / 50 - 1) * half * 0.999))
  const measure = (x, r) => {
    if (Math.abs(x) < half && r > inner && r < outs[Math.round((x / half + 1) * 50)]) return 0
    let best = Infinity
    for (const [a, b] of list) {
      const dx = b[0] - a[0], dr = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (r - a[1]) * dr) / (dx * dx + dr * dr || 1)))
      best = Math.min(best, Math.hypot(a[0] + t * dx - x, a[1] + t * dr - r))
    }
    return best
  }
  // Worked out once for every 2 mm square, when first needed. Good to about 2 mm.
  const table = new Map()
  return { place: [own, hub[1], hub[2]], half, radius: tire.size[1] / 2, clear(x, r) {
    const i = Math.round(x * 500), k = Math.round(r * 500), key = i * 4096 + k
    let value = table.get(key)
    if (value === undefined) table.set(key, value = measure(i / 500, k / 500))
    return value
  } }
}
/** Points all over a part, 8 mm apart or less, that could come near the tire. */
function skin(name, tire, reach) {
  const out = []
  const far = p => Math.abs(p[0] - tire.place[0]) > tire.half + reach || Math.hypot(p[1] - tire.place[1], p[2] - tire.place[2]) > tire.radius + reach
  const walk = ([a, b, c]) => {
    const sides = [[a, b], [b, c], [c, a]].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])), longest = Math.max(...sides)
    const center = [0, 1, 2].map(i => (a[i] + b[i] + c[i]) / 3)
    if (Math.abs(center[0] - tire.place[0]) > tire.half + reach + longest || Math.hypot(center[1] - tire.place[1], center[2] - tire.place[2]) > tire.radius + reach + longest) return
    if (longest <= 0.008) { if (!far(center)) out.push(center); for (const p of [a, b, c]) if (!far(p)) out.push(p); return }
    const i = sides.indexOf(longest), [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][i], half = [0, 1, 2].map(k => (p[k] + q[k]) / 2)
    walk([p, half, r]); walk([half, q, r])
  }
  measurePart(document, name).faces.forEach(walk)
  return [...new Map(out.map(point => [point.map(value => Math.round(value * 333)).join(), point])).values()]
}
/** Smallest gap between the spinning tire and these points, with the wheel moved up, tipped sideways and steered. */
function gap(tire, points, { up = 0, tip = 0, steer = 0 } = {}) {
  let best = { gap: Infinity }
  const [ct, st, cs, ss] = [Math.cos(tip), Math.sin(tip), Math.cos(steer), Math.sin(steer)]
  for (const point of points) {
    const x = point[0] - tire.place[0], y = point[1] - tire.place[1] - up, z = point[2] - tire.place[2]
    const x1 = x * cs - z * ss, z1 = x * ss + z * cs // back out of the steering, then out of the tip
    const x2 = x1 * ct + y * st, y2 = y * ct - x1 * st, r = Math.hypot(y2, z1)
    if (Math.abs(x2) > tire.half + Math.min(best.gap, 0.2) || r > tire.radius + Math.min(best.gap, 0.2)) continue
    const now = tire.clear(x2, r)
    if (now < best.gap) best = { gap: now, at: point.map(value => round(value, 2)) }
  }
  return best
}

{ // AC-1.46
  const tire = spinning('rl'), still = ['frame', 'panel_left', 'nerf_left', 'wing_top', 'bumper_rear', 'hood', 'driver']
  const rl = carConfig.wheels[2], rr = carConfig.wheels[3]
  result.check('AC-1.46', 'simulation: left rear hub at +0.65, right rear at -0.855', rl.x === 0.65 && rr.x === -0.855, { left: rl.x, right: rr.x })
  // Standing on the flat infield, the four loads balance around the center of weight. That gives the place the simulation really uses.
  const drive = core.start()
  run(drive, toward({ x: 0, z: 5, speed: 6, lock }), 12, car => Math.hypot(car.x, car.z - 5) < 2)
  run(drive, () => ({ brake: 0.5 }), 5)
  const { wheels } = drive.frame.car, total = wheels.reduce((sum, wheel) => sum + wheel.load, 0), others = [0, 1, 3].reduce((sum, i) => sum + wheels[i].load * carConfig.wheels[i].x, 0)
  result.info('AC-1.46', 'left rear hub worked out from the four loads, standing on the infield', { x: round((carConfig.body.center.x * total - others) / wheels[2].load, 3), speed: round(read(drive.frame).speed, 2), up: round(read(drive.frame).up, 4) })
  const parts = still.map(name => ({ name, points: skin(name, tire, 0.2) })).filter(part => part.points.length)
  const rest = [...parts, { name: 'axle_rear', points: skin('axle_rear', tire, 0.03) }].map(part => ({ part: part.name, ...gap(tire, part.points) })).filter(row => Number.isFinite(row.gap)).sort((a, b) => a.gap - b.gap)
  result.check('AC-1.46', 'at rest the left rear tire clears every other part by 1 cm or more', rest.length > 0 && rest[0].gap >= 0.01, rest.map(row => `${row.part} ${round(row.gap)} m at ${row.at}`))
  const moving = parts.map(part => {
    let worst = { gap: Infinity }
    for (const [left, right] of pairs.rear.values()) for (const tip of [0, Math.atan2(left - right, HUBS.rl[0] - HUBS.rr[0])]) { const now = gap(tire, part.points, { up: left, tip }); if (now.gap < worst.gap) worst = { ...now, travel: [left, right] } }
    return { part: part.name, ...worst }
  }).filter(row => Number.isFinite(row.gap)).sort((a, b) => a.gap - b.gap)
  result.check('AC-1.46', 'it touches nothing through the travel the drive uses', moving.length > 0 && moving[0].gap > 0.001, moving.map(row => `${row.part} ${round(row.gap)} m at ${row.at}, travel ${row.travel}`))

  if (!low) {
    // The old place in the files. Lines that also say 0.65 tell the story of the move.
    const files = execFileSync('git', ['-C', path.resolve(options.clone), 'ls-files', 'config', 'src', 'tools', 'tests', 'verify/checks', 'docs/CAR-CONTRACT.md', 'docs/REAL-CAR-SPECS.md'], { encoding: 'utf8' }).split('\n').filter(name => /\.(ts|mjs|js|py|md|css)$/.test(name) && !name.endsWith('43-round1-car.mjs'))
    const lines = files.flatMap(name => fs.readFileSync(path.join(options.clone, name), 'utf8').split('\n').map((text, i) => ({ at: `${name}:${i + 1}`, text: text.trim() })))
    const old = lines.filter(({ text }) => /(?<![\d.])0\.73(?!\d)|1\.585(?!\d)|(?<![\d.])1\.98(?!\d)/.test(text) && !text.includes('0.65'))
    const owner = /CAR-CONTRACT|REAL-CAR-SPECS|config\/car\.ts|car\/base\.py|race\/dirt\.ts|track\/roost\.ts|checks\/(lib|30-physics|02-car-parts|selftest\/core\/index)\.mjs/
    result.check('AC-1.46', 'none of the files the owner named still has 0.73, 1.585 or 1.98', !old.some(line => owner.test(line.at)), old.filter(line => owner.test(line.at)))
    result.look('AC-1.46', 'the same numbers anywhere else, and every 0.92: is one of them the old place?', [...old.filter(line => !owner.test(line.at)), ...lines.filter(({ text }) => /(?<![\d.])0\.92(?!\d)|(?<![\d.])\.73(?!\d)/.test(text))].map(line => `${line.at} ${line.text.slice(0, 110)}`))
  }
}

{ // AC-1.47: looking from the frame straight at the back of the wheel
  const wheel = measurePart(document, 'wheel_rl'), [, y, z] = HUBS.rl, back = wheel.min[0]
  const rings = [0.05, 0.07, 0.09, 0.11, 0.13, 0.15, 0.165].map(radius => {
    const depths = Array.from({ length: 48 }, (_, i) => { const a = i * Math.PI / 24 + 0.01; return wheel.faces.reduce((best, face) => { const at = hit([back - 0.1, y + radius * Math.cos(a), z + radius * Math.sin(a)], [1, 0, 0], face); return at !== null && at > 0 && at < best ? at : best }, Infinity) - 0.1 })
    return { radius, closed: depths.filter(depth => depth < 0.06).length / 48, from: round(Math.min(...depths)), to: round(Math.max(...depths)) }
  })
  result.check('AC-1.47', 'the back of the left rear wheel is closed: something solid within 6 cm of its back edge, all over from 5 to 16.5 cm out', rings.every(ring => ring.closed === 1), rings.map(ring => `${ring.radius} m: ${Math.round(ring.closed * 100)}%, ${ring.from} to ${ring.to} m deep`))
  result.check('AC-1.47', 'and it is round: each ring lies at one depth, within 1 cm', rings.every(ring => ring.to - ring.from <= 0.01))
  const discs = shells(wheel.faces).filter(piece => [1, 2].every(axis => piece.box[axis][1] - piece.box[axis][0] > 0.3) && piece.box[0][1] - piece.box[0][0] < 0.06)
  result.look('AC-1.47', 'thin: wide flat pieces of wheel_rl, by how deep they are and where', discs.map(piece => `${round(piece.box[0][1] - piece.box[0][0])} m deep, ${round(piece.box[1][1] - piece.box[1][0], 2)} m across, at x ${round(piece.box[0][0], 2)}`))
}

{ // AC-1.48
  const wing = measurePart(document, 'wing_front')
  for (const corner of ['fl', 'fr']) {
    const tire = spinning(corner), points = skin('wing_front', tire, 0.2), side = corner === 'fl' ? 0 : 1
    const least = list => {
      let worst = { gap: Infinity }
      for (let i = -6; i <= 6; i++) for (const pair of list) {
        const steer = i / 6 * FULL_STEERING
        // The game draws the wheel upright; a real one would tip with the axle. The closer of the two counts.
        for (const tip of [0, Math.atan2(pair[0] - pair[1], 1.32)]) { const now = gap(tire, points, { up: pair[side], tip, steer }); if (now.gap < worst.gap) worst = { ...now, gap: round(now.gap), steer: round(steer, 2), travel: pair } }
      }
      return worst.gap === Infinity ? { gap: Infinity, note: 'never within 0.2 m' } : worst
    }
    const ups = [0, 0.05, 0.09, 0.13], allowed = least(ups.flatMap(a => ups.map(b => [a, b])))
    // 0.13 m is the Lead's ruling (PLAN.md, assumption 15). Harder landings are a known limit, so they are only reported.
    result.info('AC-1.48', `tire_${corner} standing still, at any steering`, least([[0, 0]]))
    result.check('AC-1.48', `the nose wing clears tire_${corner} at any steering up to 0.75 rad either way, with either wheel up by as much as 0.13 m`, allowed.gap > 0.001, allowed)
    const hard = [...new Map([...pairs.front.values()].filter(pair => pair[side] > 0.13).map(pair => [pair[side], pair])).values()]
    if (hard.length) result.info('AC-1.48', `tire_${corner} in harder landings than that`, least(hard))
  }
  // The driver's eyes, where the helmet camera sits, and how far away the wing hides the clay in each direction. Edges count, not only corner
  // points: a point on an edge hides the clay behind it. Assumption 15, with the numbers of 6cbd945: 6.9 m for the wing, 8.9 m in two strips,
  // 15 to 17 degrees to each side in whole degrees, behind the edges of its side boards. 10, 37 and 44 give the pictures.
  const eye = [0, 1.225, -0.475], WING = 6.95, BOARDS = 8.95, inStrip = angle => Math.abs(angle) >= 14.5 && Math.abs(angle) < 17.5, far = { wing: 0, boards: 0 }, strip = []
  for (const face of wing.faces) for (let i = 0; i < 3; i++) for (let k = 0; k <= 200; k++) {
    const [x, y, z] = face[i].map((value, axis) => value + (face[(i + 1) % 3][axis] - value) * k / 200), drop = eye[1] - y
    const hides = drop > 0 ? eye[1] * Math.hypot(x - eye[0], z - eye[2]) / drop : Infinity, angle = Math.atan2(x - eye[0], z - eye[2]) * 180 / Math.PI, where = inStrip(angle) ? 'boards' : 'wing'
    far[where] = Math.max(far[where], hides)
    if (hides > WING) strip.push(Math.abs(angle))
  }
  const got = `wing ${round(far.wing, 2)} m, boards ${round(far.boards, 2)} m, past ${WING} m ${strip.length ? `only from ${round(Math.min(...strip), 1)} to ${round(Math.max(...strip), 1)} degrees to each side` : 'nowhere'}`
  result.check('AC-1.48', 'from the driver\'s eyes the nose wing hides clay out to 6.9 m at most, and 8.9 m in the two strips behind its side boards', far.wing <= WING && far.boards <= BOARDS, got)
  const WINGS = '{"airDensity":1.2,"top":{"at":{"x":0,"y":1.75,"z":-0.5},"down":3.7,"drag":1.15,"side":2.2},"front":{"at":{"x":0,"y":0.75,"z":1.3},"down":0.75,"drag":0.2,"side":0.3},"bodyDrag":0.75}'
  result.check('AC-1.48', 'the simulation\'s wing numbers are the ones of 257ab01. 30 measures the load they give', JSON.stringify(carConfig.wings) === WINGS, JSON.stringify(carConfig.wings) === WINGS ? 'same' : carConfig.wings)
}
result.save()
