// AC-1.56: the car on the track from straight behind and from the left rear corner, on High, for the owner. HEAVY: needs the machine.
// node 44-pictures.mjs --clone=<dir> [--quality=low] [--out=<dir>]   Also takes the helmet view for AC-1.48. The game's own cameras, nothing moved,
// except for the mud cover (AC-1.47), which none of them can see, and the left rear corner without dust. For those three.js is asked to draw from my spot.
import { HUBS, args, report, withGame } from './lib.mjs'
import { DEGREES, lane, read, turned } from './drivers.mjs'
import { look } from './view3d.mjs'
import { LOCK as lock, hands, openDrive, pilot, press, sleep, startDrive } from './drive.mjs'

const options = args(), quality = options.quality ?? 'high', result = report('44-pictures', options)
const moment = page => page.evaluate(() => ({ view: window.__probe.camera(true), race: window.__game.race && JSON.parse(JSON.stringify(window.__game.race)) }))
/** Where the camera stands around the car, in degrees from straight behind. Plus is the left rear corner. */
const around = async page => { const found = look(await moment(page)); return found && Math.atan2(found.at[0], -found.at[2]) * DEGREES }

/** Runs in the page before the game. three.js tells its developer tools about every renderer. While window.__spot is set, the picture is
 * drawn from there: { from, to } in the world. The game's camera is put back after each draw, so the game doesn't notice. */
const SPOT = `(() => {
  const hook = window.__THREE_DEVTOOLS__ = new EventTarget()
  hook.addEventListener('observe', ({ detail }) => {
    if (!detail.isWebGLRenderer) return
    const render = detail.render
    detail.render = function (scene, camera) {
      const spot = window.__spot
      if (!spot || !camera.isPerspectiveCamera) return render.call(this, scene, camera)
      const at = camera.position.clone(), way = camera.quaternion.clone(), auto = camera.matrixWorldAutoUpdate, near = camera.near
      camera.position.set(...spot.from); camera.lookAt(...spot.to); camera.near = 0.05; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true)
      window.__spotted = (window.__spotted ?? 0) + 1
      render.call(this, scene, camera)
      camera.position.copy(at); camera.quaternion.copy(way); camera.near = near; camera.matrixWorldAutoUpdate = auto; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true)
    }
  })
})()`

await withGame(options, async ({ url, browser }) => {
  const { page, log, close } = await openDrive(browser, url, { init: [SPOT] })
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
  // With the car standing: the mud cover, low from behind and a little right of the middle, and the left rear corner without dust.
  const { car } = await page.evaluate(() => JSON.parse(JSON.stringify(window.__game.race))), world = point => turned(car.rotation, point).map((value, i) => value + [car.position.x, car.position.y, car.position.z][i])
  const [x, y, z] = HUBS.rl
  const cover = [x - 0.15, y, z], spots = {
    'mud-cover': [[-0.3, y + 0.05, z - 1.3], cover], 'mud-cover-low': [[-0.25, 0.16, z - 1.3], cover], 'mud-cover-far': [[-0.4, y + 0.15, z - 2.2], cover],
    'left-rear-corner-standing': [[2.6, 1.7, -4.4], [0, 0.85, -0.2]], 'left-rear-corner-close': [[2.1, 1.1, -3.1], [0.3, 0.6, -0.8]],
  }
  for (const [name, [from, to]] of Object.entries(spots)) {
    await page.evaluate(spot => { window.__spot = spot }, { from: world(from), to: world(to) })
    await sleep(400)
    await page.screenshot({ path: result.file(`${name}.png`) })
  }
  result.check('AC-1.47', 'the mud cover and the corner were drawn from my spots', await page.evaluate(() => { window.__spot = null; return window.__spotted > 0 }))
  await sleep(300)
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
  result.look('AC-1.47', 'mud-cover: the inside of the left rear wheel is closed by a thin round cover', '')
  result.look('AC-1.48', 'helmet.png: the track past 6.6 m, the wall and the turn are open over the nose wing', '')
  result.check('AC-1.42', 'no errors', log.problems.length === 0, log.problems.join(' ; ') || 'none')
  await close()
})
result.save()
