// AC-0.2, 0.5, 0.11, 0.13 (picture), 0.15, 0.16, 0.25 (helmet view). HEAVY: needs the machine.
// node 10-views.mjs --clone=<dir> --sha=<commit> [--out=<dir>]
import path from 'node:path'
import { SOFTWARE_GPU, VIEWS, args, aroundCar, brightness, difference, isBuildOf, openPage, picture, report, show, sleep, state, until, withGame } from './lib.mjs'
import { covered, measurePart, readModel } from './model.mjs'

const options = args()
const result = report('10-views', options)

await withGame(options, async ({ url, browser, server }) => {
  const { page, log, close } = await openPage(browser, url)
  const hook = await page.evaluate(() => {
    const game = window.__game
    return { type: Object.fromEntries(Object.entries({ ...game }).map(([key, value]) => [key, typeof value])), state: game.state, stats: game.stats(), buildId: game.buildId }
  })
  const start = hook.state
  result.info('AC-0.5', 'window.__game', hook.type)
  result.check('AC-0.5', 'state has screen, camera, scheme, settings, build id',
    ['menu', 'garage', 'track', 'settings'].includes(start.screen) && ['grandstand', 'turn', 'helmet'].includes(start.camera) && [0, 1, 2].includes(start.scheme)
    && ['low', 'high'].includes(start.settings?.quality) && typeof start.settings?.volume === 'number' && typeof start.buildId === 'string', start)
  result.check('AC-0.5', 'game opens on the main menu', start.screen === 'menu', start.screen)
  result.check('AC-0.5', 'build id matches the commit', isBuildOf(start.buildId, options.sha) && hook.buildId === start.buildId,
    `hook ${hook.buildId}, state ${start.buildId}, commit ${options.sha}`)
  const menuText = await page.evaluate(() => document.body.innerText)
  result.check('AC-0.6', 'build id is shown on the menu and is short', menuText.toLowerCase().includes(start.buildId.toLowerCase()) && start.buildId.length <= 12, start.buildId)
  const order = ['drive', 'garage', 'track', 'settings'].map(word => menuText.toLowerCase().search(new RegExp(`\\b${word}\\b`)))
  result.look('AC-0.6', 'position of Drive, Garage, Track, Settings in the page text; order must rise', order)
  result.check('AC-1.39', 'menu no longer says "Coming in stage 1"', !/coming in stage 1/i.test(menuText))

  const gpu = await page.evaluate(() => window.__probe.gpu())
  result.check('AC-0.5', 'graphics card name is real and matches my own reading', gpu.some(name => name === hook.stats.gpu) && !SOFTWARE_GPU.test(hook.stats.gpu), `hook ${hook.stats.gpu}, mine ${gpu.join(' / ')}`)

  const pictures = {}
  const poses = {}, helmets = {}
  for (const quality of ['low', 'high']) {
    await page.evaluate(value => { window.__marker = true; window.__game.setSettings({ quality: value }) }, quality)
    await page.waitForFunction(value => window.__game.state.settings.quality === value, quality)
    await sleep(3000)
    for (const view of VIEWS) {
      const before = log.problems.length
      const shown = await show(page, view)
      result.check('AC-0.5', `hook jumps to ${view.name} (${quality})`, shown)
      await sleep(2500)
      const image = await picture(page, result.file(`${quality}-${view.name}.png`))
      const light = brightness(image)
      const stats = await page.evaluate(() => ({ hook: window.__game.stats(), mine: window.__probe.counts(), buffers: window.__probe.buffers(), lost: window.__probe.lost() }))
      result.check('AC-0.15', `${view.name} draws a picture (${quality})`, light.spread > 8 && stats.mine.drawCalls > 0 && !stats.lost, { ...light, ...stats.mine, buffers: stats.buffers })
      const ratio = stats.hook.drawCalls / stats.mine.drawCalls
      result.check('AC-0.5', `draw calls and triangles match my count (${view.name}, ${quality})`, Math.abs(ratio - 1) < 0.15 && Math.abs(stats.hook.triangles / stats.mine.triangles - 1) < 0.15, `hook ${stats.hook.drawCalls}/${stats.hook.triangles}, mine ${stats.mine.drawCalls}/${stats.mine.triangles}`)
      result.check('AC-0.16', `no errors in ${view.name} (${quality})`, log.problems.length === before, log.problems.slice(before).join(' ; '))
      pictures[`${quality}-${view.name}`] = image
      poses[view.name] = await aroundCar(page)
      if (view.name === 'helmet') helmets[quality] = poses.helmet
    }
  }
  result.check('AC-0.13', 'quality changes without a page reload', await page.evaluate(() => window.__marker === true))
  for (const view of VIEWS) {
    result.check('AC-0.13', `quality changes the picture in ${view.name}`, difference(pictures[`low-${view.name}`], pictures[`high-${view.name}`], 8) > 0.005,
      `${(100 * difference(pictures[`low-${view.name}`], pictures[`high-${view.name}`], 8)).toFixed(1)}% of pixels`)
    result.look('AC-0.15', `open low-${view.name}.png and high-${view.name}.png`, 'drawn correctly?')
  }

  const names = ['grandstand', 'turn', 'helmet']
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
    result.check('AC-0.11', `${names[a]} and ${names[b]} are different views`, difference(pictures[`low-${names[a]}`], pictures[`low-${names[b]}`]) > 0.2)
  }
  for (const name of names) result.info('AC-0.11', `${name} camera, metres from the car's own origin (left, up, ahead)`, poses[name]?.at.map(value => value.toFixed(2)).join() ?? 'car not found in the drawing')
  if (poses.helmet) {
    const [x, y, z] = poses.helmet.at
    result.check('AC-0.11', 'helmet camera is at the driver\'s head', Math.abs(x) < 0.35 && y > 0.7 && y < 1.7 && z > -1.1 && z < 0.7)
  } else result.look('AC-0.11', 'helmet camera is inside the helmet', 'judge low-helmet.png')
  for (const [quality, file] of [['low', 'car-low.glb'], ['high', 'car.glb']]) { // worked out from the wing in the model file and the camera the game really used
    const helmet = helmets[quality]
    if (!result.check('AC-0.25', `helmet camera found (${quality})`, Boolean(helmet))) continue
    const wing = measurePart(await readModel(path.join(options.clone, 'public/models', file)), 'wing_top')
    const seen = covered(wing.faces, helmet.at, helmet.way)
    result.check('AC-0.25', `the top wing stays out of the view ahead (${quality}): nothing within 25 degrees of straight ahead and under 5 degrees above level`, seen.lowestAhead === null || seen.lowestAhead >= 5,
      `covers ${(100 * seen.share).toFixed(1)}% of the picture; lowest part ahead ${seen.lowestAhead?.toFixed(1) ?? 'none'} degrees above level, lowest anywhere ${seen.lowest?.toFixed(1) ?? 'none'}`)
    // Lead's ruling on task #11: under 15 degrees is not a FAIL, but the Lead is told, with a picture.
    result.info('AC-0.25', `clear view above level, straight ahead (${quality})`, seen.lowestAhead === null ? 'the wing is not in the way ahead at all'
      : `${seen.lowestAhead.toFixed(1)} degrees${seen.lowestAhead < 15 ? ` - UNDER 15: send the Lead ${quality}-helmet.png` : ''}`)
  }
  result.look('AC-0.25', 'the top wing does not block the helmet view', 'open low-helmet.png and high-helmet.png')
  if (poses.turn && poses.grandstand) result.check('AC-0.11', 'turn camera is lower than the grandstand camera', poses.turn.at[1] < poses.grandstand.at[1])
  else result.look('AC-0.11', 'turn camera is low, grandstand camera is high', 'judge the pictures')

  // Paint schemes, on the car, not on the menu text.
  await show(page, VIEWS[1])
  const paint = []
  for (const scheme of [0, 1, 2]) {
    await page.evaluate(value => window.__game.setScheme(value), scheme)
    result.check('AC-0.5', `hook sets scheme ${scheme}`, await until(page, { scheme }))
    await sleep(1200)
    paint.push(await picture(page, result.file(`scheme-${scheme}.png`)))
  }
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) result.check('AC-0.9', `schemes ${a} and ${b} look different`, difference(paint[a], paint[b]) > 0.02, `${(100 * difference(paint[a], paint[b])).toFixed(1)}%`)

  // My own frame count against measure(), over the same time.
  const measured = await page.evaluate(async () => {
    const times = []
    let going = true
    const tick = time => { times.push(time); if (going) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
    const hook = await window.__game.measure(4)
    going = false
    const list = Array.isArray(hook.frameTimesMs) ? hook.frameTimesMs : []
    delete hook.frameTimesMs
    return { hook, listed: list.length, listedMs: Math.round(list.reduce((sum, value) => sum + value, 0)), mine: (times.length - 1) / ((times.at(-1) - times[0]) / 1000) }
  })
  result.check('AC-0.5', 'measure() matches my own frame count within 5%', Math.abs(measured.hook.averageFps / measured.mine - 1) < 0.05
    && ['slowest1PercentFps', 'longestFrameMs', 'frames'].every(key => Number.isFinite(measured.hook[key])), measured)

  result.check('AC-0.5', 'measure() lists every frame time', Math.abs(measured.listed - measured.hook.frames) <= 1 && Math.abs(measured.listedMs - 4000) < 200, `${measured.listed} frames, ${measured.listedMs} ms`)

  // Resize and lost focus.
  for (const size of [{ width: 1920, height: 1080 }, { width: 900, height: 600 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size)
    await sleep(700)
    const canvas = await page.evaluate(() => Math.max(...[...document.querySelectorAll('canvas')].map(item => item.getBoundingClientRect().width)))
    result.check('AC-0.16', `picture fills a ${size.width}x${size.height} window`, Math.abs(canvas - size.width) < 2, canvas)
  }
  await page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')) })

  // Small text on each screen, for the Reviewer's readable-at-1280x720 check.
  for (const view of VIEWS) {
    await show(page, view)
    const small = await page.evaluate(() => [...document.body.querySelectorAll('*')]
      .filter(item => [...item.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()) && item.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map(item => ({ size: parseFloat(getComputedStyle(item).fontSize), text: item.textContent.trim().slice(0, 30), box: item.getBoundingClientRect().toJSON() }))
      .filter(item => item.size < 13 || item.box.left < -1 || item.box.right > innerWidth + 1 || item.box.top < -1 || item.box.bottom > innerHeight + 1)
      .map(item => `${item.text} (${item.size}px)`))
    result.info('AC-0.6', `text under 13 px or off the window in ${view.name}`, small.join(', ') || 'none')
  }

  result.check('AC-0.2', 'no request to any outside host', log.outside.length === 0, log.outside.join(' ') || `${log.requests.length} requests, all local`)
  result.check('AC-0.2', 'every file loads from /Sprint-Car-Game/ (letter case counts)', server.missing.length === 0, server.missing.join(' ') || 'none missing')
  result.check('AC-0.7', 'the game loads both car models', ['car.glb', 'car-low.glb'].every(name => log.requests.some(item => item.includes(`/models/${name}`))), log.requests.filter(item => item.includes('.glb')).join(' '))
  result.check('AC-0.16', 'no console errors, page errors or failed requests in the whole run', log.problems.length === 0, log.problems.join(' ; ') || 'none')
  result.info('AC-0.16', 'console warnings', [...new Set(log.warnings)].join(' ; ') || 'none')
  await close()
})
result.save()
