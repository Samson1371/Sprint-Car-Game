// AC-1.10, 1.11 (which grip is read where), 1.12 and 1.13 on src/core in plain Node, against the drawn track and car.
// node 31-ground-wall.mjs --clone=<dir> [--core=<folder>] [--only=ground|wall|rub|brush|hard|solids|reset] [--speed=26 for one rub] [--out=<dir>]   The parts can run side by side.
import path from 'node:path'
import { HUBS, args, report } from './lib.mjs'
import { loadCore } from './core.mjs'
import { DEGREES, fullLock, knockWatch, lane, leave, noseAgainst, nosedIn, read, reports, run, toward, turned } from './drivers.mjs'
import { LAP, SOLIDS, ahead, carShape, locate, place, readTrack, turnGap } from './track.mjs'

const options = args(), wanted = part => !options.only || options.only === part
const result = report(options.only ? `31-ground-wall-${options.only}` : '31-ground-wall', options)
const models = path.join(options.models ?? path.join(options.clone, 'public/models'))
const core = await loadCore(options), lock = fullLock(core)
const track = await readTrack(path.join(models, 'track.glb')), shape = await carShape(path.join(models, 'car.glb'))
const corners = Object.values(HUBS), nose = Math.max(...shape.map(point => point[2]))
/** Where a point of the car is in the world. */
const placed = (frame, point) => { const at = turned(frame.car.rotation, point), { x, y, z } = frame.car.position; return [at[0] + x, at[1] + y, at[2] + z] }
const share = (list, part) => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))]

/** Gap between the drawn car and the drawn wall: the point of the car furthest out, where the wall is tall enough to meet it. */
const gapTo = frame => {
  let least = Infinity
  for (const point of shape) {
    const [x, y, z] = placed(frame, point), spot = locate(x, z)
    if (spot.t < 14 || y > track.wallTop(spot.s)) continue
    const wall = track.wallAt(spot.s)
    if (wall !== null) least = Math.min(least, wall - spot.t)
  }
  return least
}
const allKnocks = []
const judgeKnocks = () => result.check('AC-1.37', 'every knock against the wall shows as a hit or a scrape in the race state', allKnocks.length > 0 && allKnocks.every(knock => knock.seen), { knocks: allKnocks.length, silent: allKnocks.filter(knock => !knock.seen).length, such: allKnocks.filter(knock => !knock.seen).slice(0, 6).map(({ s, stopped, speed }) => `s ${s}: ${stopped} m/s stopped, at ${speed} m/s`) })

if (wanted('ground')) {
  const gaps = [], bySurface = {}, worst = []
  const expected = t => t < -2 ? 'infield' : t > 0.6 && t < 4.9 ? 'tacky' : t > 6.1 && t < 12.4 ? 'slick' : t > 13.6 && t < 16.9 ? 'loose' : null // the contract blends over about 1 m
  for (const t of [1.8, 3.5, 5.5, 7.5, 9.5, 11.5, 13.2, 14.7, 15.7]) {
    const drive = core.start(), follow = lane({ t, speed: 9, lock })
    let gone = 0, last = read(drive.frame).s
    run(drive, follow, 75, (car, frame, i) => {
      gone += ahead(last, car.s); last = car.s
      if (gone > 25 && i % 6 === 0) for (const [n, [x, y, z]] of corners.entries()) {
        const wheel = frame.car.wheels[n]
        // The middle of the tire's foot: down from the hub, which has moved up toward the body by its travel.
        const foot = placed(frame, [x, wheel.travel, z]), ground = track.height(foot[0], foot[2])
        if (ground === null) continue
        const up = track.normal(foot[0], foot[2]), gap = (foot[1] - ground) * up[1], spot = locate(foot[0], foot[2])
        if (wheel.onGround) { gaps.push(Math.abs(gap)); worst.push({ cm: +(gap * 100).toFixed(1), wheel: n, s: Math.round(spot.s), t: +spot.t.toFixed(1) }) }
        const want = expected(spot.t)
        if (want) { bySurface[want] ??= { right: 0, wrong: 0, saw: new Set() }; bySurface[want][wheel.surface === want ? 'right' : 'wrong']++; bySurface[want].saw.add(wheel.surface) }
      }
      return gone > LAP + 25
    })
    result.info('AC-1.10', `drove a lap at t ${t}`, `${gone.toFixed(0)} m`)
    if (gone < LAP) result.check('AC-1.10', `my slow driver gets round at t ${t}`, false, `${gone.toFixed(0)} m`)
  }
  worst.sort((a, b) => Math.abs(b.cm) - Math.abs(a.cm))
  result.check('AC-1.10', 'every tire touching the ground is within 3 cm of the drawn clay, 99% of the time', gaps.length > 1000 && share(gaps, 0.99) <= 0.03, `middle ${(share(gaps, 0.5) * 100).toFixed(1)} cm, 99% ${(share(gaps, 0.99) * 100).toFixed(1)} cm, ${gaps.length} readings`)
  result.look('AC-1.10', 'the worst places', worst.slice(0, 6))
  // Off the clay, onto the grass, to read the fourth surface.
  const drive = core.start()
  let grass = new Set()
  run(drive, toward({ x: 0, z: 8, speed: 7, lock }), 8, (car, frame) => { if (car.t < -4) frame.car.wheels.forEach(wheel => grass.add(wheel.surface)) })
  for (const name of ['tacky', 'slick', 'loose']) result.check('AC-1.11', `each wheel reads ${name} where the track is ${name}`, bySurface[name]?.right > 200 && bySurface[name].wrong / bySurface[name].right < 0.01, bySurface[name] && { right: bySurface[name].right, wrong: bySurface[name].wrong })
  result.check('AC-1.11', 'and infield on the grass', grass.size === 1 && grass.has('infield'), [...grass])
}

