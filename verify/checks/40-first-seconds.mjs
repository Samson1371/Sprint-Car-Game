// CHECK 1-2, part 4: the first seconds after the load and after a change of quality, where the picture of what the car hides is drawn.
// AC-1.41, 1.42, 1.44's "popping or flickering" by measurement. HEAVY: needs the machine.
// node 40-first-seconds.mjs --clone=<dir> [--only=times|flash|same] [--out=<dir>]   Run it on the older build too, to compare the times.
import { args, difference, openPage, picture, report, sleep, tools, withGame } from './lib.mjs'
import { openDrive, press, startDrive } from './drive.mjs'

const { PNG } = tools('pngjs')
const options = args(), wanted = part => !options.only || options.only === part
const result = report(options.only ? `40-first-seconds-${options.only}` : '40-first-seconds', options)
const CLOCK = `(() => {
  const times = []; let ready = null
  const tick = now => { times.push(now); if (ready === null && window.__game?.ready) ready = now; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  window.__clock40 = { now: () => performance.now(), ready: () => ready, since: from => times.filter(time => time >= from) }
})()`
const longest = times => times.slice(1).map((time, i) => time - times[i]).sort((a, b) => b - a).slice(0, 4).map(ms => Math.round(ms))
const triangles = page => page.evaluate(() => window.__game.stats().triangles)
/** Changes quality during a drive and waits until the other model is drawn. */
async function change(page, quality) {
  const before = await triangles(page), from = await page.evaluate(() => performance.now())
  await page.evaluate(value => window.__game.setSettings({ quality: value }), quality)
  const came = await page.waitForFunction(([was, high]) => high ? window.__game.stats().triangles > was * 1.5 : window.__game.stats().triangles < was / 1.5, [before, quality === 'high'], { timeout: 90_000 }).then(() => true, () => false)
  return { from, came }
}

