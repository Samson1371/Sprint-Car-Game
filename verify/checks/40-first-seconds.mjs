// CHECK 1-2, part 4: the first seconds after the load and after a change of quality, where the picture of what the car hides is drawn.
// AC-1.41, 1.42, 1.44's "popping or flickering" by measurement. HEAVY: needs the machine.
// node 40-first-seconds.mjs --clone=<dir> [--only=times|flash|same] [--out=<dir>]   Run it on the older build too, to compare the times.
import { args, difference, picture, report, sleep, withGame } from './lib.mjs'
import { openDrive, press, startDrive } from './drive.mjs'

const options = args(), wanted = part => !options.only || options.only === part
const result = report(options.only ? `40-first-seconds-${options.only}` : '40-first-seconds', options)
const CLOCK = `(() => {
  const times = []; let ready = null
  const tick = now => { times.push(now); if (ready === null && window.__game?.ready) ready = now; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  window.__clock40 = { now: () => performance.now(), ready: () => ready, since: from => times.filter(time => time >= from) }
})()`
// Reads the game's canvas at 32 x 18 right after the game has drawn: asking for the next frame from a timer puts this after the game's own turn.
const EYE = `(() => {
  const small = Object.assign(document.createElement('canvas'), { width: 32, height: 18 }), pen = small.getContext('2d', { willReadFrequently: true })
  const rows = [], marks = []; let stop = false, canvas = null, gl = null
  const look = () => {
    if (stop) return
    setTimeout(() => requestAnimationFrame(look))
    if (!window.__game?.ready) return
    if (!canvas) for (const item of document.querySelectorAll('canvas')) { const found = item.getContext('webgl2'); if (found) { canvas = item; gl = found } }
    if (!canvas) return
    if (window.__eye.plant) { window.__eye.plant = false; const was = gl.getParameter(gl.COLOR_CLEAR_VALUE), box = gl.isEnabled(gl.SCISSOR_TEST), to = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(...was); if (box) gl.enable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to) }
    pen.clearRect(0, 0, 32, 18); pen.drawImage(canvas, 0, 0, 32, 18)
    const data = pen.getImageData(0, 0, 32, 18).data, spots = []
    let filled = 0
    for (let i = 0; i < data.length; i += 4) { spots.push(data[i], data[i + 1], data[i + 2]); filled += data[i + 3] }
    rows.push({ at: performance.now(), spots, empty: filled === 0 })
  }
  requestAnimationFrame(look)
  window.__eye = { plant: false, mark: name => marks.push({ name, at: performance.now() }), stop: () => { stop = true; return { rows, marks } } }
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

  async flash(browser, url) { // every frame the game draws, looking for one or two in a row that fit neither side
    const { page, log, close } = await openDrive(browser, url, { probe: false, init: [EYE] })
    const mark = name => page.evaluate(text => window.__eye.mark(text), name)
    await sleep(3000)
    await mark('drive'); await startDrive(page); await sleep(500); await press(page, 'KeyC'); await mark('helmet'); await sleep(1500)
    for (const quality of ['high', 'low']) { await mark(`to ${quality}`); await change(page, quality); await mark(`${quality} drawn`); await sleep(4000) }
    // My own flash, one white frame on the game's canvas, must be found: else this check can't tell.
    await mark('my flash'); await sleep(300); await page.evaluate(() => { window.__eye.plant = true }); await sleep(1000)
    const { rows, marks } = await page.evaluate(() => window.__eye.stop())
    const gap = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length, found = new Map()
    for (let i = 1; i < rows.length - 1; i++) for (const n of [1, 2]) {
      if (!rows[i + n]) continue
      const past = rows[i - 1].spots, next = rows[i + n].spots, least = Math.min(gap(rows[i].spots, past), gap(rows[i + n - 1].spots, next))
      if (least > 5 && gap(past, next) < least / 2) { const last = marks.filter(item => item.at <= rows[i].at).at(-1); found.set(i, { after: last?.name ?? 'ready', ms: Math.round(rows[i].at - (last?.at ?? rows[0].at)), size: Math.round(least) }) }
    }
    const all = [...found.values()], mine = all.filter(item => item.after === 'my flash'), odd = all.filter(item => item.after !== 'my flash' && item.after !== 'helmet' && item.after !== 'drive')
    const empty = rows.filter(row => row.empty).length
    result.info('AC-1.41', 'frames read, from the first one after the game was ready', { frames: rows.length, empty, 'at screen changes I asked for': all.length - mine.length - odd.length })
    result.check('AC-1.41', 'my own planted flash is found, so this can tell', mine.length > 0 && rows.length > 600 && empty < rows.length / 20, mine)
    result.check('AC-1.41', 'no one or two frames flash up after the load or a change of quality', odd.length === 0, odd)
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