if (wanted('wall')) {
  const rows = []
  for (let n = 0; n < 24; n++) { // all the way round, leaning on the wall
    const at = n * LAP / 24, drive = core.start(), follow = lane({ t: 13, speed: 12, lock })
    let gone = 0, last = read(drive.frame).s
    run(drive, follow, 60, car => { gone += ahead(last, car.s); last = car.s; return gone > 20 && Math.abs(ahead(car.s, at)) < 1 })
    let deepest = Infinity, met = null, high = 0, low = 0
    const beside = [], fading = []
    const knock = knockWatch()
    let scraped = 0
    run(drive, frame => { const car = read(frame), aim = place(car.s + 8, car.turn ? 18.6 : 17.8); return toward({ x: aim.x, z: aim.z, speed: 9, lock })(frame) }, 5, (car, frame) => {
      knock.add(car, frame)
      const ground = track.height(car.x, car.z)
      if (ground !== null) { high = Math.max(high, car.y - ground); low = Math.min(low, car.y - ground) }
      const gap = car.t > 12 ? gapTo(frame) : Infinity, touching = reports(frame)
      deepest = Math.min(deepest, gap)
      if (touching) met ??= { s: Math.round(car.s), gap }
      // The scrape signal fades for a moment after the car has left the wall, so a falling one is not a touch.
      const pressing = frame.car.scrape > 0 && frame.car.scrape >= scraped || frame.events.some(event => event.type === 'hit')
      scraped = frame.car.scrape
      if (touching) (pressing ? beside : fading).push(gap)
    })
    allKnocks.push(...knock.knocks)
    rows.push({ s: met?.s ?? Math.round(at), first: met && +(met.gap * 100).toFixed(0), beside: beside.length ? +(share(beside, 0.5) * 100).toFixed(0) : null, fading: fading.length ? +(share(fading, 0.5) * 100).toFixed(0) : null, readings: beside.length, deepest: +(deepest * 100).toFixed(0), high: +high.toFixed(2), low: +low.toFixed(2) })
  }
  result.check('AC-1.10', 'the wall stops the car in all 24 places', rows.every(row => row.first !== null), rows.filter(row => row.first === null).map(row => row.s))
  result.check('AC-1.10', 'while the car presses on the wall, the drawn car is within 10 cm of the drawn wall', rows.filter(row => row.readings >= 5).length >= 18 && rows.every(row => row.beside === null || Math.abs(row.beside) <= 10), `place:cm ${rows.map(row => `${row.s}:${row.beside}`).join(' ')}`)
  result.info('AC-1.10', 'readings while pressing on the wall, and the gap while the scrape signal only fades', rows.map(row => `${row.s}:${row.readings}/${row.fading}`).join(' '))
  result.check('AC-1.10', 'no part of the drawn car goes more than 10 cm into the drawn wall', rows.every(row => row.deepest >= -10), `place:cm ${rows.map(row => `${row.s}:${row.deepest}`).join(' ')}`)
  result.info('AC-1.10', 'gap between them at the first touch, nose first; a simple car shape makes this larger', rows.map(row => `${row.s}:${row.first}`).join(' '))
  result.check('AC-1.12', 'leaning on the wall never lifts or sinks the car', rows.every(row => row.high < 0.6 && row.low > -0.25), `up ${Math.max(...rows.map(row => row.high))} m, down ${Math.min(...rows.map(row => row.low))} m`)

  // Hits at many angles and speeds. Up to 45 degrees it must drive off on gas and steering, without R.
  const hits = []
  for (const speed of [8, 14, 20, 26, 32]) for (const angle of [5, 12, 20, 30, 42, 60, 85]) {
    const start = [196, 384, 60, 250][(hits.length + (hits.length / 7 | 0)) % 4], room = Math.min(12, 1.6 + angle / 5) // both straights and both turns
    const drive = core.start(), follow = lane({ t: 15.5 - room, speed: car => car.turn ? Math.min(speed, 17) : speed, lock })
    let gone = 0, last = read(drive.frame).s
    run(drive, follow, 90, car => { gone += ahead(last, car.s); last = car.s; return gone > 60 && Math.abs(ahead(car.s, start)) < 1.5 })
    // The angle of a hit is the larger of where the car was going and where its nose pointed.
    const knock = knockWatch()
    let before = read(drive.frame), hit = null
    run(drive, frame => {
      const car = read(frame), steer = Math.min(1, Math.max(-1, (2 * turnGap(car.trackHeading - angle / DEGREES, car.course) - car.slide) / lock))
      return { steer, gas: car.speed < speed ? 0.6 : 0.1 }
    }, 5, (car, frame) => {
      knock.add(car, frame)
      if (reports(frame)) { hit = { angle: -Math.min(turnGap(before.course, before.trackHeading), turnGap(before.heading, before.trackHeading)) * DEGREES, speed: before.speed, after: car.speed, s: car.s }; return true }
      before = car
    })
    if (!hit) { allKnocks.push(...knock.knocks); hits.push({ speed, angle, missed: true }); continue }
    let high = 0, low = 0, tip = 1, path = 0, last2 = hit.s, off = null
    run(drive, leave({ t: 8.5, speed: 13, lock }), 10, (car, frame, i) => {
      knock.add(car, frame)
      const ground = track.height(car.x, car.z)
      if (ground !== null) { high = Math.max(high, car.y - ground); low = Math.min(low, car.y - ground) }
      tip = Math.min(tip, car.up); path += ahead(last2, car.s); last2 = car.s
      // Away: clear of the wall, pointing the right way and rolling.
      if (off === null && i > 60 && car.t < 14.5 && car.along > 5 && Math.abs(turnGap(car.heading, car.trackHeading)) < 0.8) off = +(i / 120).toFixed(1)
      return off !== null && i > 360
    })
    allKnocks.push(...knock.knocks)
    const end = read(drive.frame), noseIn = nosedIn(end, nose)?.what === 'wall' && end.speed < 1.5
    hits.push({ speed: +hit.speed.toFixed(0), angle: Math.round(hit.angle), after: +hit.after.toFixed(0), path: Math.round(path), off, noseIn, rolling: end.speed > 3 && end.t < 14.5, ended: `t ${end.t.toFixed(1)}, ${Math.round(turnGap(end.heading, end.trackHeading) * DEGREES)} deg`, high: +high.toFixed(2), low: +low.toFixed(2), tip: +tip.toFixed(2) })
  }
  const real = hits.filter(hit => !hit.missed), shallow = real.filter(hit => hit.angle < 45)
  result.check('AC-1.12', 'hit the wall at least 25 times, 15 of them under 45 degrees', real.length >= 25 && shallow.length >= 15, `${real.length} and ${shallow.length}; angles ${real.map(hit => hit.angle).sort((a, b) => a - b).join(' ')}`)
  result.check('AC-1.12', 'after a hit under 45 degrees it drives off without R', shallow.every(hit => hit.off !== null), shallow.filter(hit => hit.off === null))
  result.check('AC-1.12', 'after a steeper hit it drives off, either way round, or stands nose in', real.every(hit => hit.off !== null || hit.noseIn || hit.rolling || hit.angle < 45), real.filter(hit => hit.off === null && !hit.noseIn && !hit.rolling && hit.angle >= 45))
  result.check('AC-1.12', 'a hit slows it, and it never flies, sinks or tips over', real.every(hit => hit.after <= hit.speed + 1 && hit.high < 1 && hit.low > -0.25 && hit.tip > 0.7), real.filter(hit => hit.after > hit.speed + 1 || hit.high >= 1 || hit.low <= -0.25 || hit.tip <= 0.7))
  result.info('AC-1.12', 'every hit', real.map(hit => `${hit.speed} m/s ${hit.angle} deg -> ${hit.after} m/s, ${hit.off === null ? 'nose in' : `away in ${hit.off} s`}`).join('; '))
  judgeKnocks()
}