const parts = {
  async times(browser, url) { // how long each step holds the picture up
    const { page, log, close } = await openDrive(browser, url, { probe: false, init: [CLOCK] })
    await sleep(6000)
    const load = await page.evaluate(() => { const ready = window.__clock40.ready(); return { ready: Math.round(ready), after: window.__clock40.since(ready) } })
    result.info('AC-1.42', 'load: ms until ready, and the longest frames in the 6 s after, ms', { ready: load.ready, longest: longest(load.after) })
    await startDrive(page); await press(page, 'KeyC')
    for (const quality of ['high', 'low']) {
      const { from, came } = await change(page, quality), took = await page.evaluate(start => Math.round(performance.now() - start), from)
      await sleep(6000)
      const frames = await page.evaluate(start => window.__clock40.since(start), from)
      result.check('AC-1.41', `${quality} comes during a helmet drive`, came, { 'ms until drawn': took, 'longest frames from the change to 6 s after, ms': longest(frames) })
    }
    result.check('AC-1.42', 'no errors while timing', log.problems.length === 0, log.problems.join(' ; ') || 'none')
    await close()
  },

  async flash(browser, url) { // every picture Chrome shows, looking for one that fits neither its neighbor before nor after
    const { page, log, close, ctx } = await openPage(browser, url, { wait: false }), cdp = await ctx.newCDPSession(page), shown = []
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { shown.push({ data, at: metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}) })
    await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 320, maxHeight: 180, everyNthFrame: 1 })
    const marks = [], mark = name => marks.push({ name, at: Date.now() / 1000 })
    await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 90_000 })
    mark('ready'); await sleep(3000)
    await startDrive(page); await sleep(500); await press(page, 'KeyC'); await sleep(1500)
    for (const quality of ['high', 'low']) { mark(`to ${quality}`); await change(page, quality); mark(`${quality} drawn`); await sleep(4000) }
    await cdp.send('Page.stopScreencast')
    const small = shown.map(frame => PNG.sync.read(Buffer.from(frame.data, 'base64')))
    const gap = (a, b) => { let sum = 0; for (let i = 0; i < a.data.length; i += 4) sum += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]); return sum / (a.data.length / 4) / 3 }
    const odd = []
    for (let i = 1; i < small.length - 1; i++) {
      if (small[i - 1].data.length !== small[i].data.length || small[i + 1].data.length !== small[i].data.length) continue
      const before = gap(small[i], small[i - 1]), after = gap(small[i], small[i + 1]), around = gap(small[i - 1], small[i + 1])
      if (Math.min(before, after) > 6 && around < Math.min(before, after) / 2) {
        const last = marks.filter(item => item.at <= shown[i].at).at(-1)
        odd.push(`${(shown[i].at - (last?.at ?? shown[0].at)).toFixed(2)} s after ${last?.name ?? 'the start'}, ${Math.min(before, after).toFixed(0)} of 255`)
      }
    }
    result.info('AC-1.41', 'pictures caught', { pictures: shown.length, marks: marks.map(item => `${item.name} ${(item.at - shown[0].at).toFixed(1)} s`) })
    result.check('AC-1.41', 'enough pictures to see a flash', shown.length > 200, shown.length)
    result.check('AC-1.41', 'no single picture flashes up that fits neither side', odd.length === 0, odd)
    result.check('AC-1.42', 'no errors while watching', log.problems.length === 0, log.problems.join(' ; ') || 'none')
    await close()
  },

  async same(browser, url) { // the helmet view at the start line must look the same however the game got there
    const { page, log, close } = await openDrive(browser, url)
    const shot = async name => {
      await page.evaluate(() => window.__game.goto('menu')); await startDrive(page)
      if ((await page.evaluate(() => window.__game.state.raceCamera)) !== 'helmet') await press(page, 'KeyC')
      await sleep(2500)
      return picture(page, result.file(`same-${name}.png`))
    }
    const low = await shot('low-fresh'), again = await shot('low-again')
    await change(page, 'high'); const high = await shot('high-switched')
    await change(page, 'low'); const back = await shot('low-switched')
    await page.evaluate(() => { for (const canvas of document.querySelectorAll('canvas')) window.__lost ??= canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context'); window.__lost.loseContext() })
    await sleep(1500); await page.evaluate(() => window.__lost.restoreContext()); await sleep(5000)
    const restored = await shot('low-restored')
    await page.evaluate(() => window.__game.setSettings({ quality: 'high' })); await sleep(3000)
    await page.reload(); await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 90_000 })
    await page.evaluate(() => window.__pad?.plug(true)); await sleep(12_000)
    const fresh = await shot('high-fresh')
    const noise = difference(low, again)
    for (const [name, a, b] of [['Low, after High and back', low, back], ['Low, after the graphics were lost and came back', low, restored], ['High, switched to in the game against started with', high, fresh]]) {
      const moved = difference(a, b)
      result.check('AC-1.41', `${name}: the same helmet picture`, moved < Math.max(0.01, noise * 3), `${(moved * 100).toFixed(2)}% of spots differ; two pictures alike differ ${(noise * 100).toFixed(2)}%`)
    }
    result.check('AC-1.41', 'High and Low are different pictures, so this can tell', difference(low, high) > 0.02, `${(difference(low, high) * 100).toFixed(1)}%`)
    const real = log.problems.filter(text => !/context lost/i.test(text))
    result.check('AC-1.42', 'no errors, but for the graphics I took away myself', real.length === 0, log.problems.join(' ; ') || 'none')
    await close()
  },
}
if (options.only && !parts[options.only]) throw new Error(`--only must be one of ${Object.keys(parts)}`)
await withGame(options, async ({ url, browser }) => {
  for (const [name, part] of Object.entries(parts)) if (wanted(name)) await part(browser, url).catch(error => result.check('AC-1.42', `the ${name} part ran to its end`, false, error.message.split('\n')[0]))
})
result.save()
