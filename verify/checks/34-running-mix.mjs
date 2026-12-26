// AC-1.30, 1.36 and 1.37 on what the game really plays. HEAVY: needs the machine.
// node 34-running-mix.mjs --clone=<dir> [--only=background|plan|drive] [--engine=<name> --tires=<name> --wall=<name>] [--out=<dir>]
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { HOME, args, openPage, report, sleep, until, withGame } from './lib.mjs'
import { judgeBackground, LIMITS, mixed, soonAgain, standsOut } from './background.mjs'
import { judgeBelow, judgeEngine, judgePause, nameStems } from './engine-sound.mjs'
import { RATE, decode, highTones, hum, loudness } from './sound.mjs'
import { lane, read, toward } from './drivers.mjs'
import { place } from './track.mjs'
import { LOCK, hands, openDrive, pilot, press, race, startDrive } from './drive.mjs'

const options = args(), wanted = part => !options.only || options.only === part
const result = report(options.only ? `34-running-mix-${options.only}` : '34-running-mix', options)
const EARS = { path: path.join(import.meta.dirname, 'ears.js') }
const TRACK = (options.track ?? 'crowd,far-cars').split(','), VOLUME = 0.7
const files = path.join(options.clone, 'public/audio')

/** Writes a recording as a sound file I can keep and listen to, and reads it back at my own rate. */
function keep(name, text, rate) {
  const data = Buffer.from(text, 'base64'), head = Buffer.alloc(44)
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(3, 20); head.writeUInt16LE(1, 22)
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(32, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40)
  const file = result.file(`${name}.wav`)
  fs.writeFileSync(file, Buffer.concat([head, data]))
  return decode(file)
}
/** Stops the recording. Stems come back at the level they reach the speakers with. */
async function take(page, name) {
  const got = await page.evaluate(() => window.__ears.stop()), stems = {}
  const pack = index => page.evaluate(n => window.__ears.pack(n), index)
  for (const i of got.names.keys()) {
    const raw = keep(`${name}-${i}-${got.names[i]}`, await pack(i + 1), got.rate)
    // The volume and other gains after the tap, following their changes.
    let k = 0
    for (let n = 0; n < raw.length; n++) {
      const at = got.from + n / RATE
      while (k < got.samples.length - 1 && got.samples[k + 1].at <= at) k++
      raw[n] *= got.samples[k]?.factors[i] ?? 1
    }
    const before = stems[got.names[i]]
    if (before) for (let n = 0; n < Math.min(before.length, raw.length); n++) before[n] += raw[n]
    else stems[got.names[i]] = raw
  }
  fs.writeFileSync(result.file(`${name}-readings.json`), JSON.stringify({ from: got.from, names: got.names, samples: got.samples }))
  return { from: got.from, samples: got.samples, stems, mix: keep(`${name}-mix`, await pack(0), got.rate) }
}
const wake = async page => { await press(page, 'ArrowDown'); await page.evaluate(volume => window.__game.setSettings({ volume }), VOLUME) }
const flags = ['--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling']

