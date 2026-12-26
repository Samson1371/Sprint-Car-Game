// AC-0.3 on the failure cards. HEAVY: needs the machine. node 17-card-buttons.mjs --clone=<dir> [--out=<dir>]
// Every button on a card must work with the mouse alone, the keyboard alone and a controller alone.
import { PAD, args, openPage, report, sleep, withGame } from './lib.mjs'

const options = args()
const result = report('17-card-buttons', options)
const WAYS = { mouse: [['click']], keyboard: [['Enter'], ['Tab', 'Enter'], ['Tab', 'Space'], ['ArrowDown', 'Enter']], controller: [['pad A']] }
const lose = page => page.evaluate(() => { for (const canvas of document.querySelectorAll('canvas')) canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context').loseContext() })

/** Opens the card, tries one way of pressing its button, and says whether the page reloaded. */
async function press(browser, url, keys, setup, lost) {
  const { page, close } = await openPage(browser, url, { init: [PAD], probe: false, ...setup })
  if (lost) await lose(page)
  const shown = await page.waitForFunction(() => /reload/i.test(document.body.innerText), null, { timeout: 20_000 }).then(() => true, () => false)
  await sleep(700)
  let loads = 0
  page.on('framenavigated', () => { loads++ })
  if (shown) for (const key of keys) {
    if (key === 'click') await page.getByRole('button', { name: /reload/i }).click()
    else if (key === 'pad A') {
      await page.evaluate(() => window.__pad.plug(true))
      await sleep(300)
      await page.evaluate(() => window.__pad.button(0, 1))
    } else await page.keyboard.press(key, { delay: 60 })
    await sleep(200)
  }
  await sleep(800)
  await close()
  return shown && loads > 0
}
async function card(name, browser, url, setup, lost = false) {
  for (const [device, tries] of Object.entries(WAYS)) {
    const worked = []
    for (const keys of tries) if (await press(browser, url, keys, setup, lost)) worked.push(keys.join(' then '))
    result.check('AC-0.3', `${name}: Reload works with the ${device} alone`, worked.length > 0, worked.length ? `works with ${worked.join(', ')}` : `tried ${tries.map(keys => keys.join(' then ')).join(', ')}: nothing happens`)
  }
}
await withGame(options, async ({ url, browser }) => {
  await card('failed download', browser, url, { wait: false, prepare: ctx => ctx.route(address => address.pathname.endsWith('/track.glb'), route => route.abort('connectionfailed')) })
  await card('lost graphics', browser, url, {}, true)
})
await withGame(options, async ({ url, browser }) => card('no graphics', browser, url, { wait: false }), ['--disable-3d-apis'])
result.save()
