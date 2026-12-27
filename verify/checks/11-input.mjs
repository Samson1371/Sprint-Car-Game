// AC-0.3, and the by-hand half of 0.4, 0.8 and 0.13. HEAVY: needs the machine.
// node 11-input.mjs --clone=<dir> [--only=mouse|keyboard|controller|switching] [--out=<dir>]
import path from 'node:path'
import { PAD, angleGap, aroundCar, openPage, ready, report, args, sleep, state, until, withGame } from './lib.mjs'
import { clickable, freePoint, gamepad, keyboard, mouse } from './devices.mjs'

const options = args()
const PARTS = ['mouse', 'keyboard', 'controller', 'switching']
if (options.only && !PARTS.includes(options.only)) throw new Error(`--only must be one of ${PARTS}`)
const wanted = part => !options.only || options.only === part
const result = report(options.only ? `11-input-${options.only}` : '11-input', options)
const ORBIT_KEYS = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyQ', 'KeyE', 'KeyJ', 'KeyL', 'KeyI', 'KeyK', 'KeyZ', 'KeyX', 'KeyR', 'KeyF', 'KeyC', 'KeyV',
  'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'PageUp', 'PageDown', 'BracketLeft', 'BracketRight', 'Comma', 'Period',
  'Shift+ArrowLeft', 'Shift+ArrowRight', 'Shift+ArrowUp', 'Shift+ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']

/** Keeps every frame's time, screen and pressed controller button, to explain a press the game didn't answer. */
const TRACE = `(() => { const rows = window.__trace = []; (function frame() { let down = -1; try { down = navigator.getGamepads()[0]?.buttons.findIndex(button => button.pressed) ?? -1 } catch {}
  rows.push([Math.round(performance.now()), window.__game?.state.screen, window.__game?.state.settings.quality, down]); if (rows.length > 4000) rows.shift(); requestAnimationFrame(frame) })()
  for (const name of ['blur', 'focus']) addEventListener(name, () => rows.push([Math.round(performance.now()), name])) })()`
const lately = page => page.evaluate(() => { const rows = window.__trace ?? [], end = performance.now(), out = []; let last = ''
  rows.forEach((row, i) => { if (row[0] < end - 2500) return; const text = JSON.stringify(row.slice(1)), gap = i ? row[0] - rows[i - 1][0] : 0; if (text !== last || gap > 90) out.push(`${Math.round(row[0] - end)} ms ${text}${gap > 90 ? ` after ${gap} ms without a frame` : ''}`); last = text }); return out })
/** What moving a control did to the camera, compared with the garage left alone for the same time. */
async function effect(page, move) {
  const rest = await aroundCar(page)
  await sleep(500)
  const before = await aroundCar(page)
  await move()
  const after = await aroundCar(page)
  if (!rest || !before || !after) return null
  const idle = angleGap(rest.angle, before.angle)
  return {
    spin: angleGap(before.angle, after.angle) - 2 * idle, rise: Math.abs(after.rise - before.rise),
    zoom: after.distance - before.distance, idle,
  }
}
const spun = (moved, limit = 0.08) => moved !== null && moved.spin > limit
const zoomed = (moved, limit = 0.08) => moved !== null && Math.abs(moved.zoom) > limit

async function useEverything(page, device, garage) {
  const say = (what, ok, got) => result.check('AC-0.3', `${device.name} alone: ${what}`, ok, got)
  const seen = { camera: new Set(), scheme: new Set(), quality: new Set(), volume: [] }
  const note = async () => {
    const now = await state(page)
    seen.camera.add(now.camera)
    seen.scheme.add(now.scheme)
    seen.quality.add(now.settings.quality)
    if (seen.volume.at(-1) !== now.settings.volume) seen.volume.push(now.settings.volume)
  }
  const bothWays = () => seen.volume.some((value, i) => value > seen.volume[i - 1]) && seen.volume.some((value, i) => value < seen.volume[i - 1])
  const done = {
    garage: () => seen.scheme.size === 3, track: () => seen.camera.size === 3, settings: () => seen.quality.size === 2 && bothWays(),
  }
  await note()
  for (const screen of ['garage', 'track', 'settings']) {
    if (!say(`opens ${screen} from the menu`, await device.enter(screen))) continue
    if (screen === 'garage') await garage(say)
    await device.walk(screen, note, done[screen])
    await page.screenshot({ path: result.file(`${device.name}-${screen}.png`) })
    if ((await state(page)).screen === screen || await device.enter(screen)) {
      const went = await device.back(), at = (await state(page)).screen, trace = went ? null : await lately(page)
      say(`goes back from ${screen}`, went, went ? at : { at, 'half a second later': await sleep(500).then(async () => (await state(page)).screen), trace })
    }
    else say(`goes back from ${screen}`, false, 'could not return to the screen to try')
  }
  say('reaches all three cameras', seen.camera.size === 3, [...seen.camera])
  say('reaches all three paint schemes', seen.scheme.size === 3, [...seen.scheme])
  say('sets both qualities', seen.quality.size === 2, [...seen.quality])
  say('turns volume up and down', bothWays(), seen.volume.map(value => +value.toFixed(2)))
  const kept = (await state(page)).settings
  await page.reload()
  await ready(page)
  result.check('AC-0.4', `settings chosen with ${device.name} are kept after a reload`, JSON.stringify((await state(page)).settings) === JSON.stringify(kept), kept)
}

