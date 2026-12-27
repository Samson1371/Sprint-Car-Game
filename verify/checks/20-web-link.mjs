// AC-0.20 and 1.45, after the push to main. Needs the network and the machine.
// node 20-web-link.mjs --sha=<commit> [--url=<link>] [--out=<dir>]
import { lane } from './drivers.mjs'
import { LOCK, openDrive, pilot } from './drive.mjs'
import { VIEWS, args, brightness, isBuildOf, launch, picture, report, show, sleep, state } from './lib.mjs'

const options = args()
const result = report('20-web-link', options)
const url = options.url ?? 'https://samson1371.github.io/Sprint-Car-Game/'
const chrome = await launch()
try {
  const started = Date.now()
  const { page, log } = await openDrive(chrome.browser, url)
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  const sent = await page.evaluate(() => performance.getEntriesByType('resource').reduce((sum, file) => sum + file.transferSize, 0))
  result.info('AC-0.20', 'first load, empty cache, until the menu is ready', `${seconds} s, ${(sent / 1e6).toFixed(1)} MB`)
  const { buildId } = await state(page)
  result.check('AC-0.20', 'shows the checked build id', isBuildOf(buildId, options.sha) && (await page.evaluate(() => document.body.innerText.toLowerCase())).includes(buildId.toLowerCase()), `${buildId}, commit ${options.sha}`)
  const drawn = () => page.evaluate(() => window.__game.stats().triangles)
  const lowTriangles = await drawn()
  for (const quality of ['low', 'high']) {
    await page.evaluate(value => window.__game.setSettings({ quality: value }), quality)
    if (quality === 'high') { // High downloads its own files first; until then the picture is still Low
      const asked = Date.now()
      const came = await page.waitForFunction(low => window.__game.stats().triangles > low * 1.5, lowTriangles, { timeout: 60_000 }).then(() => true, () => false)
      result.check('AC-0.20', 'High arrives from the link', came, `${((Date.now() - asked) / 1000).toFixed(1)} s, ${lowTriangles} to ${await drawn()} triangles`)
    }
    for (const view of VIEWS) {
      const shown = await show(page, view)
      await sleep(2000)
      const light = brightness(await picture(page, result.file(`${quality}-${view.name}.png`)))
      result.check('AC-0.20', `${view.name} loads and draws (${quality})`, shown && light.spread > 8 && (await state(page)).settings.quality === quality, { ...light, triangles: await drawn() })
    }
  }
  // The published game drives: Enter on the menu, two seconds of gas on the keys, then a whole lap, on each quality.
  for (const quality of ['low', 'high']) {
    await page.evaluate(value => { window.__game.setSettings({ quality: value }); window.__game.goto('menu') }, quality)
    await sleep(3000)
    await page.keyboard.press('Enter', { delay: 60 })
    const driving = await page.waitForFunction(() => window.__game.state.screen === 'race' && window.__game.race, null, { timeout: 10_000 }).then(() => true, () => false)
    if (!result.check('AC-1.45', `Enter on the menu starts a drive (${quality})`, driving, (await state(page)).screen)) continue
    await page.keyboard.down('ArrowUp'); await sleep(2000)
    const speed = await page.evaluate(() => window.__game.race?.car.speed ?? 0)
    await page.keyboard.up('ArrowUp')
    result.check('AC-1.45', `the car goes on the keys (${quality})`, speed > 3, `${speed.toFixed(1)} m/s after 2 s of gas`)
    // No lap time yet, so the one read below can't be left over from the drive before.
    result.check('AC-1.45', `the drive starts with no lap time (${quality})`, await page.evaluate(() => window.__game.race?.lap.last === null), '')
    let last = null
    await pilot(page, lane({ t: 8.5, speed: 15, lock: LOCK }), 70, (_, frame) => (last = frame.lap.last) !== null)
    await picture(page, result.file(`drive-${quality}.png`))
    result.check('AC-1.45', `a whole lap from the menu, and it counts (${quality})`, last !== null && (await state(page)).settings.quality === quality, last === null ? 'no lap in 70 s' : `${last.toFixed(2)} s`)
  }
  result.check('AC-0.20', 'no console errors, page errors or failed requests', log.problems.length === 0, log.problems.join(' ; ') || 'none')
  result.check('AC-0.20', 'no request to any other host', log.outside.length === 0, log.outside.join(' ') || 'none')
} catch (error) {
  result.check('AC-0.20', 'the link loads', false, error.message.split('\n')[0])
} finally {
  await chrome.close()
}
result.save()
