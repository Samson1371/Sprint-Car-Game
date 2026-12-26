// AC-0.3 on the failure cards (Lead's ruling on task #12: a failure card is a screen). HEAVY: needs the machine.
// node 17-card-buttons.mjs --clone=<dir> [--only=download|lost|graphics] [--out=<dir>]
// On every card, Reload must work with the mouse, Enter, Space, Tab and the pretend controller, each in its own row so
// that one good key cannot hide a dead one. Enter or controller A held through the reload must reload once only, and the next
// fresh press must work (Lead, task #12). While a card is up, no press may reach the menu hidden behind it.
import { PAD, args, openPage, ready, report, show, sleep, state, withGame } from './lib.mjs'

const options = args()
const result = report('17-card-buttons', options)
// Each row passes if any of its ways reloads. After Tab, a second Tab is allowed: the first may leave the button.
const ROWS = {
  mouse: [['click']],
  Enter: [['Enter']],
  Space: [['Space']],
  'Tab then Enter': [['Tab', 'Enter'], ['Tab', 'Tab', 'Enter']],
  'Tab then Space': [['Tab', 'Space'], ['Tab', 'Tab', 'Space']],
  'controller A': [['pad 0']],
}

const lose = page => page.evaluate(() => {
  for (const canvas of document.querySelectorAll('canvas')) {
    window.__lost ??= canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
  }
  window.__lost.loseContext()
})
const cardShown = page => page.waitForFunction(() => /reload/i.test(document.body.innerText), null, { timeout: 20_000 })
  .then(() => sleep(700)).then(() => true, () => false)
const cardGone = page => page.waitForFunction(() => !/reload/i.test(document.body.innerText), null, { timeout: 10_000 })
  .then(() => sleep(500)).then(() => true, () => false)
const plug = async page => { await page.evaluate(() => window.__pad.plug(true)); await sleep(300) }

/** Counts page loads from now on. */
function reloads(page) {
  const count = { loads: 0 }
  page.on('framenavigated', () => { count.loads++ })
  return count
}

/** One press: 'click' on the button, 'pad <n>' for a controller button, or a key's name. */
async function press(page, key) {
  if (key === 'click') await page.getByRole('button', { name: /reload/i }).click({ timeout: 5000 }).catch(() => {})
  else if (key.startsWith('pad ')) {
    const button = Number(key.slice(4))
    // The page may be reloading by the time the button is let go, and that is what we want.
    await page.evaluate(index => window.__pad.button(index, 1), button).catch(() => {})
    await sleep(150)
    await page.evaluate(index => window.__pad.button(index, 0), button).catch(() => {})
  } else await page.keyboard.press(key, { delay: 60 })
  await sleep(200)
}

async function card(name, browser, url, setup, lost = false) {
  for (const [row, ways] of Object.entries(ROWS)) {
    const told = []
    let worked = false
    for (const keys of ways) {
      if (worked) break
      const { ctx, page, close } = await openPage(browser, url, { init: [PAD], probe: false, ...setup })
      try {
        if (lost) await lose(page)
        if (!await cardShown(page)) { told.push('no card with a Reload'); continue }
        await ctx.unrouteAll() // the file is back, so a reload should start the game
        if (keys[0].startsWith('pad')) await plug(page)
        const seen = reloads(page)
        for (const key of keys) if (!seen.loads) await press(page, key)
        await sleep(600)
        worked = seen.loads > 0
        // With graphics turned off the card is all that can come back.
        const back = worked && await (name === 'no graphics' ? cardShown(page) : ready(page, 20_000).then(() => true, () => false))
        told.push(`${keys.join(', ')}: ${worked ? back ? 'reloads' : 'reloads, then nothing comes up' : 'nothing happens'}`)
        worked = back
      } finally { await close() }
    }
    result.check('AC-0.3', `${name}: Reload works with ${row}`, worked, told.join('; '))
  }
}

/** After a reload the pretend controller starts again, so this presses A from the first moment if it was held before. */
const HELD = `(() => {
  try { if (sessionStorage.getItem('verifier-held') !== '1') return } catch { return }
  window.__pad.button(0, 1)
  window.__pad.plug(true)
  addEventListener('load', () => window.__pad.plug(true))
})()`
const holdA = (page, on) => page.evaluate(on => {
  sessionStorage.setItem('verifier-held', on ? '1' : '0')
  window.__pad.button(0, on ? 1 : 0)
}, on)

