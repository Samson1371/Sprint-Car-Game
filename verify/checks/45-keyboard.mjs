// The owner's way of playing: the built game in Chrome on real key events, held and tapped. AC-1.7, 1.8, 1.50 to 1.52, 1.54 and 1.57 as he would feel
// them. 42 and 32 judge the exact numbers in Node; this shows that the game in the browser does the same. HEAVY: needs the machine.
// node 45-keyboard.mjs --clone=<dir> [--only=start|straight|taps|corner|reset|slide|beginner] [--seeds=4,7,2] [--out=<dir>]
import { args, report, withGame } from './lib.mjs'
import { DEGREES, beginner, keySlider, lane, lapCounter, read, spinWatch } from './drivers.mjs'
import { turnGap } from './track.mjs'
import { LOCK, asFrame, hands, openDrive, pilot, press, race, record, sleep, startDrive } from './drive.mjs'

const options = args(), result = report(options.only ? `45-keyboard-${options.only}` : '45-keyboard', options)
const round = (value, digits = 1) => value === null || value === undefined ? null : +value.toFixed(digits)
const [GAS, BRAKE, LEFT, RIGHT] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
const cars = rows => rows.map(row => ({ ...read(asFrame(row)), now: row.now, steer: row.steer, gas: row.gas, touch: row.scrape > 0 || row.events.includes('hit') }))
const most = (list, of) => list.reduce((best, item) => Math.max(best, Math.abs(of(item))), 0)
const down = async (page, ...keys) => { for (const key of keys) await page.keyboard.down(key) }
const up = async (page, ...keys) => { for (const key of keys) await page.keyboard.up(key) }
const gasTo = async (page, speed) => { await down(page, GAS); await page.waitForFunction(want => window.__game.race.car.speed >= want, speed, { timeout: 8000 }) }
/** A new drive from the start line. Asking for the race while driving would only carry on, so it goes by the menu. */
async function fresh(page) {
  await page.evaluate(() => window.__game.goto('menu')); await sleep(400)
  if (!await startDrive(page)) throw new Error('no drive started')
  const { car } = await race(page)
  if (car.speed > 0.5) throw new Error(`the new drive starts at ${car.speed} m/s`)
}
/** Keeps real keys as a driver wants them, frame by frame. watch may return true to stop. The driver is asked 120 times a second, as in Node. */
async function keyPilot(page, driver, seconds, watch) {
  const names = { left: LEFT, right: RIGHT, up: GAS, down: BRAKE }, held = new Set(), end = Date.now() + seconds * 1000
  let last = null, owed = 0
  while (Date.now() < end) {
    const { frame, now } = await page.evaluate(() => new Promise(done => requestAnimationFrame(now => done({ now, frame: JSON.parse(JSON.stringify(window.__game.race)) }))))
    owed += last === null ? 1 : Math.min(0.1, (now - last) / 1000) * 120
    const dt = last === null ? 0 : (now - last) / 1000
    last = now
    let controls = null, reset = false
    for (; owed >= 1; owed--) { controls = driver(frame); reset ||= Boolean(controls.reset) }
    if (controls) for (const [name, key] of Object.entries(names)) if (Boolean(controls[name]) !== held.has(key)) {
      if (controls[name]) { held.add(key); await page.keyboard.down(key) } else { held.delete(key); await page.keyboard.up(key) }
    }
    if (reset) await page.keyboard.press('KeyR', { delay: 30 })
    if (watch(read(frame), frame, dt, reset)) break
  }
  await up(page, ...held)
}

