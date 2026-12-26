// AC-0.13, 0.16 when files or graphics are missing. HEAVY: needs the machine.
// node 16-failed-loads.mjs --clone=<dir> [--only=first|graphics|high] [--out=<dir>]
// Never a blank page, never stuck on the loading screen, and the message names the real cause.
import { args, brightness, openPage, picture, ready, report, show, sleep, state, withGame } from './lib.mjs'
import { added, cause, saysBackToLow, styledCard, visibleText, waiting } from './messages.mjs'

const options = args()
const PARTS = ['first', 'graphics', 'high']
if (options.only && !PARTS.includes(options.only)) throw new Error(`--only must be one of ${PARTS.join(', ')}`)
const wanted = part => !options.only || options.only === part
const result = report(options.only ? `16-failed-loads-${options.only}` : '16-failed-loads', options)
const PATIENCE = 40_000
const pathOf = url => new URL(url).pathname
const nameOf = file => file.split('/').at(-1)

/** Blocks one file from now on. Returns how often the game has asked for it. */
async function block(ctx, file, how) {
  const asked = { times: [] }
  await ctx.route(url => url.pathname === file, route => {
    asked.times.push(Date.now())
    return how === 'missing' ? route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not found' }) : route.abort('connectionfailed')
  })
  return asked
}
/** Waits for the game to say something failed, or to be ready. Never throws. */
async function outcome(page) {
  const start = Date.now()
  while (Date.now() - start < PATIENCE) {
    const lines = await visibleText(page).catch(() => [])
    const isReady = await page.evaluate(() => window.__game?.ready === true).catch(() => false)
    if (cause(lines) || isReady) break
    await sleep(250)
  }
  const seconds = ((Date.now() - start) / 1000).toFixed(1)
  await sleep(1000) // let fades finish
  return { seconds, lines: await visibleText(page), ready: await page.evaluate(() => window.__game?.ready === true) }
}
async function notBlank(ac, what, page, lines, file) {
  const light = brightness(await picture(page, result.file(file)))
  result.check(ac, `${what}: the page is not blank`, lines.length > 0 && light.spread > 2, light)
  result.check(ac, `${what}: not stuck on the loading screen`, !waiting(lines).length, waiting(lines).join(' / ') || 'no loading text left')
  result.look(ac, `${what}: open ${file}`, lines.join(' / '))
}
/** One start with something missing: the player must get a card with the cause. */
async function failedStart(what, page, log, wantedCause, file, plainAllowed) {
  const end = await outcome(page)
  const told = cause(end.lines)
  result.check('AC-0.16', `${what}: the player is told, with the real cause (${wantedCause})`, told === wantedCause, `${told ?? 'nothing says it failed'} after ${end.seconds} s: ${end.lines.join(' / ')}`)
  const line = end.lines.find(text => cause([text]))
  const card = line ? await styledCard(page, line) : { styled: false, why: 'no message' }
  if (plainAllowed) result.info('AC-0.16', `${what}: styled card or plain text`, card)
  else result.check('AC-0.16', `${what}: the message is a styled card`, card.styled, card)
  await notBlank('AC-0.16', what, page, end.lines, file)
  // The blocked file itself makes the browser log an error, so these are only listed.
  result.info('AC-0.16', `${what}: errors logged`, [...new Set(log.problems)].join(' ; ') || 'none')
}