/** Holds Enter or A down through the reload. The card's cause stays, so the card is back while the button is still down. */
async function held(name, browser, url, setup) {
  for (const device of ['Enter', 'controller A']) {
    const { page, close } = await openPage(browser, url, { init: [PAD, HELD], probe: false, ...setup })
    let holding = true
    let repeats
    try {
      const shown = await cardShown(page)
      if (device !== 'Enter') await plug(page)
      const seen = reloads(page)
      if (device === 'Enter') {
        await page.keyboard.down('Enter')
        // Windows repeats a held key after half a second, about 30 times a second, also into the reloaded page.
        repeats = (async () => {
          await sleep(500)
          while (holding) { await page.keyboard.down('Enter').catch(() => {}); await sleep(33) }
        })()
      } else await holdA(page, true).catch(() => {})
      for (let i = 0; i < 50 && !seen.loads; i++) await sleep(100)
      const back = seen.loads > 0 && await cardShown(page)
      await sleep(3000) // still held, with the card up again
      holding = false
      await repeats
      if (device === 'Enter') await page.keyboard.up('Enter')
      else await holdA(page, false).catch(() => sleep(1000).then(() => holdA(page, false))) // it may be reloading right now
      await sleep(700)
      const loads = seen.loads
      result.check('AC-0.3', `${name}: ${device} held down reloads once only`, shown && back && loads === 1,
        `${loads} reloads${shown ? '' : ', no card at first'}${back || !loads ? '' : ', no card after'}`)

      const ready = await cardShown(page)
      const before = seen.loads
      await press(page, device === 'Enter' ? 'Enter' : 'pad 0')
      await sleep(600)
      result.check('AC-0.3', `${name}: after holding ${device}, the next fresh press reloads`, loads > 0 && ready && seen.loads === before + 1,
        loads ? `${seen.loads - before} reloads` : 'the held press never reloaded')
    } finally {
      holding = false
      await repeats
      await close()
    }
  }
}

/** With the lost-graphics card up, no press may reach the menu behind it. Accept comes last because it may reload. */
async function hiddenMenu(browser, url) {
  const places = [{ name: 'menu', screen: 'menu' }, { name: 'garage', screen: 'garage' }, { name: 'turn', screen: 'track', camera: 'turn' }, { name: 'settings', screen: 'settings' }]
  const devices = {
    keyboard: { moves: ['ArrowDown', 'ArrowRight', 'Escape', 'Tab', 'Enter'], down: 'ArrowDown', accept: 'Enter' },
    controller: { moves: ['pad 13', 'pad 15', 'pad 1', 'pad 0'], down: 'pad 13', accept: 'pad 0' },
  }
  for (const [device, { moves, down, accept }] of Object.entries(devices)) {
    const open = async place => {
      const opened = await openPage(browser, url, { init: [PAD], probe: false })
      if (device === 'controller') await plug(opened.page)
      if (place && !await show(opened.page, place)) throw new Error(`could not open ${place.name}`)
      await sleep(300)
      return opened
    }
    const leaks = []
    for (const place of places) {
      const { page, close } = await open(place)
      try {
        const before = JSON.stringify(await state(page))
        await lose(page)
        if (!await cardShown(page)) { leaks.push(`${place.name}: no card`); continue }
        const seen = reloads(page)
        for (const move of moves) {
          await press(page, move)
          if (seen.loads) break
          const after = await state(page).then(JSON.stringify, () => null) // null: the page is just reloading
          if (after && !seen.loads && after !== before) { leaks.push(`${place.name}: ${move} changed ${before} to ${after}`); break }
        }
      } finally { await close() }
    }
    result.check('AC-0.3', `lost graphics: ${device} does not reach the menu behind the card`, !leaks.length,
      leaks.join(' ; ') || `${places.map(place => place.name).join(', ')}: ${moves.join(', ')}`)

    // The picked item is not in the state. So: "down, accept" on a fresh menu, then the same after an extra "down" under a
    // card that went away. If the card let that one through, a different item opens.
    const accepted = []
    for (const lost of [false, true]) {
      const { page, close } = await open()
      try {
        if (lost) {
          await lose(page)
          if (!await cardShown(page)) { accepted.push('no card'); continue }
          await press(page, down)
          await page.evaluate(() => window.__lost.restoreContext())
          if (!await cardGone(page)) { accepted.push('the card stays'); continue }
        }
        await press(page, down)
        await press(page, accept)
        await sleep(500)
        accepted.push((await state(page)).screen)
      } finally { await close() }
    }
    result.check('AC-0.3', `lost graphics: when the picture is back, the ${device} works and the pick has not moved`,
      accepted[0] !== 'menu' && accepted[0] === accepted[1], `down, accept opens ${accepted[0]} on a fresh menu, ${accepted[1]} after the card`)
  }
}

// The stand-in has no track file, so its car file is blocked as well.
const noFiles = { wait: false, prepare: ctx => ctx.route(address => /\/(track|car-low)\.glb$/.test(address.pathname), route => route.abort('connectionfailed')) }
const wanted = part => !options.only || options.only === part
if (wanted('download') || wanted('lost')) await withGame(options, async ({ url, browser }) => {
  if (wanted('download')) {
    await card('failed download', browser, url, noFiles)
    await held('failed download', browser, url, noFiles)
  }
  if (wanted('lost')) {
    await card('lost graphics', browser, url, {}, true)
    await hiddenMenu(browser, url)
  }
})
if (wanted('graphics')) await withGame(options, async ({ url, browser }) => {
  await card('no graphics', browser, url, { wait: false })
  await held('no graphics', browser, url, { wait: false })
}, ['--disable-3d-apis'])
result.save()
