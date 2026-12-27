// AC-1.40 and the numbers for 1.41. HEAVY: every other seat must be idle. About 7 minutes: the spec sets the four runs.
// node 39-drive-frame-rate.mjs --clone=<dir> [--high] [--one] [--half] [--helmet] [--out=<dir>]   --high: one run on High, reported only.
// --one: a single F8 run on Low, an early look and no verdict. --helmet: only the helmet drive, to try the script; no verdict on speed
import fs from 'node:fs'
import { LIMIT, summary } from './frames.mjs'
import { PAD, SOFTWARE_GPU, args, openPage, powershell, report, sleep, withGame } from './lib.mjs'
import { press, startDrive } from './drive.mjs'

const options = args()
const result = report(`39-drive-frame-rate${options.high ? '-high' : options.half ? '-half' : options.one ? '-one' : options.helmet ? '-helmet' : ''}`, options)
const load = () => powershell(`$a=@{};Get-Process|%{if($_.CPU){$a[$_.Id]=$_.CPU}};Start-Sleep 3;Get-Process|?{$_.CPU -and $a.ContainsKey($_.Id)}|%{[pscustomobject]@{Name=$_.ProcessName;Id=$_.Id;CpuSeconds=[math]::Round($_.CPU-$a[$_.Id],2)}}|Sort-Object CpuSeconds -Descending|Select-Object -First 12|ConvertTo-Json -Compress`)
const plugged = powershell('Add-Type -AssemblyName System.Windows.Forms;[System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus')
result.check('AC-1.40', 'laptop is plugged in', plugged === 'Online', plugged)
const before = load()
fs.writeFileSync(result.file('load-before.json'), before)
result.look('AC-1.40', 'CPU seconds used in 3 s before the test, top 5', JSON.parse(before).slice(0, 5).map(item => `${item.Name} ${item.CpuSeconds}`))

