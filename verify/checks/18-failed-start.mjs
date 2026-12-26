// AC-0.3 and AC-0.16 after a failed start (Lead, task #16). HEAVY: needs the machine.
// node 18-failed-start.mjs --clone=<dir> [--out=<dir>]
// 1. The plain text page, shown when the view fails before it can draw anything: Enter, Space and controller A reload it, once.
// 2. After any failed start the original error is still in the browser's console. It is expected there.
import { PAD, args, openPage, ready, report, sleep, withGame } from './lib.mjs'

const options = args()
const result = report('18-failed-start', options)
const OWN = 'verifier: no elements today'
// No element can be made, so the menus fail at once. The words on the plain page need no element. The first line of a Vite
// build makes a <link>, before any game code; that one is let through, or the game would never get to start.
const BREAK = `(() => {
  if (sessionStorage.getItem('verifier-mended')) return
  const make = document.createElement
  document.createElement = function (tag) {
    if (tag === 'link') return make.apply(document, arguments)
    throw new Error('${OWN}')
  }
})()`

const words = page => page.evaluate(() => document.body.innerText.trim())
const plainShown = page => page.waitForFunction(() => /could not start/i.test(document.body.innerText), null, { timeout: 8000 })
  .then(() => sleep(500)).then(() => true, () => false)
const pad = (page, on) => page.evaluate(value => window.__pad.button(0, value), on ? 1 : 0).catch(() => {})

async function plainPage(browser, url) {
  const open = () => openPage(browser, url, { init: [PAD, BREAK], probe: false, wait: false })
  for (const device of ['Enter', 'Space', 'controller A']) {
    const { page, log, close } = await open()
    try {
      const shown = await plainShown(page)
      if (device === 'Enter') {
        if (!await page.evaluate(() => Boolean(window.__game))) throw new Error('The game code never ran: a fault in this test')
        result.check('AC-0.3', 'plain page: words on a black page, not an empty one', shown, await words(page))
        const look = await page.evaluate(() => [getComputedStyle(document.getElementById('game')).color, document.querySelectorAll('#game *').length])
        result.check('AC-0.3', 'plain page: the words are white and nothing else is drawn', look[0] === 'rgb(255, 255, 255)' && look[1] === 0, look)
        await page.screenshot({ path: result.file('plain.png') })
        result.check('AC-0.16', 'plain page: the original error is in the console', log.problems.some(text => text.includes(OWN)), log.problems)
      }
      if (device === 'controller A') { await page.evaluate(() => window.__pad.plug(true)); await sleep(300) }
      let loads = 0
      page.on('framenavigated', () => { loads++ })
      // First with the fault still there: the page must come back once. Then with it mended: the game must start.
      const press = async () => {
        if (device === 'controller A') { await pad(page, true); await sleep(150); await pad(page, false) }
        else await page.keyboard.press(device, { delay: 60 })
        await sleep(1000)
      }
      await press()
      const again = loads === 1 && await plainShown(page)
      result.check('AC-0.3', `plain page: ${device} reloads it once`, again, `${loads} reloads`)
      await page.evaluate(() => sessionStorage.setItem('verifier-mended', '1'))
      if (device === 'controller A') { await page.evaluate(() => window.__pad.plug(true)); await sleep(300) }
      await press()
      const started = await ready(page, 20_000).then(() => true, () => false)
      result.check('AC-0.3', `plain page: once the fault is gone, ${device} starts the game`, started && loads === 2, `${loads} reloads in all`)
    } finally { await close() }
  }
}

/** The error must be there, and must name what went wrong. Chrome's own line about the file does not count. */
async function consoleError(name, browser, url, setup, pattern) {
  const { page, log, close } = await openPage(browser, url, { probe: false, wait: false, ...setup })
  try {
    await page.waitForFunction(() => /reload/i.test(document.body.innerText), null, { timeout: 20_000 }).catch(() => {})
    await sleep(700)
    const thrown = log.problems.filter(text => text.startsWith('page error'))
    result.check('AC-0.16', `${name}: the original error is in the console`, thrown.some(text => pattern.test(text)), thrown.join(' ; ') || 'none')
    result.info('AC-0.16', `${name}: everything in the console`, log.problems.join(' ; '))
  } finally { await close() }
}

await withGame(options, async ({ url, browser }) => {
  await plainPage(browser, url)
  await consoleError('failed download', browser, url,
    { prepare: ctx => ctx.route(address => address.pathname.endsWith('/track.glb'), route => route.abort('connectionfailed')) }, /track\.glb|fetch|load/i)
})
await withGame(options, async ({ url, browser }) => consoleError('no graphics', browser, url, {}, /webgl|graphics/i), ['--disable-3d-apis'])
result.save()