let extra
await withGame(options, async ({ url, browser }) => {
  let levels = null, plan = null
  // Half an hour of what the track sound lines up, seen in a minute with a fast clock, while the other page is recorded.
  const lined = !wanted('plan') ? null : (async () => {
    const { page, close } = await openPage(browser, url, { probe: false, init: ['window.__clock = 30', EARS] })
    await wake(page); await page.evaluate(() => window.__game.setSettings({ volume: 0 })); await sleep(60_000)
    const starts = (await page.evaluate(() => window.__ears.starts)).filter(item => TRACK.includes(item.name))
    await close()
    return starts
  })()
  if (wanted('background') || wanted('plan')) { // The track sound alone, on the menu
    const { page, log, close } = await openPage(browser, url, { probe: false, init: [EARS] })
    await page.bringToFront(); await wake(page); await sleep(6000) // fades in
    const kinds = await page.evaluate(() => window.__ears.start())
    await sleep(45_000)
    const tape = await take(page, 'background')
    levels = Object.fromEntries(Object.entries(tape.stems).map(([name, samples]) => [name, loudness(samples)]))
    result.info('AC-1.30', 'what plays on the menu, and how loud', { kinds: [...new Set(kinds)], levels, mix: loudness(tape.mix) })
    result.check('AC-1.30', 'the crowd and the far-off cars both play, and nothing else but the hum', TRACK.every(name => levels[name] > -70) && Object.keys(levels).every(name => TRACK.includes(name) || name === 'tone' || levels[name] < -90), Object.keys(levels).filter(name => levels[name] >= -90))
    const judged = judgeBackground(tape.mix)
    for (const row of judged.rows) result.check('AC-1.30', `running mix, 45 s: ${row.what}`, row.ok, row.got)
    // The hum against the stage 0 loop, both at volume 0.7, where stage 0 played it at 0.49 of the file.
    const old = path.join(HOME, 'sound', 'stage0-ambience.webm')
    fs.mkdirSync(path.dirname(old), { recursive: true })
    fs.writeFileSync(old, execFileSync('git', ['show', 'ac825a5:public/audio/ambience.webm'], { cwd: import.meta.dirname, maxBuffer: 1 << 26 }))
    const was = hum(decode(old)).dB + 20 * Math.log10(0.49), now = Math.max(judged.hum.dB, tape.stems.tone ? loudness(tape.stems.tone) : -200)
    result.check('AC-1.30', `generator hum at least ${LIMITS.humDrop} dB lower than in stage 0`, now <= was - LIMITS.humDrop, `${was.toFixed(1)} dB then, ${now.toFixed(1)} dB now, ${judged.hum.lines.join(', ') || 'no'} Hz`)
    result.check('AC-1.42', 'no errors while listening on the menu', log.problems.length === 0, log.problems.join(' ; ') || 'none')
    await close()
  }
  if (wanted('plan')) {
    const starts = plan = await lined, last = Math.max(...starts.map(item => item.at))
    result.info('AC-1.30', 'pieces lined up', `${starts.length} in ${(last / 60).toFixed(0)} minutes of game time`)
    // Moments loud enough to stand out in the mix, and how soon the same one comes round again.
    const sources = Object.fromEntries(TRACK.map(name => [name, decode(path.join(files, `${name}.webm`))]))
    for (const type of ['webm', 'm4a']) { // Safari plays the m4a files, which this Chrome never does
      const set = Object.fromEntries(TRACK.map(name => [name, decode(path.join(files, `${name}.${type}`))])), { steady, passing } = highTones(mixed(set, levels, TRACK.at(-1)))
      result.check('AC-1.30', `whole ${type} recordings at their level in the mix: no high tone`, !steady.length && !passing.length, [...steady, ...passing].map(item => `${item.hz} Hz +${item.over} dB, ${item.under} dB under the whole`).join(', ') || 'none')
    }
    const found = standsOut(sources, levels), again = found.map(moment => ({ ...moment, ...soonAgain(starts, moment) }))
    result.info('AC-1.30', 'moments that stand out from the mix by 4 dB or more', found.length ? found.map(item => `${item.name} ${item.at} s +${item.over} dB`).join(', ') : 'none')
    const soon = again.filter(item => item.shortest !== null && item.shortest < 60)
    result.check('AC-1.30', 'none of them comes round again within a minute', last > 600 && !soon.length, again.map(item => `${item.name} ${item.at} s: played ${item.played} times, soonest again ${item.shortest?.toFixed(0) ?? 'never'} s, usually ${item.usual?.toFixed(0) ?? '-'} s`).join('; ') || 'nothing stands out')
  }
  if (wanted('drive')) {
    const { page, log, close } = await openDrive(browser, url, { probe: false, init: [EARS] })
    await wake(page); await startDrive(page); await sleep(3000)
    // Some sounds are only made when first heard, so slide and rub once before the tape runs.
    const slide = () => (async () => { await hands(page, { steer: 1, gas: 1 }); await sleep(2500); await hands(page); await sleep(500) })()
    // Along the wall at a steady 11 m/s takes little gas. With push, the gas is held well down until 18 m/s.
    const rub = (seconds, push = false) => pilot(page, frame => { const car = read(frame), aim = place(car.s + 9, 18.2), controls = toward({ x: aim.x, z: aim.z, speed: 11, lock: LOCK })(frame); return push ? { ...controls, gas: car.speed < 18 ? 0.7 : 0, brake: 0 } : controls }, seconds)
    await slide(); await press(page, 'KeyR'); await rub(8); await press(page, 'KeyR')
    const kinds = await page.evaluate(() => window.__ears.start())
    await sleep(2000)
    // Speeds from low to high, then full gas and lifts on the straights.
    // Steering help holds gas back, so it is off here: the engine has to be heard at full gas.
    await page.evaluate(() => window.__game.setSettings({ steeringHelp: 0 }))
    let began = 0
    for (const speed of [8, 12, 16]) await pilot(page, lane({ t: 8.5, speed, lock: LOCK }), 5)
    await pilot(page, frame => { const car = read(frame), controls = lane({ t: 8.5, speed: 15, lock: LOCK })(frame); if (!car.turn) { began ||= Date.now(); controls.gas = (Date.now() - began) % 2400 < 1200 ? 1 : 0; controls.brake = 0 } else began = 0; return controls }, 24)
    await rub(5); await rub(10, true)
    await page.evaluate(() => window.__game.setSettings({ steeringHelp: 0.7 }))
    // Lifts the way a driver does: up to speed on each straight with the tires gripping, then off the gas from the middle on.
    await press(page, 'KeyR')
    await pilot(page, frame => { const car = read(frame), controls = lane({ t: 8.5, speed: 16, lock: LOCK })(frame); if (!car.turn) { controls.gas = car.speed < 8 || (car.z > 0 ? car.x < -5 : car.x > 5) ? 1 : 0; controls.brake = 0 } return controls }, 80) // R may leave it standing past the middle, so gas when slow
    await press(page, 'KeyR'); await slide(); await press(page, 'KeyR'); await rub(9)
    await press(page, 'Escape'); await until(page, { screen: 'pause' }); await sleep(3000)
    await page.evaluate(() => window.__game.goto('race')); await sleep(1500)
    result.info('AC-1.36', 'engine speed at the end of the tape', Math.round((await race(page)).car.engineRpm))
    await page.evaluate(() => window.__game.goto('menu')); await sleep(2000)
    const tape = await take(page, 'drive')
    const heard = nameStems(tape)
    result.info('AC-1.36', 'kinds of sound while driving, and the share of the time each is heard', heard)
    const extra = Object.keys(heard).filter(name => !TRACK.includes(name) && name !== 'tone' && heard[name].dB > -90)
    const engine = options.engine ?? extra.filter(name => heard[name].calm > 0.8).sort((a, b) => heard[b].dB - heard[a].dB)[0]
    const wall = options.wall ?? extra.filter(name => name !== engine && heard[name].rubbing > 0.5).sort((a, b) => heard[a].always - heard[b].always)[0] // the tires are heard while rubbing too, but not only then
    const tires = options.tires ?? extra.filter(name => name !== engine && name !== wall).sort((a, b) => heard[b].sliding - heard[a].sliding)[0]
    if (result.check('AC-1.36', 'an engine is heard the whole drive', Boolean(engine), { engine, tires, wall, kinds: [...new Set(kinds)] })) {
      for (const row of judgeEngine(tape, engine)) {
        result.check('AC-1.36', `engine: ${row.what}`, row.ok, row.got)
        if (row.lifts !== undefined) result.check('AC-1.36', 'at least 6 lifts at speed to judge the pops by', row.lifts >= 6, row.lifts)
      }
      const quiet = judgePause(tape, engine)
      result.check('AC-1.36', 'engine is quiet while paused', quiet.ok, quiet.got)
      for (const [what, name] of [['tires', tires], ['wall', wall]]) {
        if (!result.check('AC-1.37', `${what} have a sound of their own`, Boolean(name), name ?? 'not found; name it with --tires= or --wall=')) continue
        const below = judgeBelow(tape, engine, name), silent = judgePause(tape, name)
        result.check('AC-1.37', `${what} stay lower than the engine`, below.ok, below.got)
        if (!below.gasOn) result.look('AC-1.37', `${what} never heard with the gas on, so the gap there is not measured`, '')
        result.check('AC-1.37', `${what} are quiet while paused`, silent.ok, silent.got)
      }
      const menu = tape.stems[engine].subarray(-RATE)
      result.check('AC-1.36', 'no engine left on the menu after quitting', loudness(menu) < -60, `${loudness(menu)} dB`)
    }
    let top = 0
    for (const value of tape.mix) top = Math.max(top, Math.abs(value))
    result.check('AC-1.36', 'the mix is never cut off at the top', top < 1, `peak ${top.toFixed(2)}`)
    result.check('AC-1.42', 'no errors while driving with sound', log.problems.length === 0, log.problems.join(' ; ') || 'none')
    await close()
  }
  extra = { levels, plan }
}, flags)
result.save(extra)