if (wanted('rub')) {
  allKnocks.length = 0
  // Leans on the wall, on the gas the whole time, for two laps at each speed. Rubbing alone may never stop the car like a post.
  // The limit: along the wall, one step may take off no more than the car's speed into the wall plus 0.5 m/s. Friction can't take
  // more than about what presses the car on, which is its speed into the wall plus a steady push. 0.5 m/s in a step is 6 g, more
  // than twice what the tires can do at 40 m/s (2.3 g). Catching an edge takes many times that: 12 m/s in the Developer's case.
  const STEADY = 0.5
  const rows = (options.speed ? [Number(options.speed)] : [12, 18, 26, 32, 45]).map(speed => {
    const drive = core.start(), knock = knockWatch(), marks = [], caught = [], lean = lane({ t: 18.4, speed, lock }), past = []
    run(drive, lane({ t: 13, speed: Math.min(speed, 16), lock }), 12)
    let gone = 0, last = read(drive.frame).s, scraped = 0, seconds = 0, worst = 0, slowest = 0, fastest = 0
    run(drive, frame => { const controls = lean(frame); return { ...controls, gas: Math.max(0.25, controls.gas), brake: 0 } }, 75, (car, frame, i) => {
      gone += ahead(last, car.s); last = car.s; seconds = (i + 1) / 120; fastest = Math.max(fastest, car.speed)
      knock.add(car, frame)
      const gap = car.t > 14 ? gapTo(frame) : Infinity, now = { along: car.along, out: car.out, gap }, before = past.at(-1)
      if (before && Math.min(gap, before.gap) < 0.3) {
        const lost = before.along - now.along, into = Math.max(0, ...past.slice(-3).map(item => item.out))
        worst = Math.max(worst, lost - into)
        if (lost > into + STEADY) caught.push({ s: Math.round(car.s), from: +before.along.toFixed(1), to: +now.along.toFixed(1), into: +into.toFixed(1) })
        if (past.length === 12) slowest = Math.max(slowest, past[0].along - now.along)
      }
      past.push(now); if (past.length > 12) past.shift()
      marks.push({ i, s: car.s, gap, said: reports(frame), pressing: frame.car.scrape > 0 && frame.car.scrape >= scraped })
      scraped = frame.car.scrape
      return gone > 2 * LAP
    })
    allKnocks.push(...knock.knocks)
    // Pressing without a report, found from where the car is: as close as it gets when it does report. Where it never
    // reports, the usual closest place on the rest of the lap counts. Each sixteenth of a lap has its own closest place, because the drawn and the solid wall differ by some cm.
    const part = mark => Math.floor(mark.s / LAP * 16), known = Array.from({ length: 16 }, (_, n) => { const list = marks.filter(mark => mark.pressing && mark.gap < 0.3 && part(mark) === n).map(mark => mark.gap); return list.length >= 10 ? share(list, 0.5) : null })
    const usual = known.filter(gap => gap !== null), closest = known.map(gap => gap ?? (usual.length ? share(usual, 0.5) : 0))
    let silent = 0, longest = { steps: 0, s: null }
    // A car rubbing along bounces off by a centimetre or so, so the touching steps add up until a report comes or it is 10 cm away.
    for (const mark of marks) { const near = closest[part(mark)]; if (mark.said || mark.gap > near + 0.1) silent = 0; else if (mark.gap <= near) silent++; if (silent > longest.steps) longest = { steps: silent, s: Math.round(mark.s) } }
    return { speed, fastest: +fastest.toFixed(1), laps: +(gone / LAP).toFixed(1), 'lap time': +(seconds / gone * LAP).toFixed(1), 'at the wall': +(marks.filter(mark => mark.gap < 0.1).length / marks.length).toFixed(2), worst: +worst.toFixed(2), 'most lost in 0.1 s': +slowest.toFixed(1), caught, silent: +(longest.steps / 120).toFixed(2), where: longest.s }
  })
  result.check('AC-1.12', 'leaned on the wall on the gas for a whole lap at every speed', rows.every(row => row.laps >= 1 && row['at the wall'] > 0.3), rows.map(({ caught, silent, where, ...row }) => row))
  result.check('AC-1.12', `only rubbing never takes off more than ${STEADY} m/s in one step, on top of the speed into the wall`, rows.every(row => row.caught.length === 0), rows.map(row => `${row.speed}: ${row.caught.length} times, worst ${row.worst} m/s${row.caught.length ? ` ${row.caught.toSorted((a, b) => (b.from - b.to) - (a.from - a.to)).slice(0, 4).map(item => `s ${item.s} ${item.from}->${item.to}`).join(', ')}` : ''}`))
  result.check('AC-1.37', 'the car never touches the wall for more than 0.1 s in all without a word from the race state', rows.every(row => row.silent <= 0.1), rows.map(row => `${row.speed}: ${row.silent} s${row.silent ? ` at s ${row.where}` : ''}`))
  judgeKnocks()
}

