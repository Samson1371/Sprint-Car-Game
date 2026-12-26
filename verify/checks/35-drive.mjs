// AC-1.1, 1.2 real time, 1.12, 1.13, 1.14, 1.15, 1.16, 1.21 and 1.42 in the real game. HEAVY: needs the machine.
// node 35-drive.mjs --clone=<dir> [--only=start|controls|pause|lap|hook] [--out=<dir>]
import { args, report, withGame } from './lib.mjs'
import { DEGREES, lane, lapCounter, read, toward } from './drivers.mjs'
import { ahead, place, turnGap } from './track.mjs'
import { LOCK, asFrame, clockRate, counted, hands, openDrive, pilot, press, race, record, sleep, startDrive, state, stillness, tap, until } from './drive.mjs'

const options = args()
const result = report(options.only ? `35-drive-${options.only}` : '35-drive', options)
const round = (value, digits = 2) => value === null || value === undefined ? null : +value.toFixed(digits)
const lock = LOCK

/** Finds the Drive item with the keys, as a player would: it is the first thing on the menu. */
async function driveByKeys(page) {
  await press(page, 'Enter')
  return until(page, { screen: 'race' }, 3000)
}
const quit = async page => { await page.evaluate(() => window.__game.goto('menu')); return until(page, { screen: 'menu' }) }

