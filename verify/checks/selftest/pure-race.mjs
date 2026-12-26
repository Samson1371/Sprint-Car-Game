// Tests the stage 1 judging that needs no browser, on made-up recordings and drives, right and wrong.
// node selftest/pure-race.mjs   Runs its parts side by side, about 10 s. --only=<part> runs one.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { args } from '../lib.mjs'
import { seeded } from '../random.mjs'
import { RATE } from '../sound.mjs'
import { mixed, soonAgain, standsOut } from '../background.mjs'
import { judgeBelow, judgeEngine, judgePause, nameStems } from '../engine-sound.mjs'
import { clockRate, pathGap, stillness } from '../drive.mjs'

const FAULTS = [['flat', 'pitch'], ['dull', 'bite'], ['nopops', 'pops'], ['whine', 'whine'], ['gearwhine', 'whine']]
const { only } = args()
if (!only) {
  const codes = await Promise.all(['good', 'rest', ...FAULTS.map(item => item[0])].map(part => new Promise(done => spawn(process.execPath, [fileURLToPath(import.meta.url), `--only=${part}`], { stdio: 'inherit' }).on('exit', done))))
  console.log(codes.every(code => code === 0) ? 'stage 1 rules: as expected' : 'stage 1 rules: NOT as expected')
  process.exit(codes.every(code => code === 0) ? 0 : 1)
}
const random = seeded(11), tau = 2 * Math.PI
const noise = (low, high, n) => { const a = 1 - Math.exp(-tau * high / RATE), b = 1 - Math.exp(-tau * low / RATE); let x = 0, y = 0, z = 0; return Float32Array.from({ length: n }, () => { x += a * (random() * 2 - 1 - x); y += a * (x - y); z += b * (y - z); return y - z }) }

// ---------- A drive with an engine, tires and a wall ----------
const SECONDS = 36, N = SECONDS * RATE
const doing = t => {
  const paused = t >= 32, step = Math.min(t, 32)
  const rpm = step < 4 ? 3000 : step < 8 ? 4000 : step < 12 ? 5200 : step < 26 ? 5200 + 500 * Math.sin((step - 12) * 1.1) : 4600
  const gas = step < 12 ? 0.5 : step < 26 ? ((step - 12) % 3 < 1.6 ? 1 : 0) : 0.4
  return { rpm, gas, slip: step > 26 && step < 29 ? 7 : 0.5, scrape: step > 29 && step < 31.5 ? 0.4 : 0, screen: paused ? 'pause' : 'race' }
}
const hiss = noise(1000, 7000, N), body = noise(100, 900, N), knock = noise(300, 3000, N), skid = noise(300, 1500, N), rub = noise(200, 2500, N)
function drive(wrong = '') {
  const engine = new Float32Array(N), tires = new Float32Array(N), wall = new Float32Array(N)
  let phase = 0, since = 99
  for (let i = 0; i < N; i++) {
    const t = i / RATE, now = doing(t), on = now.screen === 'race' || wrong === 'nopause'
    phase += (wrong === 'flat' ? 4000 : now.rpm) / 120 / RATE
    since = now.gas < 0.1 ? since + 1 / RATE : 0
    if (!on) continue
    let sum = 0
    for (let k = 1; k <= 24; k++) sum += Math.sin(tau * phase * k + k * k) * [1, 0.3, 0.5, 0.2, 0.4, 0.3, 0.2, 1.2][k % 8] / k
    const bite = wrong === 'dull' ? 0.6 : 0.4 + 0.8 * now.gas
    engine[i] = 0.25 * sum * bite + body[i] * 0.1 + hiss[i] * (wrong === 'dull' ? 0.1 : 0.35 * now.gas ** 2 + 0.05)
    if (wrong !== 'nopops' && since > 0 && since < 1.2 && t % 0.16 < 0.012) engine[i] += knock[i] * 2.5
    if (wrong === 'whine') engine[i] += 0.03 * Math.sin(tau * 3100 * t)
    if (wrong === 'gearwhine') engine[i] += 0.12 * Math.sin(tau * phase * 41)
    if (now.slip > 4) tires[i] = skid[i] * (wrong === 'loudtires' ? 3 : 0.25)
    if (now.scrape) wall[i] = rub[i] * 0.2
  }
  const samples = Array.from({ length: SECONDS * 50 }, (_, i) => ({ at: 100 + i / 50, ...doing(i / 50) }))
  return { from: 100, samples, stems: { engine, tires, wall } }
}
const failing = tape => judgeEngine(tape, 'engine').filter(row => !row.ok)
const fault = FAULTS.find(item => item[0] === only)
if (fault) {
  const rows = failing(drive(fault[0]))
  console.log(only.padEnd(10), rows.map(row => `${row.what}: ${row.got}`).join(' | '))
  assert.ok(rows.some(row => row.what.includes(fault[1])), `${only} must fail on "${fault[1]}"`)
}
if (only === 'good') {
  const good = drive()
  assert.deepEqual(failing(good), [])
  assert.ok(judgeBelow(good, 'engine', 'tires').ok && judgeBelow(good, 'engine', 'wall').ok && !judgeBelow(drive('loudtires'), 'engine', 'tires').ok)
  assert.ok(judgePause(good, 'engine').ok && !judgePause(drive('nopause'), 'engine').ok)
  const kinds = nameStems(good)
  assert.ok(kinds.engine.calm > 0.9 && kinds.tires.sliding > 0.5 && kinds.tires.calm < 0.2 && kinds.wall.rubbing > 0.5 && kinds.wall.calm < 0.2, JSON.stringify(kinds))
  console.log('good       ', judgeEngine(good, 'engine').map(row => row.got).join(' | '))
}
if (only !== 'rest') process.exit()

