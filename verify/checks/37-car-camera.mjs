// AC-1.31 to 1.35 from what is really drawn, and 1.41. HEAVY: needs the machine.
// node 37-car-camera.mjs --clone=<dir> [--only=paint|parts|chase|helmet|dirt] [--quality=high] [--out=<dir>]
import { args, difference, picture, report, show, withGame } from './lib.mjs'
import { DEGREES, lane, read, slider, toward } from './drivers.mjs'
import { WALL, locate, place, turnGap } from './track.mjs'
import { between, look, rolled } from './view3d.mjs'
import { LOCK, hands, openDrive, pilot, press, race, sleep, startDrive, state } from './drive.mjs'

const options = args()
const result = report(options.only ? `37-car-camera-${options.only}` : '37-car-camera', options)
const round = (value, digits = 2) => value === null || value === undefined ? null : +value.toFixed(digits)
const share = (list, test) => list.length ? list.filter(test).length / list.length : 0, middle = list => list.toSorted((a, b) => a - b)[list.length >> 1]
const lock = LOCK

const moment = page => page.evaluate(() => ({ view: window.__probe.camera(true), race: window.__game.race && JSON.parse(JSON.stringify(window.__game.race)) }))
/** Drives and looks at the picture several times a second. */
async function watch(page, driver, seconds, extra) {
  const seen = []
  let last = 0
  await pilot(page, driver, seconds, async () => { if (Date.now() - last < 120) return; last = Date.now(); const now = await moment(page), found = look(now); if (found) seen.push({ ...found, car: read(now.race), race: now.race, more: await extra?.() }) })
  return seen
}
const donut = side => () => ({ steer: side, gas: 1 })
const wallRun = frame => { const car = read(frame), aim = place(car.s + 9, 18.2); return toward({ x: aim.x, z: aim.z, speed: 11, lock })(frame) }