const parts = {
  async start(page) {
    result.check('AC-1.21', 'no race state before a drive', await race(page) === null)
    result.check('AC-1.1', 'Drive on the menu starts a drive', await driveByKeys(page), (await state(page)).screen)
    const spots = []
    for (const n of [1, 2]) {
      await page.waitForFunction(() => window.__game.race !== null, null, { timeout: 5000 }).catch(() => {})
      const frame = await race(page), car = read(frame), behind = ahead(car.s, 0)
      spots.push([round(car.x), round(car.z)])
      result.check('AC-1.1', `drive ${n}: on the front straight, a little behind the line, facing the racing direction`, car.z > 0 && car.turn === 0 && behind > 0 && behind < 40 && car.t > 1 && car.t < 16 && Math.abs(turnGap(car.heading, car.trackHeading)) < 0.05, { behind: round(behind), t: round(car.t), speed: round(car.speed) })
      result.check('AC-1.1', `drive ${n}: engine running, no lap times yet`, frame.car.engineRpm > 500 && frame.lap.last === null && frame.lap.best === null, { rpm: Math.round(frame.car.engineRpm), lap: frame.lap })
      if (n === 1) await page.screenshot({ path: result.file('start.png') })
      const rows = await record(page, async () => { await page.keyboard.down('ArrowUp'); await sleep(1500); await page.keyboard.up('ArrowUp') })
      const moving = rows.find(row => row.speed > 0.5)
      result.check('AC-1.1', `drive ${n}: controls live at once, no countdown`, moving && moving.now - rows[0].now < 900, moving ? `rolling after ${Math.round(moving.now - rows[0].now)} ms` : 'never moved')
      if (n === 1) {
        await sleep(2000)
        await quit(page)
        result.check('AC-1.21', 'the race state is gone after quitting', await race(page) === null)
        await startDrive(page)
      }
    }
    result.check('AC-1.1', 'the second drive starts in the same place', Math.hypot(spots[0][0] - spots[1][0], spots[0][1] - spots[1][1]) < 0.5, spots)
  },

  async controls(page) {
    const hold = async (keys, ms, before = 0) => {
      await press(page, 'KeyR'); await sleep(500)
      if (before) { await page.keyboard.down('ArrowUp'); await sleep(before); await page.keyboard.up('ArrowUp') }
      const rows = await record(page, async () => { for (const key of keys) await page.keyboard.down(key); await sleep(ms); for (const key of keys) await page.keyboard.up(key) })
      await sleep(400)
      return { rows, last: rows.at(-1), rest: await race(page) }
    }
    for (const [name, up, left, right, down] of [['arrows', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown'], ['WASD', 'KeyW', 'KeyA', 'KeyD', 'KeyS']]) {
      const gas = await hold([up], 900)
      result.check('AC-1.14', `${name}: gas drives forward`, gas.last.gas > 0.3 && gas.last.speed > 1 && gas.rest.car.throttle < 0.05, { gas: round(gas.last.gas), speed: round(gas.last.speed), 'let go': round(gas.rest.car.throttle) })
      const l = await hold([left], 500), r = await hold([right], 500)
      result.check('AC-1.14', `${name}: left and right steer`, l.last.steer > 0.05 && r.last.steer < -0.05 && Math.abs(l.rest.car.steer) < 0.03, { left: round(l.last.steer), right: round(r.last.steer), 'let go': round(l.rest.car.steer) })
      const both = await hold([up, left], 1200)
      const turned = turnGap(read(asFrame(both.last)).heading, read(asFrame(both.rows[0])).heading)
      result.check('AC-1.14', `${name}: gas and left together turn it left`, turned > 0.1, `${round(turned * DEGREES, 0)} degrees`)
      const brake = await hold([down], 700, 1500)
      result.check('AC-1.14', `${name}: down brakes`, brake.last.brake > 0.3 && brake.last.speed < brake.rows[0].speed - 1, { brake: round(brake.last.brake), from: round(brake.rows[0].speed), to: round(brake.last.speed) })
    }
    const space = await hold(['Space'], 700, 1500)
    result.check('AC-1.14', 'Space brakes', space.last.brake > 0.3 && space.last.speed < space.rows[0].speed - 1, { brake: round(space.last.brake), from: round(space.rows[0].speed), to: round(space.last.speed) })

    // Controller: part way must give part of it. Steering help eases the gas when the tires spin, so it is off here.
    const help = (await state(page)).settings.steeringHelp
    await page.evaluate(() => window.__game.setSettings({ steeringHelp: 0 }))
    const analog = async input => { await press(page, 'KeyR'); await sleep(400); await hands(page, input); await sleep(600); const { car } = await race(page); await hands(page); await sleep(400); return car }
    const steer = [], gas = [], brake = []
    for (const value of [0.3, 0.6, 1]) {
      steer.push(round((await analog({ steer: value })).steer)); gas.push(round((await analog({ gas: value })).throttle)); brake.push(round((await analog({ brake: value })).brake))
    }
    const other = (await analog({ steer: -1 })).steer
    await page.evaluate(value => window.__game.setSettings({ steeringHelp: value }), help)
    const rises = list => list[0] > 0.02 && list[1] > list[0] * 1.2 && list[2] > list[1] * 1.1
    result.check('AC-1.14', 'controller: the left stick steers by how far it is pushed, both ways', rises(steer) && other < -0.05, { 'at 0.3, 0.6, 1': steer, 'other way': round(other) })
    result.check('AC-1.14', 'controller: the triggers give gas and brake by how far they are pulled', rises(gas) && rises(brake), { gas, brake })

    // Changing hands in the middle of a drive, both ways, with no restart.
    await press(page, 'KeyR')
    const mix = []
    for (const device of ['keys', 'controller', 'keys', 'controller']) {
      const rows = await record(page, async () => {
        if (device === 'keys') { await page.keyboard.down('ArrowUp'); await sleep(500); await page.keyboard.up('ArrowUp') } else { await hands(page, { gas: 1 }); await sleep(500); await hands(page) }
      })
      mix.push(round(Math.max(...rows.map(row => row.gas))))
      await sleep(500)
    }
    result.check('AC-1.14', 'keys and controller take turns in one drive', mix.every(value => value > 0.2), mix)

    const views = [(await state(page)).raceCamera]
    for (const _ of [1, 2]) { await press(page, 'KeyC'); views.push((await state(page)).raceCamera) }
    result.check('AC-1.14', 'C changes camera and changes back', views[0] === 'chase' && views[1] === 'helmet' && views[2] === 'chase', views)

    // R from awkward places, in the real game.
    const spots = { 'on the wall': async () => pilot(page, frame => { const car = read(frame), aim = place(car.s + 5, 19); return toward({ x: aim.x, z: aim.z, speed: 9, lock })(frame) }, 6, (_, frame) => frame.car.scrape > 0.05),
      'on the infield': async () => pilot(page, toward({ x: 4, z: 12, speed: 8, lock }), 8, car => car.t < -8), 'spun': async () => { await hands(page, { steer: 1, gas: 1 }); await sleep(2000); await hands(page) } }
    for (const [name, go] of Object.entries(spots)) {
      await go()
      const was = read(await race(page))
      const rows = await record(page, async () => { await page.keyboard.press('KeyR', { delay: 40 }); await sleep(1200) })
      const good = rows.find(row => { const car = read(asFrame(row)); return car.t > 0.9 && car.t < 16.3 && car.up > 0.9 && car.speed < 0.5 && Math.abs(turnGap(car.heading, car.trackHeading)) < 0.2 })
      const live = await record(page, async () => { await page.keyboard.down('ArrowUp'); await sleep(900); await page.keyboard.up('ArrowUp') })
      result.check('AC-1.13', `R ${name}: back on the track, upright, stopped, the right way round within a second, controls live`, good && good.now - rows[0].now < 1000 && live.at(-1).speed > 0.5, { was: `t ${round(was.t, 1)}`, ms: good && Math.round(good.now - rows[0].now), then: `${round(live.at(-1).speed)} m/s` })
    }
  },

  async pause(page, { ctx, url }) {
    const drivingOn = async () => { await pilot(page, lane({ t: 8.5, speed: 13, lock }), 3) }
    const frozen = async (name, stop, go) => {
      await drivingOn()
      await page.evaluate(() => window.__tape.start())
      await page.keyboard.down('ArrowUp') // held while it pauses: it must not still be pressed afterwards
      await sleep(400)
      await stop()
      const paused = await until(page, { screen: 'pause' }, 2000)
      const before = await race(page)
      await sleep(2000)
      const after = await race(page)
      await page.keyboard.up('ArrowUp')
      const rows = (await page.evaluate(() => window.__tape.stop())).filter(row => !row.none && row.screen === 'pause')
      result.check('AC-1.15', `${name} pauses`, paused, (await state(page)).screen)
      if (!paused) return page.evaluate(() => window.__game.goto('race'))
      result.check('AC-1.15', `${name}: while paused nothing moves and the lap clock stops`, rows.length > 2 && stillness(rows.slice(1)) < 1e-9 && JSON.stringify(before.lap) === JSON.stringify(after.lap), { frames: rows.length, change: rows.length > 2 ? stillness(rows.slice(1)) : null, lap: after.lap })
      const on = await record(page, async () => { await go(); await sleep(700) })
      const running = on.filter(row => row.screen === 'race'), first = running[0]
      result.check('AC-1.15', `${name}: it carries on from the same spot and the same time`, running.length > 3 && Math.hypot(first.p[0] - after.car.position.x, first.p[2] - after.car.position.z) < 1.5 && (after.lap.current === null || first.lap.current - after.lap.current < 0.2) && stillness(running) > 0.05, running.length ? { jump: round(Math.hypot(first.p[0] - after.car.position.x, first.p[2] - after.car.position.z)), clock: [after.lap.current, first.lap.current] } : 'did not carry on')
      result.check('AC-1.15', `${name}: a key held when it paused is not stuck afterwards`, running.length > 3 && running.at(-1).gas < 0.05, round(running.at(-1)?.gas))
    }
    const resume = async () => { await page.evaluate(() => window.__game.goto('race')); await until(page, { screen: 'race' }) }
    // The clock has to be running, so cross the line first.
    await pilot(page, lane({ t: 8.5, speed: 13, lock }), 10, (_, frame) => frame.lap.current !== null && frame.lap.current > 0.5)
    result.check('AC-1.16', 'the lap clock runs after the first crossing', (await race(page)).lap.current > 0)
    await frozen('Esc', () => press(page, 'Escape'), () => press(page, 'Escape'))
    await resume()
    await frozen('Start', () => tap(page, 9), () => tap(page, 9))
    await resume()
    // Real loss of focus: Playwright normally pretends every page has focus, so that is switched off first.
    const session = await ctx.newCDPSession(page)
    await session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
    let other
    await frozen('losing window focus', async () => { other = await ctx.browser().newContext(); const page2 = await other.newPage(); await page2.goto(`${url}favicon.svg`).catch(() => {}); await page2.bringToFront(); await page2.mouse.click(50, 50); if (await page.evaluate(() => document.hasFocus())) { result.info('AC-1.15', 'the other window did not take focus; a blur event was sent instead', ''); await page.evaluate(() => window.dispatchEvent(new Event('blur'))) } },
      async () => { await other.close(); await page.bringToFront(); await session.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await resume() })
    await resume()
  },

  async lap(page) {
    // A real lap and a bit, timed by my own clock.
    const mine = lapCounter(), shown = []
    let last = null, before = null
    const rows = await record(page, () => pilot(page, lane({ t: 8.5, speed: 15, lock }), 75, (_, frame) => frame.lap.last !== null && frame.lap.current > 1))
    for (const row of rows) {
      mine.add(read(asFrame(row)), before === null ? 0 : counted(row.now - before))
      before = row.now
      if (row.lap.last !== last) { last = row.lap.last; shown.push({ game: round(last, 3), mine: round(mine.result.last, 3) }) }
    }
    if (shown.length === 1) shown[0].mine = round(mine.result.last, 3) // my crossing may show a frame after the game's
    result.check('AC-1.16', 'a whole lap counts, and its time matches a wall clock within 0.15 s, long frames counted as 0.1 s', shown.length === 1 && Math.abs(shown[0].game - shown[0].mine) < 0.15 && rows.at(-1).lap.best === last, shown)
    const rate = clockRate(rows.filter(row => row.lap.last === null))
    // The Lead's ruling: time lost in a frame over 0.1 s is dropped on purpose. A loss with no long frame on record is a fault.
    const gaps = rows.slice(1).map((row, i) => ({ ms: Math.round(row.now - rows[i].now), clock: round((row.lap.current ?? 0) - (rows[i].lap.current ?? 0), 3), at: round((row.now - rows[0].now) / 1000, 1) })), long = gaps.filter(item => item.ms > 100)
    result.check('AC-1.2', 'a second in the game is a second in the room, long frames counted as 0.1 s', Math.abs(rate - 1) < 0.02, { rate: round(rate, 4), 'frames over 0.1 s, and what the lap clock counted for each': long.slice(0, 12) })
    await page.screenshot({ path: result.file('lap.png') })
    // A stalled page must not make the car jump or change the drive's speed.
    const far = await record(page, async () => { await page.evaluate(() => { const end = performance.now() + 1500; while (performance.now() < end); }); await sleep(500) })
    const jump = Math.max(...far.slice(1).map((row, i) => Math.hypot(row.p[0] - far[i].p[0], row.p[2] - far[i].p[2])))
    result.info('AC-1.2', 'after a frozen page of 1.5 s, the furthest the car moved between two drawn frames', `${round(jump)} m at ${round(far[0].speed)} m/s`)
  },

  async hook(page) {
    const frame = await race(page)
    const wanted = { car: ['position', 'rotation', 'velocity', 'speed', 'slideAngle', 'steer', 'throttle', 'brake', 'engineRpm', 'scrape', 'wheels'], lap: ['current', 'last', 'best'] }
    const missing = Object.entries(wanted).flatMap(([key, names]) => names.filter(name => frame[key]?.[name] === undefined).map(name => `${key}.${name}`))
    const wheel = ['angle', 'spinSpeed', 'travel', 'slip', 'load', 'surface', 'onGround'].filter(name => frame.car.wheels?.some(item => item[name] === undefined))
    result.check('AC-1.21', 'the race state has everything in the contract', !missing.length && !wheel.length && frame.car.wheels.length === 4 && Array.isArray(frame.events), [...missing, ...wheel])
    const was = read(frame)
    await page.evaluate(() => {
      const { race: now } = window.__game
      for (const change of [() => { now.car.position.x = 999 }, () => { now.car.speed = 99 }, () => { now.car.velocity.x = 50 }, () => { now.lap.best = 1 }, () => { now.lap.last = 1 }, () => { window.__game.race = null }]) try { change() } catch { /* refusing is fine */ }
    })
    await sleep(300)
    const now = await race(page), car = now && read(now)
    result.check('AC-1.21', 'writing to it does not change the drive', now !== null && Math.hypot(car.x - was.x, car.z - was.z) < 1 && car.speed < 2 && now.lap.best === null, now && { moved: round(Math.hypot(car.x - was.x, car.z - was.z)), lap: now.lap })
    for (const [from, to, expect] of [['race', 'pause', 'pause'], ['pause', 'race', 'race'], ['race', 'menu', 'menu']]) {
      await page.evaluate(screen => window.__game.goto(screen), to)
      result.check('AC-1.21', `goto ${to} from ${from}`, await until(page, { screen: expect }), (await state(page)).screen)
    }
    await page.evaluate(() => window.__game.goto('pause'))
    await sleep(200)
    result.check('AC-1.21', 'goto pause does nothing without a drive', (await state(page)).screen === 'menu', (await state(page)).screen)
  },
}
if (options.only && !parts[options.only]) throw new Error(`--only must be one of ${Object.keys(parts)}`)
await withGame(options, async ({ url, browser }) => {
  for (const [name, part] of Object.entries(parts)) {
    if (options.only && options.only !== name) continue
    const opened = await openDrive(browser, url)
    if (name !== 'start' && !await startDrive(opened.page)) result.check('AC-1.21', 'the test hook starts a drive', false)
    else await part(opened.page, { ...opened, url }).catch(error => result.check('AC-1.42', `the ${name} part ran to its end`, false, error.message.split('\n')[0]))
    result.check('AC-1.42', `no errors in the ${name} part`, opened.log.problems.length === 0 && opened.log.outside.length === 0, [...opened.log.problems, ...opened.log.outside].join(' ; ') || 'none')
    await opened.close()
  }
})
result.save()