// Keeps nothing but the time of each frame, and steers a plain lap with the pretend controller for the helmet run.
const METER = `(() => {
  let times = null, stray = 0, hidden = false, timer = 0
  for (const name of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(name, () => { if (times) stray++ }, { capture: true, passive: true })
  const tick = now => { if (times) { times.push(now); hidden ||= document.visibilityState !== 'visible' } requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  const gap = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
  window.__meter = {
    start() { times = []; stray = 0; hidden = document.visibilityState !== 'visible' || !document.hasFocus() },
    stop() { const got = { times, stray, hidden }; times = null; return got },
    drive(on) {
      clearInterval(timer)
      if (!on) { window.__pad.axis(0, 0); window.__pad.button(7, 0); return }
      timer = setInterval(() => { // aims at a spot 0.45 s ahead on the middle of the clay
        const car = window.__game.race?.car
        if (!car) return
        const { x, z } = car.position, side = Math.abs(x) <= 42 ? 0 : Math.sign(x), r = 34.5
        const course = car.speed > 1 ? Math.atan2(car.velocity.x, car.velocity.z) : Math.PI / 2, ahead = Math.max(6, car.speed * 0.45)
        let goal
        if (side) { const a = Math.atan2(z, x - side * 42) - ahead / r; goal = [side * 42 + r * Math.cos(a), r * Math.sin(a)] } else goal = [x + Math.sign(z) * ahead, Math.sign(z) * r]
        const steer = Math.max(-0.3, Math.min(0.3, 1.6 * gap(Math.atan2(goal[0] - x, goal[1] - z), course))) - car.slideAngle
        window.__pad.axis(0, -Math.max(-1, Math.min(1, steer / 0.4)))
        window.__pad.button(7, Math.max(0, Math.min(0.7, 0.2 + (14 - car.speed) * 0.12)))
      }, 40)
    },
  }
})()`
const number = (text, pattern) => Number(pattern.exec(text)?.[1])
const quality = options.high ? 'high' : 'low', ROUNDS = options.high || options.half || options.one ? 1 : options.helmet ? 0 : 4, runs = []
let gpu = 'unknown', helmet = null
await withGame(options, async ({ url, browser }) => {
  const { page, log, close } = await openPage(browser, url, { probe: false, init: [PAD, 'window.__pad.plug(true)', METER], ...(options.half ? { viewport: { width: 640, height: 360 } } : {}) })
  await page.bringToFront()
  await page.evaluate(value => window.__game.setSettings({ quality: value }), quality)
  if (options.high) await sleep(12_000)
  gpu = await page.evaluate(() => window.__game.stats().gpu)
  if (!SOFTWARE_GPU.test(gpu)) {
    for (let round = 1; round <= ROUNDS; round++) {
      await page.evaluate(() => window.__game.goto('menu')); await startDrive(page); await sleep(2500)
      await press(page, 'F8')
      await page.evaluate(() => window.__meter.start())
      const shown = await page.waitForFunction(() => /slowest/i.test(document.body.innerText), null, { timeout: 100_000, polling: 500 }).then(() => true, () => false)
      const got = await page.evaluate(() => window.__meter.stop()), text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
      // The 60 seconds before the report.
      const end = got.times.at(-1) - 500, times = got.times.filter(time => time > end - 59_000 && time < end)
      const { drawCalls, triangles } = await page.evaluate(() => window.__game.stats())
      // The game's own slowest 1% may differ from mine, which leaves out both ends: so where are the slow frames? Seconds since F8, and ms.
      const slowFrames = got.times.slice(1).map((time, i) => ({ at: +((time - got.times[0]) / 1000).toFixed(1), ms: +(time - got.times[i]).toFixed(1), counted: time > end - 59_000 && time < end })).filter(frame => frame.ms > 20)
      runs.push({ ...summary(times), shown, stray: got.stray, hidden: got.hidden, drawCalls, triangles, slowFrames, reported: { average: number(text, /average[^0-9]*(\d+(?:\.\d+)?)/i), slowest1: number(text, /slowest[^0-9]*1 ?%[^0-9]*(\d+(?:\.\d+)?)/i) } })
      console.log(`run ${round}: ${JSON.stringify(runs.at(-1))}`)
      await press(page, 'Escape'); await sleep(500)
    }
    if (!options.high && !options.half && !options.one) { // 30 seconds in the helmet camera
      await page.evaluate(() => window.__game.goto('menu')); await startDrive(page); await press(page, 'KeyC'); await sleep(500)
      await page.evaluate(() => window.__meter.drive(true)); await sleep(5000)
      const lap = await page.evaluate(() => window.__game.race.car.position)
      await page.evaluate(() => window.__meter.start()); await sleep(30_000)
      const got = await page.evaluate(() => window.__meter.stop()), { view, car } = await page.evaluate(() => ({ view: window.__game.state.raceCamera, car: window.__game.race.car }))
      await page.evaluate(() => window.__meter.drive(false))
      await page.screenshot({ path: result.file('helmet.png') })
      helmet = { ...summary(got.times), stray: got.stray, hidden: got.hidden, view, speed: car.speed, moved: Math.hypot(car.position.x - lap.x, car.position.z - lap.z) }
    }
  }
  result.check('AC-1.42', 'no errors in the frame rate runs', log.problems.length === 0, log.problems.join(' ; ') || 'none')
  await close()
})
result.check('AC-1.40', 'real graphics card, not software', !SOFTWARE_GPU.test(gpu), gpu)
fs.writeFileSync(result.file('load-after.json'), load())
const text = run => `average ${run.average}, slowest 1% ${run.slowest1}, longest frame ${run.longestMs} ms, under 30 for ${run.slowSeconds} s, ${run.drawCalls ?? '-'} draw calls, ${run.triangles ?? '-'} triangles`
if (options.high || options.half || options.one) result.info(options.high ? 'AC-1.41' : 'AC-1.40', options.high ? 'F8 on High, reported and not judged' : options.one ? 'one F8 run on Low, an early look and not judged' : 'F8 at half resolution, to tell a slow graphics chip from slow code', runs.map(text))
else if (options.helmet) result.check('AC-1.40', 'the helmet run really drove in the helmet camera', helmet?.view === 'helmet' && helmet.speed > 4, helmet && { camera: helmet.view, speed: +helmet.speed.toFixed(1) })
else if (runs.length === ROUNDS) {
  result.info('AC-1.18', 'slowest 1%: the game\'s own report, and mine', runs.map(run => `${run.reported.slowest1} and ${run.slowest1}`))
  const [warm, ...three] = runs, middle = three.toSorted((a, b) => a.average - b.average)[1], averages = three.map(run => run.average)
  result.info('AC-1.40', 'warm-up run, not counted', text(warm))
  result.check('AC-1.40', 'F8 on Low in the chase camera: the middle of three averages 30 or better', middle.average >= LIMIT, `${averages.join(' / ')}; middle: ${text(middle)}`)
  result.check('AC-1.40', 'and never stays below 30 for 3 s or longer', middle.slowSeconds < 3, three.map(run => `${run.slowSeconds} s`))
  result.info('AC-1.40', 'slowest 1%, reported and not judged', three.map(run => run.slowest1))
  result.check('AC-1.40', 'helmet camera for 30 s: averages 30 or better, and never below it for 3 s', helmet.average >= LIMIT && helmet.slowSeconds < 3, text(helmet))
  result.check('AC-1.40', 'the helmet run really drove in the helmet camera', helmet.view === 'helmet' && helmet.speed > 4, { camera: helmet.view, speed: +helmet.speed.toFixed(1) })
  result.check('AC-1.40', 'the test was fair: window visible, no stray input, runs within 10%', [...three, helmet].every(run => !run.hidden && run.stray === 0) && Math.max(...averages) / Math.min(...averages) <= 1.1, 'a FAIL here means measure again, not a slow game')
  result.check('AC-1.18', 'the report agrees with my own count within 5%', three.every(run => Math.abs(run.reported.average / run.average - 1) < 0.05), three.map(run => `${run.reported.average} and ${run.average}`))
} else result.check('AC-1.40', 'all four runs were made', false, runs.length)
result.save({ gpu, runs, helmet })