const parts = {
  async paint(page) {
    // The paint is what changes between two schemes. Its average color in the drive must match the same scheme in the garage.
    const garage = [], driving = []
    for (const scheme of [0, 1, 2]) {
      await page.evaluate(() => window.__game.goto('menu'))
      await show(page, { screen: 'garage' }); await page.evaluate(value => window.__game.setScheme(value), scheme); await sleep(1200)
      garage.push(await picture(page, result.file(`garage-${scheme}.png`)))
      await startDrive(page); await sleep(1500)
      driving.push(await picture(page, result.file(`drive-${scheme}.png`)))
    }
    const tint = pictures => { // average color, without its brightness, of every spot that differs between schemes
      const [a, b, c] = pictures.map(item => item.data), sums = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
      let count = 0
      for (let i = 0; i < a.length; i += 4) {
        const gap = (p, q) => Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]))
        if (gap(a, b) < 40 || gap(b, c) < 40 || gap(a, c) < 40) continue
        count++
        for (const [n, data] of [a, b, c].entries()) for (let k = 0; k < 3; k++) sums[n][k] += data[i + k]
      }
      return { count, colors: sums.map(sum => { const mean = sum.reduce((x, y) => x + y, 0) / 3 || 1; return sum.map(value => round(value / mean - 1)) }) }
    }
    const one = tint(garage), two = tint(driving), far = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]))
    const best = two.colors.map(color => one.colors.map((other, i) => [far(color, other), i]).sort((a, b) => a[0] - b[0])[0][1])
    result.check('AC-1.31', 'the car on the track changes paint with the garage', two.count > 300 && difference(driving[0], driving[1]) > 0.001, `${two.count} spots differ`)
    result.check('AC-1.31', 'each paint in the drive is nearest to the same paint in the garage', best.join() === '0,1,2', { garage: one.colors, drive: two.colors, nearest: best })
    result.look('AC-1.31', 'it is the garage car: compare garage-*.png with drive-*.png', '')
  },

  async parts(page) {
    const seen = [...await watch(page, lane({ t: 8.5, speed: 9, lock }), 5), ...await watch(page, slider({ lock, t: 7.5 }), 12), ...await watch(page, donut(1), 3)]
    if (!result.check('AC-1.32', 'the car is drawn in separate parts while driving', seen.length > 20 && seen.every(item => item.parts >= 6), `${seen.length} moments, ${Math.min(...seen.map(item => item.parts))} parts at least`)) return
    const corners = ['fl', 'fr', 'rl', 'rr']
    result.check('AC-1.32', 'all four wheels are drawn at their hubs', seen.every(item => corners.every(corner => item.wheels[corner])))
    const whole = seen.filter(item => corners.every(corner => item.wheels[corner]))
    const steerGap = whole.map(item => Math.max(...['fl', 'fr'].map(corner => Math.abs(item.wheels[corner].steer - item.race.car.steer))) * DEGREES)
    result.check('AC-1.32', 'front wheels point where the simulation steers them', middle(steerGap) < 2 && Math.max(...whole.map(item => Math.abs(item.race.car.steer))) > 0.1, `middle ${round(middle(steerGap))} degrees off, worst ${round(Math.max(...steerGap))}`)
    // Turned by the simulation's angle: the difference stays the same from one moment to the next.
    const offsets = corners.map((corner, i) => whole.map(item => rolled(item.wheels[corner]) - item.race.car.wheels[i].angle))
    const spin = offsets.map(list => middle(list.map(value => Math.abs(turnGap(value, list[0])))) * DEGREES)
    result.check('AC-1.32', 'wheels are turned by the simulation\'s angle, each its own', spin.every(value => value < 4) && whole.some(item => Math.abs(item.race.car.wheels[0].angle) > 6), spin.map(value => `${round(value)} degrees off`))
    const travel = corners.map((corner, i) => { const list = whole.map(item => item.wheels[corner].travel - item.race.car.wheels[i].travel), base = middle(list); return { off: round(middle(list.map(value => Math.abs(value - base))) * 1000, 1), moves: round((Math.max(...whole.map(item => item.wheels[corner].travel)) - Math.min(...whole.map(item => item.wheels[corner].travel))) * 1000, 0) } })
    result.check('AC-1.32', 'wheels move up and down by the simulation\'s travel, 8 mm or more', travel.every(item => item.off < 8 && item.moves >= 8), travel.map((item, i) => `${corners[i]} ${item.off} mm off, moves ${item.moves} mm`))
    const lean = whole.map(item => item.lean).filter(value => value !== null), up = whole.map(item => item.car.up)
    result.check('AC-1.32', 'the body leans as the simulation says', lean.length > 10 && middle(lean) < 1, lean.length ? `middle ${round(middle(lean))} degrees off; tips up to ${round(Math.acos(Math.min(...up)) * DEGREES, 1)} degrees` : 'could not find the ground in the picture')
    result.look('AC-1.32', 'roll and pitch can be seen: chase pictures', '')
  },

  async chase(page) {
    const calm = await watch(page, lane({ t: 8.5, speed: 13, lock }), 6), sliding = await watch(page, slider({ lock, t: 7.5 }), 22)
    await page.screenshot({ path: result.file('chase-slide.png') })
    await press(page, 'KeyR'); const wall = await watch(page, wallRun, 12)
    await page.screenshot({ path: result.file('chase-wall.png') })
    const spun = []
    for (const side of [1, -1]) { await pilot(page, wallRun, 4); spun.push(...await watch(page, donut(side), 4)); await press(page, 'KeyR') }
    const all = [...calm, ...sliding, ...wall, ...spun], ground = item => item.camera[1] - (item.race.car.position.y - 0.05)
    if (!result.check('AC-1.33', 'the car is in the chase picture', calm.length > 10 && sliding.length > 20, { calm: calm.length, sliding: sliding.length, wall: wall.length, spun: spun.length })) return
    const heights = calm.map(ground), far = calm.map(item => Math.hypot(item.at[0], item.at[2]))
    result.check('AC-1.33', 'low and close: under 3 m up and under 8 m away (my limits)', middle(heights) < 3 && middle(far) < 8 && middle(far) > 2, `${round(middle(heights))} m up, ${round(middle(far))} m away`)
    // In a slide the camera should look along the way the car goes, not along its nose.
    const flat = item => Math.atan2(item.forward[0], item.forward[2])
    const slides = [...sliding, ...spun].filter(item => Math.abs(item.car.slide) > 10 / DEGREES && Math.abs(item.car.slide) < 75 / DEGREES && item.car.speed > 6), course = slides.map(item => Math.abs(turnGap(flat(item), item.car.course)) * DEGREES), nose = slides.map(item => Math.abs(turnGap(flat(item), item.car.heading)) * DEGREES)
    result.check('AC-1.33', 'in a slide it follows where the car goes, not where it points', slides.length > 8 && share(slides.map((_, i) => course[i] < nose[i]), Boolean) > 0.75, slides.length ? `${slides.length} moments: ${round(middle(course), 1)} degrees from the way it goes, ${round(middle(nose), 1)} from the way it points; slide ${round(middle(slides.map(item => item.car.slide)) * DEGREES, 1)}` : 'my driver never slid far enough')
    const places = all.map(item => ({ t: locate(item.camera[0], item.camera[2]).t, up: ground(item), s: round(item.car.s, 0) }))
    const out = places.filter(item => item.t > WALL), under = places.filter(item => item.up < 0.2)
    result.check('AC-1.33', 'never through the wall, also rubbing along it and spinning beside it', out.length === 0 && wall.some(item => item.car.t > 15), `furthest out ${round(Math.max(...places.map(item => item.t)))} m, wall at ${WALL}; ${out.length} of ${places.length} moments outside`)
    result.check('AC-1.33', 'never through the ground', under.length === 0, `lowest ${round(Math.min(...places.map(item => item.up)))} m over the car's own ground`)
  },

  async helmet(page) {
    await press(page, 'KeyC')
    if (!result.check('AC-1.34', 'C gives the helmet camera', (await state(page)).raceCamera === 'helmet')) return
    const seen = [...await watch(page, lane({ t: 8.5, speed: 13, lock }), 6), ...await watch(page, slider({ lock, t: 7.5 }), 14)]
    await page.screenshot({ path: result.file('helmet.png') })
    result.check('AC-1.34', 'it stays at the driver\'s head the whole time', seen.length > 10 && seen.every(({ at: [x, y, z] }) => Math.abs(x) < 0.35 && y > 0.7 && y < 1.7 && z > -1.1 && z < 0.7), seen.length ? { moments: seen.length, at: seen[0].at.map(value => round(value)) } : 'car not found in the picture')
    const off = seen.map(item => between([item.forward[0], 0, item.forward[2]], [Math.sin(item.car.heading), 0, Math.cos(item.car.heading)]))
    result.check('AC-1.34', 'and looks forward, within 35 degrees of the nose', off.length > 0 && Math.max(...off) < 35, `${round(middle(off), 1)} degrees, ${round(Math.max(...off, 0), 1)} at most`)
    result.look('AC-1.34', 'the driver can see the track: helmet.png', '')
  },

  async dirt(page) {
    // Sprites or points come and go with the dirt, so what is drawn at one place changes. The pictures decide.
    const count = () => page.evaluate(() => window.__probe.counts())
    const rows = {}
    await sleep(1500); rows.standing = await count(); await page.screenshot({ path: result.file('dirt-0-standing.png') })
    for (const [name, driver, seconds] of [['1-straight', lane({ t: 8.5, speed: 13, lock }), 6], ['2-full-gas', donut(1), 2.5]]) {
      const seen = await watch(page, driver, seconds, count), slid = seen.toSorted((a, b) => Math.max(...b.race.car.wheels.map(wheel => wheel.slip)) - Math.max(...a.race.car.wheels.map(wheel => wheel.slip)))[0]
      await page.screenshot({ path: result.file(`dirt-${name}.png`) })
      rows[name] = slid && { ...slid.more, slip: round(Math.max(...slid.race.car.wheels.map(wheel => wheel.slip)), 1) }
    }
    // Up to speed on the straight, then turned in with full gas. Each picture is taken as the slide passes its angle.
    // Steering help keeps slides small, so it is off for these.
    await page.evaluate(() => window.__game.setSettings({ steeringHelp: 0 }))
    const rear = frame => round(Math.max(...frame.car.wheels.slice(2).map(wheel => Math.abs(wheel.slip))), 1)
    for (const [name, degrees] of [['3-slide-small', 8], ['4-slide', 20], ['5-slide-big', 35]]) {
      let shot = null
      await press(page, 'KeyR')
      await pilot(page, lane({ t: 8.5, speed: 15, lock }), 25, car => car.speed > 14 && !car.turn)
      await pilot(page, donut(1), 4, async (car, frame) => {
        if (car.slide * DEGREES < degrees || car.slide * DEGREES > degrees + 25) return false // more: it already spun
        await page.screenshot({ path: result.file(`dirt-${name}.png`) })
        const now = await race(page)
        shot = { slide: [round(car.slide * DEGREES, 0), round(read(now).slide * DEGREES, 0)], speed: round(car.speed, 1), 'rear slip': [rear(frame), rear(now)] }
        return true
      })
      result.check('AC-1.35', `a picture of a slide past ${degrees} degrees was taken (my driving, not the game)`, shot !== null, shot)
    }
    result.info('AC-1.35', 'what is drawn at the most slip in each', rows)
    result.look('AC-1.35', 'none standing, a little on the straight, more the bigger the slide: dirt-*.png', '')
  },
}
if (options.only && !parts[options.only]) throw new Error(`--only must be one of ${Object.keys(parts)}`)
await withGame(options, async ({ url, browser }) => {
  for (const [name, part] of Object.entries(parts)) {
    if (options.only && options.only !== name) continue
    const opened = await openDrive(browser, url), { page } = opened
    if (options.quality) { await page.evaluate(quality => window.__game.setSettings({ quality }), options.quality); await sleep(10_000) }
    if (name !== 'paint') await startDrive(page)
    await part(page).catch(error => result.check('AC-1.42', `the ${name} part ran to its end`, false, error.message.split('\n')[0]))
    await hands(page)
    result.check('AC-1.42', `no errors in the ${name} part`, opened.log.problems.length === 0, opened.log.problems.join(' ; ') || 'none')
    await opened.close()
  }
  if (!options.only && !options.quality) { // AC-1.41: High loads and draws while driving
    const { page, log, close } = await openDrive(browser, url), drawn = () => page.evaluate(() => window.__game.stats().triangles)
    await startDrive(page); await sleep(1500)
    const low = await drawn()
    await page.evaluate(() => window.__game.setSettings({ quality: 'high' }))
    const came = await page.waitForFunction(before => window.__game.stats().triangles > before * 1.5, low, { timeout: 90_000 }).then(() => true, () => false)
    const seen = await watch(page, lane({ t: 8.5, speed: 11, lock }), 10)
    await page.screenshot({ path: result.file('high-drive.png') })
    result.check('AC-1.41', 'High loads during a drive, and the drive goes on', came && seen.length > 5 && (await race(page)) !== null, `${low} to ${await drawn()} triangles, ${seen.length} moments`)
    result.look('AC-1.41', 'High draws correctly while driving: high-drive.png', '')
    result.check('AC-1.42', 'no errors on High', log.problems.length === 0, log.problems.join(' ; ') || 'none')
    await close()
  }
})
result.save()
