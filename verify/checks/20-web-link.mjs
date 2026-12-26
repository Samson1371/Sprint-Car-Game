// AC-0.20, after the push to main. Needs the network and the machine.
// node 20-web-link.mjs --sha=<commit> [--url=<link>] [--out=<dir>]
import { VIEWS, args, brightness, isBuildOf, launch, openPage, picture, report, show, sleep, state } from './lib.mjs'

const options = args()
const result = report('20-web-link', options)
const url = options.url ?? 'https://samson1371.github.io/Sprint-Car-Game/'
const chrome = await launch()
try {
  const started = Date.now()
  const { page, log } = await openPage(chrome.browser, url)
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
  result.check('AC-0.20', 'no console errors, page errors or failed requests', log.problems.length === 0, log.problems.join(' ; ') || 'none')
  result.check('AC-0.20', 'no request to any other host', log.outside.length === 0, log.outside.join(' ') || 'none')
} catch (error) {
  result.check('AC-0.20', 'the link loads', false, error.message.split('\n')[0])
} finally {
  await chrome.close()
}
result.save()