if (wanted('first') || wanted('high')) await withGame(options, async ({ url, browser }) => {
  // A good visit first: which files does the start need, and which does High add?
  const good = await openPage(browser, url)
  const atStart = [...new Set(good.log.requests.map(pathOf))]
  await show(good.page, { name: 'settings', screen: 'settings' })
  await sleep(4000) // files Low fetches late must not count as High's
  const onLow = new Set(good.log.requests.map(pathOf))
  await good.page.evaluate(() => window.__game.setSettings({ quality: 'high' }))
  await sleep(6000)
  const forHigh = [...new Set(good.log.requests.map(pathOf))].filter(file => !onLow.has(file) && /\.(glb|webp|png|jpg|ktx2)$/.test(file))
  result.check('AC-0.16', 'a normal visit has no errors and no failure message', !good.log.problems.length && !cause(await visibleText(good.page)), good.log.problems.join(' ; ') || 'none')
  result.info('AC-0.16', 'files asked for at the start', atStart.map(nameOf).join(' '))
  result.info('AC-0.13', 'files High adds', forHigh.map(nameOf).join(' '))
  await good.close()

  if (wanted('first')) {
    const models = atStart.filter(file => file.endsWith('.glb'))
    result.check('AC-0.16', 'the start loads at least one model file to block', models.length > 0, models.map(nameOf).join(' '))
    const cases = [...models.map(file => [file, 'missing']), ...models.slice(0, 1).map(file => [file, 'cut off'])]
    for (const [file, how] of cases) {
      const visit = await openPage(browser, url, { wait: false, prepare: ctx => block(ctx, file, how) })
      await failedStart(`first load, ${nameOf(file)} ${how}`, visit.page, visit.log, 'file', `first-${nameOf(file)}-${how.replace(' ', '-')}.png`)
      await visit.close()
    }
  }

  if (wanted('high')) {
    const model = forHigh.find(file => file.endsWith('/car.glb')) ?? forHigh.find(file => file.endsWith('.glb'))
    const other = forHigh.find(file => !file.endsWith('.glb'))
    if (!result.check('AC-0.13', 'High loads a model file to block', Boolean(model), forHigh.map(nameOf).join(' '))) return
    for (const [file, from] of [[model, 'settings'], ...(other ? [[other, 'track']] : [])]) {
      const what = `High with ${nameOf(file)} blocked, chosen from ${from}`
      const { ctx, page, log, close } = await openPage(browser, url)
      await show(page, { name: 'settings', screen: 'settings' })
      await sleep(500)
      const before = await visibleText(page)
      if (from !== 'settings') await show(page, { name: 'helmet', screen: 'track', camera: 'helmet' })
      const asked = await block(ctx, file, 'cut off')
      await page.evaluate(() => window.__game.setSettings({ quality: 'high' }))
      const start = Date.now()
      while (Date.now() - start < PATIENCE && !(asked.times.length >= 2 && (await state(page)).settings.quality === 'low')) await sleep(250)
      const seconds = ((Date.now() - start) / 1000).toFixed(1)
      await sleep(8000) // long enough to catch a third try
      result.check('AC-0.13', `${what}: tried twice, then left alone`, asked.times.length === 2, `${asked.times.length} tries, seconds after the choice: ${asked.times.map(time => ((time - start) / 1000).toFixed(1)).join(', ')}`)
      result.check('AC-0.13', `${what}: goes back to Low`, (await state(page)).settings.quality === 'low', `${(await state(page)).settings.quality}, first seen after ${seconds} s`)
      await show(page, { name: 'settings', screen: 'settings' })
      await sleep(700)
      const lines = await visibleText(page)
      const news = added(before, lines)
      result.check('AC-0.13', `${what}: Settings says so`, saysBackToLow(news), news.join(' / ') || 'nothing new on the screen')
      await notBlank('AC-0.13', what, page, lines, `high-${nameOf(file)}.png`)
      for (const view of [{ name: 'garage', screen: 'garage' }, { name: 'turn', screen: 'track', camera: 'turn' }]) {
        await show(page, view)
        await sleep(1200)
        const light = brightness(await picture(page, result.file(`high-${nameOf(file)}-${view.name}.png`)))
        const drawn = await page.evaluate(() => ({ ...window.__probe.counts(), lost: window.__probe.lost() }))
        result.check('AC-0.13', `${what}: Low still draws ${view.name}`, light.spread > 8 && drawn.drawCalls > 0 && !drawn.lost, { ...light, ...drawn })
      }
      result.check('AC-0.13', `${what}: still only two tries at the end`, asked.times.length === 2, `${asked.times.length}`)
      result.info('AC-0.16', `${what}: errors logged`, [...new Set(log.problems)].join(' ; ') || 'none')
      // Not in an AC: can the player pick High again once the file is back?
      await ctx.unrouteAll()
      await page.evaluate(() => window.__game.setSettings({ quality: 'high' }))
      await sleep(6000)
      result.info('extra', `${what}: quality after choosing High again with the file back`, (await state(page)).settings.quality)
      await close()
    }

    // High saved from the last visit, and its model gone: the start must still end somewhere.
    const what = `start with High saved, ${nameOf(model)} blocked`
    const { ctx, page, log, close } = await openPage(browser, url)
    await page.evaluate(() => window.__game.setSettings({ quality: 'high' }))
    await sleep(5000)
    const asked = await block(ctx, model, 'cut off')
    await page.reload()
    const end = await outcome(page)
    await sleep(6000)
    const lines = await visibleText(page)
    const quality = end.ready || await ready(page, 1000).then(() => true, () => false) ? (await state(page)).settings.quality : null
    result.check('AC-0.16', `${what}: plays on Low or says what failed`, quality === 'low' || cause(lines) === 'file', `quality ${quality}, ${asked.times.length} tries, ${lines.join(' / ')}`)
    result.check('AC-0.13', `${what}: two tries at most`, asked.times.length > 0 && asked.times.length <= 2, `${asked.times.length}`)
    await notBlank('AC-0.16', what, page, lines, 'high-saved.png')
    result.info('AC-0.16', `${what}: errors logged`, [...new Set(log.problems)].join(' ; ') || 'none')
    await close()
  }
})

// A second Chrome with 3D drawing switched off, the way a blocked graphics driver leaves it.
if (wanted('graphics')) await withGame(options, async ({ url, browser }) => {
  const off = page => page.evaluate(() => ['webgl2', 'webgl'].every(kind => document.createElement('canvas').getContext(kind) === null))
  let visit = await openPage(browser, url, { wait: false, probe: false })
  let how = 'switched off in Chrome'
  if (!await off(visit.page)) {
    await visit.close()
    how = 'refused by the page (the Chrome switch had no effect)'
    visit = await openPage(browser, url, { wait: false, probe: false, init: [`(() => { const real = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest) } })()`] })
  }
  if (result.check('AC-0.16', 'WebGL is really off in this test', await off(visit.page), how)) await failedStart('WebGL off', visit.page, visit.log, 'graphics', 'webgl-off.png', true)
  await visit.close()
}, ['--disable-3d-apis'])
result.save()