await withGame(options, async ({ url, browser }) => {
  const errors = (name, log) => result.check('AC-0.16', `no errors during the ${name} run`, log.problems.length === 0, log.problems.join(' ; ') || 'none')

  if (wanted('mouse')) { // Mouse
    const { page, log, close } = await openPage(browser, url)
    const device = mouse(page)
    result.info('AC-0.3', 'clickable on the menu', (await clickable(page)).map(item => item.text))
    const drive = await page.evaluate(() => {
      const item = [...document.body.querySelectorAll('*')].filter(node => /^\s*drive\b/i.test(node.innerText ?? '')).at(-1)
      const box = item?.getBoundingClientRect()
      return box && { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    })
    if (result.check('AC-0.6', 'Drive is on the menu', Boolean(drive))) {
      await device.click(drive.x, drive.y)
      result.check('AC-1.39', 'clicking Drive starts a drive', await until(page, { screen: 'race' }))
      await page.evaluate(() => window.__game.goto('menu'))
      await until(page, { screen: 'menu' })
    }
    await useEverything(page, device, async say => {
      const spot = await freePoint(page)
      if (!say('there is open picture to drag on in the garage', Boolean(spot))) return
      const turn = await effect(page, async () => {
        await page.mouse.move(spot.x, spot.y)
        await page.mouse.down()
        await page.mouse.move(spot.x + 200, spot.y, { steps: 12 })
        await page.mouse.up()
      })
      say('spins the car by dragging', spun(turn), turn)
      await page.mouse.move(spot.x, spot.y)
      for (const [name, amount] of [['in', -240], ['out', 240]]) {
        const moved = await effect(page, async () => { await page.mouse.wheel(0, amount); await sleep(500) })
        say(`zooms ${name} with the wheel`, zoomed(moved) && Math.sign(moved.zoom) === Math.sign(amount), moved)
      }
    })
    errors('mouse', log)
    await close()
  }

  if (wanted('keyboard')) { // Keyboard
    const { page, log, close } = await openPage(browser, url)
    await useEverything(page, keyboard(page), async say => {
      const found = {}
      for (const key of ORBIT_KEYS) {
        const moved = await effect(page, async () => {
          const chord = key.split('+')
          for (const part of chord) await page.keyboard.down(part)
          await sleep(500)
          for (const part of chord.toReversed()) await page.keyboard.up(part)
          await sleep(200)
        })
        if (spun(moved)) found[key] = 'spin'
        else if (zoomed(moved)) found[key] = moved.zoom < 0 ? 'zoom in' : 'zoom out'
        const kinds = Object.values(found)
        if (['spin', 'zoom in', 'zoom out'].every(kind => kinds.includes(kind))) break
        if ((await state(page)).screen !== 'garage') await page.evaluate(() => window.__game.goto('garage'))
      }
      const kinds = Object.values(found)
      say('spins the car', kinds.includes('spin'), found)
      say('zooms in and out', kinds.includes('zoom in') && kinds.includes('zoom out'), found)
      result.look('AC-0.3', 'the garage tells the player these keys', await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 400)))
    })
    errors('keyboard', log)
    await close()
  }

  if (wanted('controller')) { // Controller, plugged in after the page has loaded
    const { page, log, close } = await openPage(browser, url, { init: [PAD, TRACE] })
    await page.evaluate(() => window.__pad.plug(true))
    await useEverything(page, gamepad(page), async say => {
      const push = (kind, index, value) => effect(page, async () => {
        await page.evaluate(input => window.__pad[input.kind](input.index, input.value), { kind, index, value })
        await sleep(600)
        await page.evaluate(input => window.__pad[input.kind](input.index, 0), { kind, index })
        await sleep(200)
      })
      const left = await push('axis', 2, -1), right = await push('axis', 2, 1)
      say('spins the car both ways with the right stick', spun(left) && spun(right), { left, right })
      const one = await push('button', 6, 1), two = await push('button', 7, 1)
      say('zooms both ways with the triggers', zoomed(one) && zoomed(two) && Math.sign(one.zoom) !== Math.sign(two.zoom), { left: one, right: two })
    })
    await page.evaluate(() => window.__pad.plug(true)) // the reload unplugged it
    await sleep(300)
    // The left stick moves through menus too.
    const before = await page.screenshot()
    await page.evaluate(() => window.__pad.axis(1, 1))
    await sleep(200)
    await page.evaluate(() => window.__pad.axis(1, 0))
    await sleep(300)
    result.look('AC-0.3', 'left stick moves the menu selection', `picture changed: ${!before.equals(await page.screenshot({ path: result.file('controller-stick.png') }))}`)
    errors('controller', log)
    await close()
  }

  if (wanted('controller')) { // Sound with a controller only
    // Playwright's own calls into a page count as a click for Chrome's sound rule. So the page presses the
    // pretend controller by itself, nothing is called until it has finished, and the page keeps the log.
    const context = await browser.newContext()
    const page = await context.newPage()
    await page.addInitScript({ path: path.join(import.meta.dirname, 'probe.js') })
    await page.addInitScript(PAD)
    await page.addInitScript(() => {
      window.__sound = []
      const wait = setInterval(() => {
        if (!window.__game?.ready) return
        clearInterval(wait)
        window.__pad.plug(true)
        const presses = [13, 0, 1, 13, 0, 1]
        presses.forEach((button, i) => {
          setTimeout(() => window.__pad.button(button, 1), 500 + i * 500)
          setTimeout(() => window.__pad.button(button, 0), 700 + i * 500)
        })
        setTimeout(() => window.__sound.push({ clicked: navigator.userActivation.hasBeenActive, screen: window.__game.state.screen, audio: window.__probe.audio(), media: window.__probe.media() }), 5500)
      }, 100)
    })
    await page.goto(url)
    await sleep(15_000)
    const heard = await page.evaluate(() => window.__sound)
    result.info('AC-0.13', 'sound with controller presses only; blocked by Chrome is a known limit, not a FAIL', heard.length ? heard[0] : 'the game was not ready in time, measure again')
    await context.close()
  }

  if (wanted('switching')) { // Switching between devices, every order, no reload
    const { page, log, close } = await openPage(browser, url, { init: [PAD, 'window.__pad.plug(true)'] })
    const devices = { m: mouse(page), k: keyboard(page), g: gamepad(page) }
    const screens = ['garage', 'track', 'settings']
    for (const [turn, key] of [...'mkgkmgm'].entries()) {
      const device = devices[key], screen = screens[turn % 3]
      const opened = await device.enter(screen)
      result.check('AC-0.3', `switching, turn ${turn + 1}: ${device.name} opens ${screen} and goes back`, opened && await device.back())
    }
    // Change hands in the middle of a screen. A clicked slider must not swallow the keys.
    await devices.m.enter('settings')
    const slider = (await clickable(page)).find(item => item.slider) ?? await devices.m.byText(/volume/i)
    if (slider) await devices.m.click(slider.left + slider.width * 0.4, slider.y)
    for (const device of [devices.k, devices.g]) {
      const seen = new Set(), volumes = new Set()
      await device.walk('settings', async () => {
        const { settings } = await state(page)
        seen.add(settings.quality)
        volumes.add(settings.volume)
      }, () => seen.size === 2 && volumes.size > 1)
      result.check('AC-0.3', `${device.name} takes over in settings after a mouse click`, seen.size === 2 && volumes.size > 1, { quality: [...seen], volumes: volumes.size })
      if (slider) await devices.m.click(slider.left + slider.width * 0.6, slider.y)
    }
    await page.evaluate(() => window.__pad.plug(false))
    await sleep(300)
    result.check('AC-0.3', 'keyboard still goes back after the controller is unplugged', await devices.k.back() && await until(page, { screen: 'menu' }))
    errors('switching', log)
    await close()
  }
})
result.save()