const parts = {
  /** Gas and left from slow speeds: held 1.5 s, then left let go and the gas held 1 s more. */
  async start(page) {
    const rows = []
    for (const speed of [0, 0, 3, 6, 9, 11, 14]) {
      await fresh(page); await sleep(700)
      if (rows.length === 1) { await gasTo(page, 8); await up(page, GAS); await down(page, BRAKE); await page.waitForFunction(() => window.__game.race.car.speed < 0.05, null, { timeout: 8000 }); await up(page, BRAKE); await sleep(500) }
      if (speed) await gasTo(page, speed)
      const tape = cars(await record(page, async () => { await down(page, GAS, LEFT); await sleep(1500); await up(page, LEFT); await sleep(1000) }))
      await up(page, GAS)
      const touch = tape.findIndex(car => car.touch), free = touch < 0 ? tape : tape.slice(0, touch), spun = spinWatch()
      rows.push({ from: round(tape[0].speed), after: rows.length === 1 ? 'braked to a stop' : 'Drive', slide: round(most(free, car => car.slide) * DEGREES, 0), spun: free.some(car => spun(car)), touched: touch < 0 ? null : round((tape[touch].now - tape[0].now) / 1000), 'slide at the touch': touch < 0 ? null : round(tape[Math.max(0, touch - 1)].slide * DEGREES, 0) })
    }
    result.check('AC-1.7', 'on the keys, gas and left for 1.5 s, then only gas for 1 s: no spin before it touches something', rows.every(row => !row.spun), rows)
  },
  /** No steering key, from a stop. */
  async straight(page) {
    const rows = [], go = async (name, tapped, ready) => {
      await fresh(page); await sleep(700)
      await ready?.(); await sleep(500)
      const tape = cars(await record(page, async () => {
        if (!tapped) { await down(page, GAS); await sleep(3000); return up(page, GAS) }
        for (let i = 0; i < 5; i++) { await down(page, GAS); await sleep(300); await up(page, GAS); await sleep(300) }
      }))
      rows.push({ name, starts: { speed: round(tape[0].speed, 2), nose: round(turnGap(tape[0].heading, tape[0].trackHeading) * DEGREES) }, gas: tapped ? 'tapped' : 'held', side: round(most(tape, car => car.t - tape[0].t), 2), nose: round(most(tape, car => turnGap(car.heading, car.trackHeading)) * DEGREES), 'top speed': round(tape.at(-1).speed) })
    }
    const before = (...keys) => async () => { await down(page, ...keys); await sleep(1000); await up(page, ...keys); await press(page, 'KeyR') }
    const held = (...keys) => async () => { await down(page, ...keys); await sleep(1000); await press(page, 'KeyR'); await up(page, ...keys) }
    for (const tapped of [false, true]) {
      await go('from Drive', tapped)
      await go('after R, left and gas held before it', tapped, before(GAS, LEFT))
      await go('after R, right and gas still held when R was pressed', tapped, held(GAS, RIGHT))
    }
    // A key held on through R steers for a moment after it, so that car may already be turning. That isn't a stop, and is only reported.
    const stops = rows.filter(row => row.starts.speed < 0.3), rest = rows.filter(row => !stops.includes(row))
    result.check('AC-1.51', 'on the keys, no steering key, from a stop: within 0.5 m and 2 degrees for 3 s', stops.length >= 4 && stops.every(row => row.side <= 0.5 && row.nose <= 2), stops)
    if (rest.length) result.info('AC-1.51', 'the same, but already rolling when the 3 s began', rest)
  },
  /** At speed on the back straight: my stick gets it there, then only keys. Then letting go of left in a turn. */
  async taps(page) {
    const rows = [], there = async (s, speed) => {
      await fresh(page)
      let near = false
      await pilot(page, lane({ t: 8.5, look: 0.8, speed: car => car.turn ? Math.min(speed, 18) : speed, lock: LOCK }), 45, car => near = car.s > s && car.s < s + 12)
      return near
    }
    for (const [key, ms] of [[null, 0], [LEFT, 100], [RIGHT, 100], [LEFT, 300], [RIGHT, 300]]) {
      const ok = await there(158, 22)
      await down(page, GAS); await sleep(700)
      const tape = cars(await record(page, async () => { if (key) await page.keyboard.press(key, { delay: ms }); await sleep(1000 - ms) }))
      await up(page, GAS)
      rows.push({ key: key ?? 'none', ms, ok, speed: round(tape[0].speed), 'to the left, m': round(tape[0].t - tape.at(-1).t, 2), slide: round(most(tape, car => car.slide) * DEGREES) })
    }
    result.info('AC-1.52', 'on the keys at speed, gas held, 1 s from the press. Hands off only 0.7 s before, so not judged', rows)
    const turns = []
    for (const speed of [8, 14]) {
      const ok = await there(65, speed)
      await down(page, LEFT); await sleep(200)
      const tape = cars(await record(page, async () => { await up(page, LEFT); await sleep(1000) }))
      turns.push({ ok, speed: round(tape[0].speed), 'course change in the next second': round(turnGap(tape.at(-1).course, tape[0].course) * DEGREES) })
    }
    result.info('AC-1.57', 'let go of left in turn 1 and coast: the turn eases off and doesn\'t stop dead', turns)
  },
  /** Just out of turn 1, gas held: hands off, or a short tap 0.4 s after letting go. */
  async corner(page) {
    const rows = []
    for (const speed of [12, 15]) for (const [key, ms] of [[null, 0], [LEFT, 100], [RIGHT, 100], [RIGHT, 200]]) {
      await fresh(page)
      let near = false
      await pilot(page, lane({ t: 8.5, look: 0.8, speed, lock: LOCK }), 45, car => near = car.s > 156 && car.s < 166)
      await down(page, GAS); await sleep(400)
      const tape = cars(await record(page, async () => { if (key) await page.keyboard.press(key, { delay: ms }); await sleep(1000 - ms) }))
      await up(page, GAS)
      rows.push({ key: key ?? 'none', ms, ok: near, speed: round(tape[0].speed), 'to the left, m': round(tape[0].t - tape.at(-1).t, 2), 'course turns left by': round(turnGap(tape.at(-1).course, tape[0].course) * DEGREES), slide: round(most(tape, car => car.slide) * DEGREES) })
    }
    result.info('AC-1.57', 'on the keys just out of turn 1, gas held, 1 s from the tap. Reported only (assumption 21)', rows)
  },
  async reset(page) {
    const rows = []
    for (const keys of [[GAS, LEFT], [GAS, RIGHT], [LEFT], [GAS]]) for (const still of [false, true]) {
      await fresh(page); await sleep(500)
      await down(page, ...keys); await sleep(1200)
      if (!still) await up(page, ...keys)
      const tape = await record(page, async () => { await page.keyboard.down('KeyR'); await sleep(60); await page.keyboard.up('KeyR'); await sleep(700) })
      const at = tape.findIndex(row => row.events.includes('reset')), after = tape.slice(at)
      if (still) await up(page, ...keys)
      rows.push({ keys: keys.join('+'), 'still held': still, reset: at >= 0, 'first frame': at < 0 ? null : { steer: round(after[0].steer, 3), gas: round(after[0].gas, 3) }, 'most steer in 0.5 s': round(most(after.slice(0, 30), row => row.steer), 3), 'most gas': round(most(after.slice(0, 30), row => row.gas), 2) })
    }
    const free = rows.filter(row => !row['still held'])
    result.check('AC-1.50', 'on the keys: after R with the keys let go, no gas and next to no steering for half a second', free.every(row => row.reset && row['most gas'] === 0 && row['most steer in 0.5 s'] < 0.02), free)
    const held = rows.filter(row => row['still held'])
    result.check('AC-1.50', 'a key still held through R counts from zero again', held.every(row => row.reset && Math.abs(row['first frame'].steer) < 0.1 && row['first frame'].gas < 0.15), held)
  },
  /** Two of 42's keys-only drivers: thrown in and held with the gas, turn after turn. */
  async slide(page) {
    for (const [name, set] of Object.entries({ low: { t: 7, angle: 0.4, corner: 22, push: 0.8, early: 0.6 }, fast: { t: 7, angle: 0.4, corner: 25, push: 1.6, early: 0.6 } })) {
      await fresh(page); await sleep(500)
      const turns = [], spun = spinWatch()
      let pass = null, spin = false, wall = 0
      await keyPilot(page, keySlider({ ...set, lock: 0.42 }), 40, (car, frame) => {
        spin ||= spun(car)
        const touch = frame.car.scrape > 0
        if (touch) wall++
        if (car.turn && !pass) pass = { turn: car.turn, from: car.through, least: 99, middle: [], most: 0, wall: false }
        if (pass && car.turn) {
          pass.least = Math.min(pass.least, car.slide * DEGREES); pass.most = Math.max(pass.most, car.slide * DEGREES); pass.wall ||= touch
          if (car.through > 1 / 3 && car.through < 2 / 3) pass.middle.push(car.slide * DEGREES)
        } else if (pass) { if (pass.from < 0.15 && pass.middle.length) turns.push(`${pass.turn}: ${round(pass.middle.reduce((a, b) => a + b, 0) / pass.middle.length)} on average, ${round(pass.least)} to ${round(pass.most)}${pass.wall ? ', wall' : ''}`); pass = null }
        return spin
      })
      result.check('AC-1.54', `on the keys, driver "${name}": thrown in and held with the gas for 40 s without a spin or the wall`, !spin && !wall && turns.length >= 4, { spin, wall, turns })
    }
  },
  /** The beginner of 32, on real keys. */
  async beginner(page) {
    const rows = []
    for (const seed of String(options.seeds ?? '4,7,2').split(',').map(Number)) {
      await fresh(page)
      const laps = lapCounter(), row = { seed, seconds: null, resets: 0, 'off the track': false, 'touched the wall': false }
      let time = 0
      await keyPilot(page, beginner(seed), 61, (car, frame, dt, reset) => {
        time += dt
        laps.add(car, dt)
        if (reset) row.resets++
        if (car.t < -1) row['off the track'] = true
        if (frame.car.scrape > 0 && car.t > 13) row['touched the wall'] = true
        if (row.seconds === null && frame.lap.last !== null) row.seconds = round(time)
        return row.seconds !== null
      })
      rows.push(row)
      await page.screenshot({ path: result.file(`beginner-${seed}.png`) })
    }
    result.info('AC-1.8', 'my beginner on real keys: seconds from Drive to a counted lap, or null after 60 s. 32 judges it', rows)
  },
}
if (options.only && !parts[options.only]) throw new Error(`--only must be one of ${Object.keys(parts)}`)
await withGame(options, async ({ url, browser }) => {
  for (const [name, part] of Object.entries(parts)) {
    if (options.only && options.only !== name) continue
    const { page, log, close } = await openDrive(browser, url)
    result.info('AC-1.51', 'steering help', (await page.evaluate(() => window.__game.state.settings.steeringHelp)))
    try { await part(page) } catch (error) { result.check('AC-1.42', `${name} ran to the end`, false, String(error)) }
    await hands(page)
    result.check('AC-1.42', `${name}: no console errors, page errors or failed requests`, log.problems.length === 0, log.problems)
    await close()
  }
})
result.save()
