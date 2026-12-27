// AC-1.56: the car on the track from straight behind and from the left rear corner, on High, for the owner. HEAVY: needs the machine.
// node 44-pictures.mjs --clone=<dir> [--quality=low] [--out=<dir>]   Also takes the helmet view for AC-1.48. The game's own cameras, nothing moved.
import { args, report, withGame } from './lib.mjs'
import { DEGREES, lane, read } from './drivers.mjs'
import { look } from './view3d.mjs'
import { LOCK as lock, hands, openDrive, pilot, press, sleep, startDrive } from './drive.mjs'

const options = args(), quality = options.quality ?? 'high', result = report('44-pictures', options)
const moment = page => page.evaluate(() => ({ view: window.__probe.camera(true), race: window.__game.race && JSON.parse(JSON.stringify(window.__game.race)) }))
/** Where the camera stands around the car, in degrees from straight behind. Plus is the left rear corner. */
const around = async page => { const found = look(await moment(page)); return found && Math.atan2(found.at[0], -found.at[2]) * DEGREES }

await withGame(options, async ({ url, browser }) => {
  const { page, log, close } = await openDrive(browser, url)
  await page.evaluate(value => window.__game.setSettings({ quality: value }), quality)
  await startDrive(page)
  const drawn = await page.waitForFunction(value => window.__game.stats().quality === value, quality, { timeout: 90_000 }).then(() => true, () => false)
  result.check('AC-1.56', `${quality} is what is drawn`, drawn)
  await sleep(1500)
  /** Takes pictures as the camera passes these angles while something drives, and notes the angle just before and after each. */
  const shoot = async (name, driver, seconds, from, to, count) => {
    const shots = []
    let last = 0
    await pilot(page, driver, seconds, async (car, frame) => {
      if (Date.now() - last < 250) return false
      const before = await around(page)
      if (before === null || before < from || before > to) return false
      const file = `${name}-${shots.length + 1}.png`
      await page.screenshot({ path: result.file(file) })
      last = Date.now()
      shots.push({ file, before: Math.round(before), after: Math.round(await around(page) ?? NaN), speed: +read(frame).speed.toFixed(0) })
      return shots.length >= count
    })
    await hands(page)
    result.check('AC-1.56', `pictures from ${name}`, shots.length > 0, shots)
  }
  const standing = await around(page)
  await page.screenshot({ path: result.file('behind-standing.png') })
  result.check('AC-1.56', 'standing after Drive, the camera is straight behind, within 5 degrees', standing !== null && Math.abs(standing) < 5, Math.round(standing ?? NaN))
  await shoot('behind', lane({ t: 8.5, speed: 11, lock }), 8, -5, 5, 3)
  // The chase camera looks the way the car goes, so a slide with the nose to the left shows the left rear corner.
  await page.evaluate(() => window.__game.setSettings({ steeringHelp: 0 }))
  for (const gas of [0.6, 1]) {
    await press(page, 'KeyR')
    await pilot(page, lane({ t: 9, speed: 11, lock }), 20, car => car.speed > 10 && !car.turn)
    await shoot(`left-rear-corner-gas-${gas}`, () => ({ steer: 1, gas }), 4, 25, 65, 4)
  }
  await press(page, 'KeyR'); await press(page, 'KeyC'); await sleep(600)
  await page.screenshot({ path: result.file('helmet.png') })
  result.look('AC-1.56', 'choose one from behind and one from the left rear corner: the car whole, sharp and lit, no dust over the wheel', '')
  result.look('AC-1.48', 'helmet.png: the track past 6.6 m, the wall and the turn are open over the nose wing', '')
  result.check('AC-1.42', 'no errors', log.problems.length === 0, log.problems.join(' ; ') || 'none')
  await close()
})
result.save()
