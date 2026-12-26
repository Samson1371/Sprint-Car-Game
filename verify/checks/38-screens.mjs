// AC-1.39 and the browser half of 1.9: every new screen with each device alone. HEAVY: needs the machine.
// node 38-screens.mjs --clone=<dir> [--only=mouse|keyboard|controller] [--out=<dir>]
import { args, ready, report, withGame } from './lib.mjs'
import { clickable, gamepad, keyboard, mouse } from './devices.mjs'
import { openDrive, press, race, sleep, startDrive, state, tap, until } from './drive.mjs'

const options = args()
const result = report(options.only ? `38-screens-${options.only}` : '38-screens', options)
const DEVICES = { mouse, keyboard, controller: gamepad }

/** Picks the item that leads to a screen. A mouse goes by the words, the others try each place in the list. */
async function choose(page, device, words, screen) {
  const here = (await state(page)).screen
  if (device.name === 'mouse') {
    const item = await device.byText(words)
    if (item) await device.click(item.x, item.y)
    return until(page, { screen })
  }
  for (let steps = 0; steps < 6; steps++) {
    for (let i = 0; i < steps; i++) await device.press('down')
    await device.press('accept')
    if (await until(page, { screen }, 400)) return true
    if ((await state(page)).screen !== here) { await page.evaluate(name => window.__game.goto(name), here); await until(page, { screen: here }) } else for (let i = 0; i < steps; i++) await device.press('up')
  }
  return false
}
/** Moves the steering help to both ends. */
async function moveHelp(page, device) {
  const help = async () => (await state(page)).settings.steeringHelp, seen = []
  if (device.name === 'mouse') {
    for (const slider of (await clickable(page)).filter(item => item.slider)) {
      const before = await help()
      for (const share of [0, 1, 0.3]) { await page.mouse.move(slider.left + slider.width / 2, slider.y); await page.mouse.down(); await page.mouse.move(share === 0 ? slider.left - 30 : share === 1 ? slider.left + slider.width + 30 : slider.left + slider.width * share, slider.y, { steps: 8 }); await page.mouse.up(); await sleep(150); seen.push(await help()) }
      if (seen.some(value => value !== before)) break
      seen.length = 0
    }
    return seen
  }
  for (let row = 0; row < 8; row++) {
    const before = await help()
    await device.press('left')
    if (await help() !== before || (await device.press('right'), await help() !== before)) {
      for (const way of ['left', 'right']) { let last = null; for (let i = 0; i < 110 && last !== await help(); i++) { last = await help(); await device.press(way) } seen.push(await help()) }
      for (let i = 0; i < 4; i++) await device.press('left')
      seen.push(await help())
      return seen
    }
    await device.press('down')
  }
  return seen
}

await withGame(options, async ({ url, browser }) => {
  for (const [name, make] of Object.entries(DEVICES)) {
    if (options.only && options.only !== name) continue
    const { page, log, close } = await openDrive(browser, url, { plugged: name === 'controller' })
    const device = make(page), say = (what, ok, got) => result.check('AC-1.39', `${name} alone: ${what}`, ok, got)
    result.check('AC-1.39', `${name}: the menu no longer says "Coming in stage 1"`, !/coming in stage 1/i.test(await page.evaluate(() => document.body.innerText)))
    if (!say('Drive on the menu starts a drive', await choose(page, device, /^\s*drive\b/i, 'race'))) await startDrive(page)
    await sleep(600)
    const pause = async () => { if (name === 'controller') await tap(page, 9); else await press(page, 'Escape'); return until(page, { screen: 'pause' }) }
    say('pauses', await pause())
    await page.screenshot({ path: result.file(`${name}-pause.png`) })
    if (say('opens Settings from the pause screen', await choose(page, device, /settings/i, 'settings'))) {
      const clock = JSON.stringify((await race(page))?.car.position)
      await page.screenshot({ path: result.file(`${name}-settings.png`) })
      const seen = await moveHelp(page, device)
      say('steering help goes to 0 and to 100%', seen.includes(0) && seen.includes(1), seen)
      say('the drive waits meanwhile', JSON.stringify((await race(page))?.car.position) === clock)
      if (name === 'mouse') { const item = await device.byText(/\b(back|return|close|done)\b|^[×✕←]/i); if (item) await device.click(item.x, item.y) } else await device.press('back')
      say('Back from there returns to the pause screen', await until(page, { screen: 'pause' }), (await state(page)).screen)
    }
    if ((await state(page)).screen !== 'pause') { await page.evaluate(() => window.__game.goto('race')); await pause() }
    say('Resume goes on with the same drive', await choose(page, device, /resume|continue|carry on/i, 'race') && await race(page) !== null)
    await pause()
    say('Quit ends the drive and shows the menu', await choose(page, device, /quit|menu|exit/i, 'menu') && await race(page) === null, { screen: (await state(page)).screen, drive: await race(page) !== null })
    if ((await state(page)).screen !== 'menu') await page.evaluate(() => window.__game.goto('menu'))
    say('and Drive works again', await choose(page, device, /^\s*drive\b/i, 'race'))
    const { settings } = await state(page)
    await page.reload(); await ready(page)
    result.check('AC-1.9', `steering help set with the ${name} is kept after a reload`, (await state(page)).settings.steeringHelp === settings.steeringHelp && settings.steeringHelp !== 0.7, { set: settings.steeringHelp, after: (await state(page)).settings.steeringHelp })
    result.check('AC-1.42', `no errors with the ${name}`, log.problems.length === 0, log.problems.join(' ; ') || 'none')
    await close()
  }
})
result.save()
