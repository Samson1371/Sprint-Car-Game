// AC-0.14. HEAVY: every other seat must be idle. About 8 minutes.
// node 14-frame-rate.mjs --clone=<dir> [--half | --high] [--rounds=1] [--views=menu,garage] [--out=<dir>]   --high: one round on High, for information only
import fs from 'node:fs'
import { LIMIT, longestSlow, summary } from './frames.mjs'
import { SOFTWARE_GPU, VIEWS as ALL, args, openPage, powershell, report, show, sleep, withGame } from './lib.mjs'

const options = args()
const result = report(options.half ? '14-frame-rate-half' : options.high ? '14-frame-rate-high' : '14-frame-rate', options)
const VIEWS = options.views ? ALL.filter(view => options.views.split(',').includes(view.name)) : ALL // --views to repeat the ones that somebody's hand on the mouse spoiled
const WARM_UP = 5, SECONDS = 20, ROUNDS = options.high ? 1 : Number(options.rounds ?? 3), QUALITY = options.high ? 'high' : 'low'

const load = () => powershell(`$a=@{};Get-Process|%{if($_.CPU){$a[$_.Id]=$_.CPU}};Start-Sleep 3;Get-Process|?{$_.CPU -and $a.ContainsKey($_.Id)}|%{[pscustomobject]@{Name=$_.ProcessName;Id=$_.Id;CpuSeconds=[math]::Round($_.CPU-$a[$_.Id],2)}}|Sort-Object CpuSeconds -Descending|Select-Object -First 12|ConvertTo-Json -Compress`)
const plugged = powershell('Add-Type -AssemblyName System.Windows.Forms;[System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus')
result.check('AC-0.14', 'laptop is plugged in', plugged === 'Online', plugged)
const before = load()
fs.writeFileSync(result.file('load-before.json'), before)
result.look('AC-0.14', 'CPU seconds used in 3 s before the test, top 5', JSON.parse(before).slice(0, 5).map(item => `${item.Name} ${item.CpuSeconds}`))

const runs = Object.fromEntries(VIEWS.map(view => [view.name, []]))
let gpu = 'unknown'
let stopped = false
await withGame(options, async ({ url, browser }) => {
  for (let round = 1; round <= ROUNDS && !stopped; round++) {
    const { page, log, close } = await openPage(browser, url, { probe: false, ...(options.half ? { viewport: { width: 640, height: 360 } } : {}) })
    await page.bringToFront()
    await page.evaluate(quality => window.__game.setSettings({ quality }), QUALITY)
    if (options.high) await sleep(10_000) // High downloads its own files first
    gpu = await page.evaluate(() => {
      const context = document.createElement('canvas').getContext('webgl2')
      const name = context.getParameter(context.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
      context.getExtension('WEBGL_lose_context').loseContext()
      return name
    })
    if (SOFTWARE_GPU.test(gpu)) { stopped = true; await close(); break }
    for (const view of VIEWS) {
      if (!await show(page, view)) { result.check('AC-0.14', `could not open ${view.name}`, false); continue }
      await sleep(WARM_UP * 1000)
      const got = await page.evaluate(async seconds => {
        const times = []
        let stray = 0 // this script sends no input, so any event is somebody's hand on the laptop
        const INPUTS = ['pointermove', 'pointerdown', 'wheel', 'keydown']
        const note = () => { stray++ }
        for (const name of INPUTS) addEventListener(name, note, { capture: true, passive: true })
        let hidden = document.visibilityState !== 'visible' || !document.hasFocus()
        const mine = new Promise(resolve => {
          const tick = time => {
            times.push(time)
            hidden ||= document.visibilityState !== 'visible'
            if (time - times[0] < seconds * 1000) requestAnimationFrame(tick)
            else resolve()
          }
          requestAnimationFrame(tick)
        })
        const [hook] = await Promise.all([window.__game.measure(seconds), mine])
        for (const name of INPUTS) removeEventListener(name, note, { capture: true })
        const canvas = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]
        return { times, hidden, stray, hook, stats: window.__game.stats(), pixels: `${canvas.width}x${canvas.height}`, quality: window.__game.state.settings.quality }
      }, SECONDS)
      const { frameTimesMs = [], ...hook } = got.hook
      let clock = 0
      const hookSlow = frameTimesMs.length ? longestSlow([0, ...frameTimesMs.map(time => clock += time)]) : null
      const run = { ...summary(got.times), hookSlow, hook, hidden: got.hidden, stray: got.stray, pixels: got.pixels, stats: got.stats, quality: got.quality }
      runs[view.name].push(run)
      console.log(`round ${round} ${view.name}: ${run.average} fps, slowest 1% ${run.slowest1}, longest ${run.longestMs} ms, under 30 for ${run.slowSeconds} s, stray input ${run.stray}`)
    }
    if (log.problems.length) result.check('AC-0.16', `no errors in round ${round}`, false, log.problems.join(' ; '))
    await close()
  }
})
result.check('AC-0.14', 'real graphics card, not software', !stopped, gpu)
fs.writeFileSync(result.file('load-after.json'), load())
for (const [name, list] of Object.entries(runs)) {
  if (list.length !== ROUNDS) { result.check('AC-0.14', `${name}: all runs`, false, list.length); continue }
  const middle = list.toSorted((a, b) => a.average - b.average)[ROUNDS >> 1]
  const averages = list.map(run => run.average)
  const text = `averages ${averages.join(' / ')}; middle: slowest 1% ${middle.slowest1}, longest ${middle.longestMs} ms, under 30 for ${middle.slowSeconds} s; ${middle.pixels}, ${middle.stats.drawCalls} draw calls, ${middle.stats.triangles} triangles`
  if (options.high) {
    result.info('AC-0.15', `${name} on High, not judged`, `${text}; quality ${middle.quality}, stray input ${middle.stray}`)
    continue
  }
  if (options.half) { result.info('AC-0.14', `${name} at half resolution`, text); continue }
  result.check('AC-0.14', `${name}: average 30 or better`, middle.average >= LIMIT, text)
  result.check('AC-0.14', `${name}: never under 30 for 3 s or longer`, middle.slowSeconds < 3 && middle.hookSlow !== null && middle.hookSlow < 3,
    `seconds under 30, mine ${list.map(run => run.slowSeconds).join(' / ')}; from measure() ${list.map(run => run.hookSlow).join(' / ')}`)
  result.check('AC-0.14', `${name}: test was fair (window visible, Low, no stray input, runs within 10%)`, list.every(run => !run.hidden && run.stray === 0 && run.quality === 'low') && Math.max(...averages) / Math.min(...averages) <= 1.1,
    'a FAIL here means measure again, not a slow game')
  result.check('AC-0.5', `${name}: measure() agrees with my count within 5%`, list.every(run => Math.abs(run.hook.averageFps / run.average - 1) < 0.05), list.map(run => run.hook.averageFps.toFixed(1)).join(' / '))
}
result.save({ gpu, runs })