if (wanted('brush')) {
  // What a light brush costs, for the Lead to judge. Down the back straight at racing speed, into the wall at a small angle and off it
  // again, on a steady gas. The fastest is flat out, from as late as leaves room to touch before the turn. The same drive straight on, over the same moment, is taken off, so only the wall's part is left.
  const rows = []
  for (const speed of [20, 26, 32]) for (const angle of [2, 4, 6, 8]) {
    const flat = speed === 32
    const drive = (run_up, turning) => { // run_up: metres before the wall where it starts to turn
      const car = core.start(), follow = lane({ t: 16.1 - run_up * Math.tan(angle / DEGREES), speed: now => now.turn ? 20 : flat ? 90 : speed, lock }), speeds = []
      let gone = 0, last = read(car.frame).s, hit = null, before = null, off = 0
      run(car, follow, 60, now => { gone += ahead(last, now.s); last = now.s; return gone > 150 && now.turn === 0 && now.z < 0 && (flat ? now.s > 176 : now.speed > speed - 0.7) && Math.abs(now.slide) < 0.06 })
      run(car, frame => {
        const now = read(frame), aim = now.trackHeading + (!turning ? 0 : hit ? 3 : -angle) / DEGREES
        return { steer: Math.min(1, Math.max(-1, (3 * turnGap(aim, now.course) - now.slide) / lock)), gas: flat ? 1 : 0.3 }
      }, 3, (now, frame, i) => {
        speeds.push(now.speed)
        if (reports(frame)) { hit ??= { step: i, s: Math.round(now.s), turn: now.turn, speed: before?.speed ?? now.speed, course: -turnGap(before?.course ?? now.course, now.trackHeading) * DEGREES, nose: -turnGap(before?.heading ?? now.heading, now.trackHeading) * DEGREES }; off = i }
        before = now
        return hit !== null && i > off + 24
      })
      return { hit, off, speeds }
    }
    let best = null
    for (const run_up of flat ? [8, 4, 1, 12] : [12, 7, 18]) { // the first that touches on the straight at about the angle asked for, or else the nearest
      const got = drive(run_up, true)
      if (!got.hit || got.hit.turn) continue
      const miss = Math.abs(got.hit.course - angle)
      if (!best || miss < best.miss) best = { ...got, miss, run_up }
      if (miss < 1) break
    }
    if (!best) { rows.push({ asked: `${speed} m/s, ${angle} deg`, got: 'never touched on the straight' }); continue }
    const { hit, off, speeds } = best, plain = drive(best.run_up, false)
    // The scrape signal fades for 0.15 s, so the touch itself ends about 18 steps before the last report.
    const end = Math.max(hit.step + 2, off - 18), clean = plain.speeds.length > end ? plain.speeds[Math.max(0, hit.step - 1)] - plain.speeds[end] : null
    rows.push({ speed: +hit.speed.toFixed(1), course: +hit.course.toFixed(1), nose: +hit.nose.toFixed(1), s: hit.s, 'touching s': +((end - hit.step + 1) / 120).toFixed(2), 'lost in the first 3 steps': +(hit.speed - speeds[hit.step + 2]).toFixed(2), 'lost while touching': +(hit.speed - speeds[end]).toFixed(2), 'of it without the wall': clean === null || plain.hit ? null : +clean.toFixed(2) })
  }
  result.look('AC-1.12', 'what a light brush costs in m/s, reported for the Lead and not judged', rows)
  for (const row of rows) console.log(JSON.stringify(row))
}

