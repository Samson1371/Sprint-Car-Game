// AC-0.3, 0.8, 0.13, 0.15, 0.16 under rough handling. HEAVY: needs the machine.
// node 15-rough-play.mjs --clone=<dir> [--seed=1] [--out=<dir>]
import { spawn } from 'node:child_process'
import path from 'node:path'
import { PAD, VIEWS, angleGap, args, aroundCar, openPage, ready, report, show, sleep, state, until, withGame } from './lib.mjs'
import { freePoint, keyboard, mouse } from './devices.mjs'

const options = args()
const result = report('15-rough-play', options)
let next = Number(options.seed ?? 1)
const random = () => (next = (next * 48271) % 2147483647) / 2147483647
const pick = list => list[Math.floor(random() * list.length)]

// The dev and preview scripts answer. Vite is started directly so that its exact PID is ours to stop.
for (const [name, extra] of [['dev', []], ['preview', ['preview']]]) {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...extra, '--port', '4176', '--strictPort', '--host', '127.0.0.1'], { cwd: path.resolve(options.clone), stdio: 'ignore' })
  let status = 0
  for (let i = 0; i < 40 && status !== 200; i++) {
    await sleep(250)
    status = await fetch('http://127.0.0.1:4176/').then(answer => answer.status, () => 0)
  }
  result.check('AC-0.1', `vite ${name} serves the game`, status === 200, `HTTP ${status}, PID ${server.pid}`)
  const gone = new Promise(resolve => server.once('exit', resolve))
  server.kill()
  await gone
}

await withGame(options, async ({ url, browser }) => {
  const { page, log, close } = await openPage(browser, url, { init: [PAD, 'window.__pad.plug(true)'] })
  const moves = async () => {
    const one = await aroundCar(page)
    await sleep(700)
    const two = await aroundCar(page)
    return angleGap(one.angle, two.angle) + Math.abs(one.distance - two.distance)
  }
  await show(page, VIEWS[1])
  await sleep(1500)
  result.info('AC-0.8', 'garage left alone, movement in 0.7 s', (await moves()).toFixed(4))

  // The window loses focus while a key is down: the key's release never arrives.
  await page.keyboard.down('KeyA')
  await sleep(300)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await sleep(900)
  result.check('AC-0.3', 'a key held when the window loses focus does not keep spinning the car', await moves() < 0.05)
  await page.keyboard.up('KeyA')

  // A drag let go outside the window, then the mouse comes back with no button down.
  const spot = await freePoint(page)
  await page.mouse.move(spot.x, spot.y)
  await page.mouse.down()
  await page.mouse.move(spot.x + 100, spot.y, { steps: 4 })
  await page.mouse.move(-20, spot.y, { steps: 4 })
  await page.mouse.up()
  await sleep(1200)
  const before = await aroundCar(page)
  await page.mouse.move(spot.x - 200, spot.y, { steps: 4 })
  await page.mouse.move(spot.x + 200, spot.y, { steps: 8 })
  await sleep(300)
  result.check('AC-0.3', 'a drag let go outside the window has ended', angleGap(before.angle, (await aroundCar(page)).angle) < 0.05)

  // A drag that starts on a button is not a spin.
  const back = await mouse(page).byText(/back/i)
  await page.mouse.move(back.x, back.y)
  await page.mouse.down()
  await page.mouse.move(back.x + 300, back.y - 200, { steps: 6 })
  await page.mouse.up()
  await sleep(300)
  result.check('AC-0.3', 'a drag that starts on a button does not spin the car', (await state(page)).screen === 'garage' && angleGap(before.angle, (await aroundCar(page)).angle) < 0.05)

  // Mash everything, with quality flipping in the middle of it.
  const heap = () => page.evaluate(() => performance.memory.usedJSHeapSize / 1e6)
  const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyQ', 'KeyE', 'Space', 'Tab']
  const pressed = []
  for (let i = 0; i < 220; i++) {
    const roll = random()
    if (roll < 0.6) { const key = pick(KEYS); pressed.push(key); await page.keyboard.press(key, { delay: 10 + random() * 40 }) }
    else if (roll < 0.75) await page.mouse.click(random() * 1280, random() * 720)
    else if (roll < 0.95) {
      const button = pick([0, 1, 12, 13, 14, 15])
      await page.evaluate(index => window.__pad.button(index, 1), button)
      await sleep(40)
      await page.evaluate(index => window.__pad.button(index, 0), button)
    } else await page.evaluate(quality => window.__game.setSettings({ quality }), pick(['low', 'high']))
  }
  await sleep(1500)
  result.check('AC-0.16', 'no errors after 220 mixed presses and clicks', log.problems.length === 0, log.problems.join(' ; ') || `seed ${options.seed ?? 1}`)
  const keys = keyboard(page)
  let home = false
  for (let i = 0; i < 4 && !home; i++) { // the mashing may have ended in a drive, or in Settings behind the pause screen
    const now = (await state(page)).screen
    home = now === 'menu' || (['race', 'pause'].includes(now) ? await keys.quitDrive() : (await keys.press('back'), await until(page, { screen: 'menu' })))
  }
  result.check('AC-0.3', 'the game still answers afterwards', home && await keys.enter('garage') && await keys.back())

  // Flip quality again and again: the picture must survive and memory must not climb.
  const resources = []
  for (let i = 0; i < 8; i++) {
    await page.evaluate(quality => window.__game.setSettings({ quality }), i % 2 ? 'low' : 'high')
    await sleep(i < 4 ? 1600 : 1100)
    if (i % 2) resources.push(Math.round(await heap()))
  }
  result.info('AC-0.13', 'script memory after each High to Low flip, MB', resources)
  result.check('AC-0.16', 'graphics survive eight quality flips', !await page.evaluate(() => window.__probe.lost()) && log.problems.length === 0, log.problems.join(' ; ') || 'none')

  // Start with High saved from the last visit.
  await page.evaluate(() => window.__game.setSettings({ quality: 'high' }))
  await sleep(500)
  const started = Date.now()
  await page.reload()
  await ready(page)
  result.check('AC-0.15', 'a reload with High saved starts in High', (await state(page)).settings.quality === 'high', `ready in ${((Date.now() - started) / 1000).toFixed(1)} s from this machine's own disk`)
  for (const view of VIEWS.slice(1, 5)) { await show(page, view); await sleep(700) }
  await page.screenshot({ path: result.file('high-first.png') })
  result.check('AC-0.16', 'no errors starting in High', log.problems.length === 0, log.problems.join(' ; ') || 'none')

  // Not an AC: what the owner may see in a bigger window.
  await page.evaluate(() => window.__game.setSettings({ quality: 'low' }))
  await page.setViewportSize({ width: 1920, height: 1080 })
  await sleep(2500)
  for (const view of [VIEWS[1], VIEWS[3], VIEWS[4]]) {
    await show(page, view)
    await sleep(1200)
    const fps = await page.evaluate(async () => (await window.__game.measure(3)).averageFps)
    result.info('extra', `Low at 1920x1080, ${view.name}, 3 s with my probe running`, `${fps.toFixed(0)} fps`)
    if (view.name === 'garage') await page.screenshot({ path: result.file('1080-garage.png') })
  }
  await close()
})
result.save()