// ---------- A moment that comes back ----------
const far = noise(200, 1500, 40 * RATE), crowd = noise(150, 700, 30 * RATE)
for (let i = 0; i < far.length; i++) far[i] *= 0.2 + 1.5 * Math.exp(-(((i / RATE - 20) / 0.6) ** 2))
const sources = { crowd, far }
assert.equal(mixed(sources, { crowd: -25, far: -30 }, 'far').length, far.length)
assert.ok(standsOut(sources, { crowd: -25, far: -25 }).some(item => item.name === 'far' && Math.abs(item.at - 20) < 1.5))
assert.deepEqual(standsOut(sources, { crowd: -25, far: -55 }), [])
const starts = [[0, 10], [30, 0], [70, 25], [100, 12]].map(([at, offset]) => ({ name: 'far', at, offset, length: 15, rate: 1 }))
assert.deepEqual(soonAgain(starts, { name: 'far', at: 20 }), { played: 2, shortest: 98, usual: 98 })

// ---------- Driving ----------
const row = (t, x, z = 34) => ({ now: t * 1000, p: [x, 0, z], q: [0, 0, 0, 1], v: [1, 0, 0], rpm: 2000, lap: { current: t }, wheels: [[t, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]] })
const path = shift => Array.from({ length: 400 }, (_, i) => { const a = i / 60 + shift; return row(i / 30, 40 * Math.sin(a), 30 * Math.cos(a)) })
assert.ok(pathGap(path(0), path(0.004)) < 0.02, 'the same path seen at other moments')
assert.ok(pathGap(path(0), path(0).map(item => ({ ...item, p: [item.p[0] * 1.02, 0, item.p[2]] }))) > 0.5)
assert.ok(Math.abs(clockRate(path(0)) - 1) < 1e-9)
const from200 = change => path(0).map((item, i) => i < 200 ? item : change(item))
assert.ok(Math.abs(clockRate(from200(item => ({ ...item, now: item.now + 2700 }))) - 1) < 0.02, 'time lost in a recorded long frame is allowed')
assert.ok(clockRate(from200(item => ({ ...item, lap: { current: item.lap.current - 0.5 } }))) < 0.98, 'time lost with no long frame is not')
assert.equal(stillness([row(1, 5), row(1, 5)]), 0)
assert.ok(stillness([row(1, 5), row(1.1, 5)]) > 0.05)