if (wanted('hard')) {
  // The hits most likely to throw the car: nose first into marker tires, and flat out into the wall with the gas still down.
  // Limits as for the bots and the other hits: under 1 m up, never more than 1 s over 0.6 m up, tipped less than 45 degrees.
  const watch = () => {
    const seen = { high: 0, tip: 0, air: 0, up: 0 }
    let air = 0, up = 0
    return { seen, add(car, frame) {
      const height = car.y - (track.height(car.x, car.z) ?? 0), n = track.normal(car.x, car.z), roof = turned(frame.car.rotation, [0, 1, 0])
      seen.high = Math.max(seen.high, height)
      seen.tip = Math.max(seen.tip, Math.acos(Math.min(1, roof[0] * n[0] + roof[1] * n[1] + roof[2] * n[2])) * DEGREES) // from standing square on the ground
      air = frame.car.wheels.some(wheel => wheel.onGround) ? 0 : air + 1; seen.air = Math.max(seen.air, air / 120)
      up = height > 0.6 ? up + 1 : 0; seen.up = Math.max(seen.up, up / 120)
    } }
  }
  const judge = (what, rows, least) => {
    const top = key => { const row = rows.toSorted((a, b) => b[key] - a[key])[0]; return row && `${row[key]} (${row.at}, ${row.speed} m/s, ${row.angle} deg)` }
    const bad = rows.filter(row => row.high >= 1 || row.up > 1 || row.tip >= 45)
    result.check('AC-1.12', `${what}: at least ${least} hits`, rows.length >= least, `${rows.length}, ${Math.min(...rows.map(row => row.speed))} to ${Math.max(...rows.map(row => row.speed))} m/s`)
    result.check('AC-1.12', `${what}: never flies or tips over`, bad.length === 0, bad.slice(0, 6))
    result.look('AC-1.12', `${what}: highest m, most tipped degrees, longest with all wheels off the ground s`, { high: top('high'), tip: top('tip'), air: top('air'), 'over 0.6 m up, s': top('up') })
  }
  const tires = []
  for (const [n, item] of SOLIDS.filter(thing => thing.kind === 'tire').entries()) for (const speed of [10, 14, 18, 23]) {
    // Across the infield from its far side, as fast as asked, straight at the tire.
    const side = Math.sign(item.x), stops = [{ x: 4, z: 27 }, { x: 4, z: 12 }, { x: -side * 28, z: -4 * Math.sign(item.z) }], drive = core.start(), run1 = watch()
    let stop = 0, hit = null, before = null
    run(drive, frame => {
      const car = read(frame)
      if (stop < stops.length && Math.hypot(stops[stop].x - car.x, stops[stop].z - car.z) < 3.5) stop++
      const goal = stops[stop] ?? item, lined = stop === stops.length && Math.abs(turnGap(Math.atan2(item.x - car.x, item.z - car.z), car.course)) < 0.15
      return toward({ x: goal.x, z: goal.z, speed: lined ? speed : 5, lock })(frame)
    }, 60, (car, frame) => {
      if (stop === stops.length && reports(frame) && car.speed < 40) { hit = { speed: Math.round((before ?? car).speed), against: noseAgainst(before ?? car, nose, 1) }; run1.add(car, frame); return true }
      before = car
    })
    if (hit?.against?.what !== 'tire') continue
    run(drive, () => ({ gas: n % 2 ? 1 : 0 }), 3, run1.add)
    tires.push({ at: `tire ${n + 1}`, speed: hit.speed, angle: Math.round(hit.against.off), ...Object.fromEntries(Object.entries(run1.seen).map(([key, value]) => [key, +value.toFixed(2)])) })
  }
  result.info('AC-1.12', 'every nose-first tire hit: m/s, degrees off square, m up, s in the air', tires.map(row => `${row.speed} ${row.angle} ${row.high} ${row.air}`).join('; '))
  judge('nose first into marker tires', tires, 40)
  const walls = []
  for (let n = 0; n < 16; n++) for (const angle of [10, 25, 40, 60]) for (const after of [-1, 1]) {
    // Flat out all the way: down the lane, into the wall, and on with the gas down, steering into it or away from it.
    const at = n * LAP / 16, drive = core.start(), run1 = watch(), follow = lane({ t: 6, speed: car => car.turn ? 21 : 90, lock })
    let gone = 0, last = read(drive.frame).s, hit = null, before = null
    run(drive, follow, 60, car => { gone += ahead(last, car.s); last = car.s; return gone > 150 && Math.abs(ahead(car.s, at)) < 1 })
    run(drive, frame => { const car = read(frame); return { steer: Math.min(1, Math.max(-1, (2 * turnGap(car.trackHeading - angle / DEGREES, car.course) - car.slide) / lock)), gas: 1 } }, 5, (car, frame) => {
      if (reports(frame) && car.t > 13.5) { const from = before ?? car, to = way => -turnGap(way, from.trackHeading) * DEGREES; hit = { speed: Math.round(from.speed), angle: Math.round(Math.max(to(from.course), to(from.heading))) }; run1.add(car, frame); return true }
      before = car
    })
    if (!hit) continue
    run(drive, () => ({ gas: 1, steer: after }), 4, run1.add)
    walls.push({ at: `s ${Math.round(at)}, then steering ${after < 0 ? 'into it' : 'away'}`, ...hit, ...Object.fromEntries(Object.entries(run1.seen).map(([key, value]) => [key, +value.toFixed(2)])) })
  }
  judge('flat out into the wall', walls, 80)
}

