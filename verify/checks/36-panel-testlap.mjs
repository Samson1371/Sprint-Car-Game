// AC-1.17, 1.18, and 1.2 with slow frames. HEAVY: needs the machine. About 2 minutes.
// node 36-panel-testlap.mjs --clone=<dir> --sha=<commit> [--only=panel|testlap] [--out=<dir>]
import { args, isBuildOf, report, withGame } from './lib.mjs'
import { visibleText } from './messages.mjs'
import { counted, hands, openDrive, pathGap, press, race, record, sleep, startDrive, state, until } from './drive.mjs'

const options = args(), wanted = part => !options.only || options.only === part
const result = report(options.only ? `36-panel-testlap-${options.only}` : '36-panel-testlap', options)
const round = (value, digits = 2) => value === null || value === undefined ? null : +value.toFixed(digits)
const PLAIN = ['Rear grip', 'Slide forgiveness', 'Throttle bite', 'Steering speed']

/** Every slider on screen, with the words beside it. */
const sliders = page => page.evaluate(() => [...document.querySelectorAll('input[type=range],[role=slider]')].filter(item => item.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map(item => {
  let row = item, text = (item.labels?.[0]?.innerText ?? item.getAttribute('aria-label') ?? '').trim()
  while (!text && row.parentElement && row.parentElement.querySelectorAll('input[type=range],[role=slider]').length === 1) { row = row.parentElement; text = row.innerText.trim() }
  const box = item.getBoundingClientRect()
  return { text: text.replace(/\s+/g, ' '), value: Number(item.value ?? item.getAttribute('aria-valuenow')), min: Number(item.min ?? item.getAttribute('aria-valuemin')), max: Number(item.max ?? item.getAttribute('aria-valuemax')), x: box.x, y: box.y + box.height / 2, width: box.width }
}))
const button = async (page, pattern) => page.evaluateHandle(source => [...document.querySelectorAll('button,[role=button]')].filter(item => item.checkVisibility({ opacityProperty: true, visibilityProperty: true })).find(item => new RegExp(source, 'i').test(item.innerText || item.getAttribute('aria-label') || '')) ?? null, pattern.source).then(handle => handle.asElement())
const setSlider = async (page, name, share) => {
  const item = (await sliders(page)).find(slider => slider.text.toLowerCase().includes(name.toLowerCase()))
  if (!item) return null
  await page.mouse.click(item.x + 3 + (item.width - 6) * share, item.y); await sleep(150)
  return (await sliders(page)).find(slider => slider.text.toLowerCase().includes(name.toLowerCase())).value
}
const clipboard = page => page.evaluate(() => navigator.clipboard.readText()).catch(error => `cannot read: ${error.message}`)
const permissions = ['clipboard-read', 'clipboard-write']

await withGame(options, async ({ url, browser }) => {
  if (wanted('panel')) {
    const { page, log, close } = await openDrive(browser, url, { permissions })
    await startDrive(page)
    result.check('AC-1.17', 'no panel until F2', (await sliders(page)).length === 0)
    await press(page, 'F2'); await sleep(300)
    const first = await sliders(page)
    await page.screenshot({ path: result.file('panel.png') })
    result.check('AC-1.17', 'F2 opens a panel with 8 to 10 sliders', first.length >= 8 && first.length <= 10, first.map(item => item.text))
    result.check('AC-1.17', 'with these four among them, and a name on each', PLAIN.every(name => first.some(item => item.text.toLowerCase().includes(name.toLowerCase()))) && first.every(item => /[a-z]{3}/i.test(item.text)))
    result.check('AC-1.17', 'the drive goes on with the panel open', (await state(page)).screen === 'race')

    // After a click on a slider the keys must still drive, and must not move the slider.
    for (const [name, up, left] of [['arrows', 'ArrowUp', 'ArrowLeft'], ['WASD', 'KeyW', 'KeyA']]) {
      await setSlider(page, PLAIN[0], 0.5)
      const before = (await sliders(page)).map(item => item.value)
      const rows = await record(page, async () => { await page.keyboard.down(up); await page.keyboard.down(left); await sleep(900); await page.keyboard.up(left); await page.keyboard.up(up) })
      const after = (await sliders(page)).map(item => item.value)
      result.check('AC-1.17', `${name} still drive after clicking a slider, and leave the sliders alone`, Math.max(...rows.map(row => row.gas)) > 0.3 && Math.max(...rows.map(row => row.steer)) > 0.05 && JSON.stringify(before) === JSON.stringify(after), { gas: round(Math.max(...rows.map(row => row.gas))), steer: round(Math.max(...rows.map(row => row.steer))), before, after })
      await press(page, 'KeyR')
    }
    const reset = await button(page, /reset|default/), start = first.map(item => item.value)
    const shown = async () => (await sliders(page)).map(item => item.value)
    if (result.check('AC-1.17', 'there is a button that resets the sliders', Boolean(reset))) { await reset.click(); await sleep(200); result.check('AC-1.17', 'reset puts every slider back', JSON.stringify(await shown()) === JSON.stringify(start), await shown()) }

    // The same short drive from the start line with each named slider at both ends, twice each. Everything is timed from the frame where
    // the gas or the steering first shows, so a late key press doesn't count as a difference.
    const trial = async stick => {
      await page.evaluate(() => window.__game.goto('menu')); await sleep(150); await startDrive(page); await sleep(350)
      const rows = await record(page, async () => {
        if (stick) { await hands(page, { gas: 1 }); await sleep(900); await page.evaluate(() => { window.__left = performance.now() }); await hands(page, { gas: 1, steer: 1 }); await sleep(1300); await hands(page) }
        else { await page.evaluate(() => addEventListener('keydown', event => { if (event.code === 'ArrowLeft') window.__left = performance.now() }, { once: false, capture: true })); await page.keyboard.down('ArrowUp'); await sleep(900); await page.keyboard.down('ArrowLeft'); await sleep(1300); await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp') }
      })
      // Steering help moves the front wheels a little from the start, so the turn begins at a tenth of the most, after 0.7 s of gas.
      const go = rows.findIndex(row => row.gas > 0.01), most = Math.max(...rows.map(row => row.steer)), turn = rows.findIndex(row => row.now > rows[go].now + 700 && row.steer >= most * 0.1)
      const near = (from, seconds) => rows.slice(from).find(row => row.now - rows[from].now >= seconds * 1000) ?? rows.at(-1)
      const end = near(turn, 1.1), there = rows.findIndex((row, i) => i > turn && row.steer >= most * 0.6), before = rows[there - 1]
      // turnIn goes by the run's own most, so a slow key that never gets far can look quick. `early` is the wheel angle 0.25 s after the press.
      const pressed = await page.evaluate(() => window.__left), early = rows.find(row => row.now >= pressed + 250).steer
      const reached = before.now + (rows[there].now - before.now) * (most * 0.6 - before.steer) / (rows[there].steer - before.steer)
      return { launch: near(go, 0.25).speed, slide: Math.max(...rows.slice(turn, rows.indexOf(end) + 1).map(row => row.slide)), gone: Math.hypot(end.p[0] - rows[turn].p[0], end.p[2] - rows[turn].p[2]), turnIn: (reached - rows[turn].now) / 1000, early }
    }
    // What each slider's name promises to change.
    const plans = [['Rear grip', false, ['slide', 'gone']], ['Slide forgiveness', false, ['slide', 'gone']], ['Throttle bite', false, ['launch']], ['Steering speed', false, ['turnIn', 'early']], ['Steering speed', true, ['turnIn', 'early']]], tried = []
    for (const [name, stick, keys] of plans) {
      const low = await setSlider(page, name, 0), one = [await trial(stick), await trial(stick)], high = await setSlider(page, name, 1), two = [await trial(stick), await trial(stick)]
      tried.push({ name, stick, keys, low, high, one, two })
      if (reset) await reset.click()
    }
    const mean = (list, key) => (list[0][key] + list[1][key]) / 2
    /** How far two runs at one setting usually differ. */
    const noise = Object.fromEntries(Object.keys(tried[0].one[0]).map(key => [key, tried.flatMap(({ one, two }) => [one, two]).map(([a, b]) => Math.abs(a[key] - b[key])).sort((a, b) => a - b)[tried.length]]))
    for (const { name, stick, keys, low, high, one, two } of tried) {
      const got = keys.map(key => ({ key, low: mean(one, key), high: mean(two, key) })), works = got.some(item => Math.abs(item.high - item.low) > Math.max(3 * noise[item.key], 0.05 * Math.abs(item.high + item.low) / 2))
      result.check('AC-1.17', `${name} changes the driving at once, ${stick ? 'with the stick' : 'on the keys'}`, low !== null && high > low && works, got.map(item => `${item.key} ${round(item.low, 3)} at ${low}, ${round(item.high, 3)} at ${high}, two runs alike differ ${round(noise[item.key], 3)}`))
    }
    // Changing one while moving must not restart or move the car.
    const rows = await record(page, async () => { await hands(page, { gas: 0.6 }); await sleep(600); await setSlider(page, PLAIN[0], 0.9); await sleep(500); await hands(page) })
    const jump = Math.max(...rows.slice(1).map((row, i) => Math.hypot(row.p[0] - rows[i].p[0], row.p[2] - rows[i].p[2]) - row.speed * (row.now - rows[i].now) / 1000))
    result.check('AC-1.17', 'moving a slider while driving does not make the car jump', jump < 0.5, `${round(jump)} m`)

    const copy = await button(page, /copy/)
    if (result.check('AC-1.17', 'there is a button that copies the settings', Boolean(copy))) {
      await copy.click(); await sleep(300)
      const one = await clipboard(page)
      await setSlider(page, PLAIN[1], 0.2); await copy.click(); await sleep(300)
      const two = await clipboard(page), now = await sliders(page)
      const words = text => text.toLowerCase().replace(/[^a-z]/g, '')
      result.check('AC-1.17', 'what is copied names the settings and follows the sliders', one !== two && PLAIN.every(name => words(two).includes(words(name))) && (two.match(/-?\d+(\.\d+)?/g) ?? []).length >= now.length, two.slice(0, 600))
    }
    await press(page, 'F2'); await sleep(300)
    result.check('AC-1.17', 'F2 closes the panel', (await sliders(page)).length === 0)
    result.check('AC-1.42', 'no errors with the panel', log.problems.length === 0, log.problems.join(' ; ') || 'none')
    await close()
  }

  if (wanted('testlap')) {
    // Two test laps side by side. One player has changed everything and presses F8 while driving. The other has a slow computer and
    // presses it on the menu. F8 has to drive exactly the same path in both: it uses the defaults, and slow frames change nothing.
    const choices = { quality: 'low', volume: 0.3, steeringHelp: 0.2 }
    const lap = async slow => {
      const opened = await openDrive(browser, url, { permissions, plugged: false }), { page, ctx } = opened
      const before = {}
      if (!slow) {
        await page.evaluate(value => window.__game.setSettings(value), choices)
        await startDrive(page); await press(page, 'KeyC')
        await press(page, 'F2'); await sleep(300)
        before.grip = await setSlider(page, PLAIN[0], 0.1); before.sliders = (await sliders(page)).map(item => item.value)
        await press(page, 'F2')
      } else {
        await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
      }
      before.state = await state(page)
      const text = await visibleText(page)
      let shown = false
      const rows = await record(page, async () => {
        await press(page, 'F8')
        shown = await page.waitForFunction(() => /slowest/i.test(document.body.innerText) && /1 ?%/.test(document.body.innerText), null, { timeout: 150_000, polling: 250 }).then(() => true, () => false)
      })
      await page.screenshot({ path: result.file(`report-${slow ? 'slow' : 'player'}.png`) })
      return { ...opened, before, rows, shown, words: (await visibleText(page)).filter(line => !text.includes(line)) }
    }
    const [mine, slow] = await Promise.all([lap(false), lap(true)])
    for (const [name, run] of [['player', mine], ['slow computer, from the menu', slow]]) {
      // The drive begins where the car jumps to the start, and ends with the report.
      const moving = run.rows.filter(row => row.speed > 0.3), seconds = moving.slice(1).reduce((sum, row, i) => sum + counted(row.now - moving[i].now), 0) // the game drops what a frame takes over 0.1 s
      run.moving = moving
      result.check('AC-1.18', `${name}: F8 drives for 60 seconds by itself, then shows a report`, run.shown && Math.abs(seconds - 60) < 3, { seconds: round(seconds, 1), report: run.shown, frames: moving.length, 'frames a second': round(moving.length / seconds, 1) })
    }
    if (mine.moving.length > 100 && slow.moving.length > 100) {
      // Every place the slow page showed has to lie on the other's path. The other way round says nothing: at 13 frames a second the slow
      // page's points are metres apart, and a straight line between them cuts the corner.
      result.check('AC-1.18', 'the same path both times, with other settings and at another frame rate (AC-1.2)', pathGap(mine.moving, slow.moving) < 0.15, `furthest apart ${round(pathGap(mine.moving, slow.moving), 3)} m`)
      const laps = [mine, slow].map(run => [...new Set(run.rows.map(row => row.lap.last).filter(value => value !== null))])
      result.check('AC-1.18', 'the same lap times to the last digit', laps[0].length > 0 && JSON.stringify(laps[0]) === JSON.stringify(laps[1]), laps)
    }
    result.check('AC-1.18', 'the chase camera the whole way, for a player who had the helmet camera', mine.before.state.raceCamera === 'helmet' && mine.moving.slice(5, -5).every(row => row.view === 'chase'), [...new Set(mine.moving.map(row => row.view))])
    const { page } = mine, words = mine.words.join(' | '), now = await state(page)
    const { gpu } = await page.evaluate(() => window.__game.stats()), own = mine.moving.length / ((mine.moving.at(-1).now - mine.moving[0].now) / 1000)
    const average = Number(/average[^0-9]*(\d+(?:\.\d+)?)/i.exec(words)?.[1]), slowest = Number(/slowest[^0-9]*1 ?%[^0-9]*(\d+(?:\.\d+)?)/i.exec(words)?.[1])
    result.check('AC-1.18', 'the report shows build, quality, graphics card, average and slowest 1%', words.toLowerCase().includes(now.buildId.toLowerCase()) && (!options.sha || isBuildOf(now.buildId, options.sha)) && /\blow\b/i.test(words) && words.includes(gpu.slice(0, 20)) && average > 0 && slowest > 0, words.slice(0, 700))
    result.check('AC-1.18', 'its average agrees with my own count within 10%', Math.abs(average / own - 1) < 0.1, `${average} and ${round(own, 1)}`)
    const copy = await button(page, /copy/)
    if (result.check('AC-1.18', 'the report has a copy button', Boolean(copy))) {
      await copy.click(); await sleep(300)
      const text = await clipboard(page)
      result.check('AC-1.18', 'what is copied has the same facts', text.includes(now.buildId) && /low/i.test(text) && text.includes(gpu.slice(0, 20)) && [average, slowest].every(value => text.includes(String(value))), text.slice(0, 700))
    }
    await press(slow.page, 'Escape'); await sleep(600)
    result.check('AC-1.18', 'started on the menu, it goes back to the menu', slow.before.state.screen === 'menu' && (await state(slow.page)).screen === 'menu', { before: slow.before.state.screen, after: (await state(slow.page)).screen })
    // Back to the player's own choices.
    await press(page, 'Escape'); await sleep(400)
    if ((await state(page)).screen !== 'race') await page.evaluate(() => window.__game.goto('race'))
    await until(page, { screen: 'race' })
    const after = await state(page)
    await press(page, 'F2'); await sleep(300)
    const values = (await sliders(page)).map(item => item.value)
    result.check('AC-1.18', 'afterward the player has their own settings, camera and tuning again', JSON.stringify(after.settings) === JSON.stringify(mine.before.state.settings) && after.raceCamera === 'helmet' && JSON.stringify(values) === JSON.stringify(mine.before.sliders), { settings: after.settings, camera: after.raceCamera, before: mine.before.sliders, after: values })
    await press(page, 'F2')
    const free = await record(page, async () => { await page.keyboard.down('ArrowUp'); await sleep(900); await page.keyboard.up('ArrowUp') })
    result.check('AC-1.18', 'and the player drives again', free.at(-1)?.gas > 0.3 && await race(page) !== null, round(free.at(-1)?.gas))
    for (const [name, run] of [['player', mine], ['slow computer', slow]]) { result.check('AC-1.42', `no errors in the test lap, ${name}`, run.log.problems.length === 0, run.log.problems.join(' ; ') || 'none'); await run.close() }
  }
}, ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'])
result.save()