if (wanted('solids')) {
  // Each solid thing, driven at from the middle of the infield. The car's outline may never cover the thing's middle.
  const clear = (a, b, thing, room) => SOLIDS.every(other => {
    if (thing && Math.hypot(other.x - thing.x, other.z - thing.z) < 3) return true // the thing itself, or one standing against it
    const long = Math.hypot(b.x - a.x, b.z - a.z), along = Math.min(1, Math.max(0, ((other.x - a.x) * (b.x - a.x) + (other.z - a.z) * (b.z - a.z)) / long ** 2))
    return Math.hypot(a.x + (b.x - a.x) * along - other.x, a.z + (b.z - a.z) * along - other.z) > room + Math.max(...other.half)
  })
  const door = [{ x: 4, z: 27 }, { x: 4, z: 12 }], open = [{ x: 0, z: 0 }, { x: 30, z: 0 }, { x: -30, z: 0 }]
  const rows = SOLIDS.map((thing, n) => {
    // A run-up of 9 m or so from the side that is open, by way of the middle.
    const ways = open.flatMap(hub => Array.from({ length: 24 }, (_, i) => ({ hub, from: { x: thing.x + 9 * Math.sin(i * Math.PI / 12), z: thing.z + 9 * Math.cos(i * Math.PI / 12) } })))
      .filter(({ hub, from }) => locate(from.x, from.z).t < -4 && clear(hub, from, null, 1.6) && clear(from, thing, thing, 1.5) && clear(door[1], hub, null, 1.6))
      .map(way => { const x1 = way.from.x - way.hub.x, z1 = way.from.z - way.hub.z, x2 = thing.x - way.from.x, z2 = thing.z - way.from.z; return { ...way, straight: (x1 * x2 + z1 * z2) / Math.hypot(x1, z1) / Math.hypot(x2, z2) } })
      .sort((a, b) => b.straight - a.straight)
    if (!ways.length) return { n, kind: thing.kind, x: +thing.x.toFixed(0), z: +thing.z.toFixed(0), inside: 99, touched: false, why: 'no open way' }
    let best = null
    for (const way of [ways[0], ways[ways.length >> 2], ways[ways.length >> 1]]) {
    const stops = [...door, way.hub, way.from], drive = core.start()
    let stop = 0, inside = Infinity, near = Infinity, touched = false, after = 0
    run(drive, frame => {
      const car = read(frame)
      if (stop < stops.length && Math.hypot(stops[stop].x - car.x, stops[stop].z - car.z) < 3.5) stop++
      const goal = stop < stops.length ? stops[stop] : thing
      return toward({ x: goal.x, z: goal.z, speed: stop < stops.length ? 4.5 : 8, lock })(frame)
    }, 90, (car, frame) => {
      const dx = thing.x - car.x, dz = thing.z - car.z, along = dx * Math.sin(car.heading) + dz * Math.cos(car.heading), across = dx * Math.cos(car.heading) - dz * Math.sin(car.heading)
      near = Math.min(near, Math.hypot(dx, dz))
      // How deep the thing's middle is inside the car's outline: under zero means inside.
      inside = Math.min(inside, Math.max(Math.abs(along) - 1.4, Math.abs(across) - 0.6))
      touched ||= near < 6 && (frame.car.scrape > 0 || frame.events.some(event => event.type === 'hit'))
      if (stop < stops.length || Math.hypot(dx, dz) > 4) return false
      return ++after > 240
    })
    const row = { n, kind: thing.kind, x: +thing.x.toFixed(0), z: +thing.z.toFixed(0), near: +near.toFixed(1), inside: +inside.toFixed(2), touched }
    if (!best || row.inside < best.inside) best = row
    if (touched || inside < 0) break
    }
    return best
  })
  const reached = rows.filter(row => row.touched || row.inside < 0)
  result.check('AC-1.10', 'drove at every solid thing and got there', reached.length === rows.length, rows.filter(row => !reached.includes(row)))
  result.check('AC-1.10', 'none can be driven through', rows.every(row => row.inside > 0), rows.filter(row => row.inside <= 0))
}

if (wanted('reset')) {
  // R from many places: all over the track and infield, against the wall, spun, sideways and at speed.
  const rows = []
  const goals = [...[2, 8, 15.5].flatMap(t => [10, 75, 130, 200, 270, 330].map(s => ({ ...place(s, t), s, t }))), { x: 0, z: 0 }, { x: 25, z: -8 }, { x: -35, z: 6 }, { x: 60, z: 0 }]
  for (const [n, goal] of goals.entries()) for (const how of ['rolling', 'spinning', 'wall'].slice(0, goal.t ? 3 : 2)) {
    const drive = core.start(), drivers = goal.t ? lane({ t: goal.t, speed: 14, lock }) : toward({ ...goal, speed: 10, lock })
    run(drive, drivers, 50, car => Math.hypot(car.x - goal.x, car.z - goal.z) < 3)
    if (how === 'spinning') run(drive, () => ({ steer: n % 2 ? 1 : -1, gas: 1 }), 1.5)
    if (how === 'wall') run(drive, frame => { const car = read(frame), aim = place(car.s + 5, 19); return toward({ x: aim.x, z: aim.z, speed: 12, lock })(frame) }, 3)
    const left = read(drive.frame)
    drive.reset()
    let when = null, good = null
    run(drive, () => ({}), 1, (car, frame, i) => {
      const fine = car.t > 0.9 && car.t < 16.3 && car.up > 0.9 && car.speed < 0.5 && Math.abs(turnGap(car.heading, car.trackHeading)) < 0.2
      if (fine && when === null) { when = (i + 1) / 120; good = car }
    })
    const from = read(drive.frame), moved = Math.abs(ahead(left.s, from.s))
    const to = run(drive, lane({ t: 8.5, speed: 12, lock }), 3)
    rows.push({ how, clay: Boolean(goal.t), was: `${left.s.toFixed(0)},${left.t.toFixed(0)}`, when: when && +when.toFixed(2), gained: +ahead(left.s, good?.s ?? from.s).toFixed(1), on: +ahead(from.s, to.s).toFixed(0), moved: +moved.toFixed(0) })
  }
  result.check('AC-1.13', 'R puts it on the track, upright, stopped and facing the racing direction within a second', rows.every(row => row.when !== null && row.when <= 1), { tries: rows.length, bad: rows.filter(row => row.when === null || row.when > 1).slice(0, 5) })
  result.check('AC-1.13', 'and it drives away after it', rows.every(row => row.on > 8), rows.filter(row => row.on <= 8).slice(0, 5))
  result.info('AC-1.13', 'R never gains distance (assumption 5): most metres gained from places on the track', Math.max(...rows.filter(row => row.clay).map(row => row.gained)))
}
result.save()
