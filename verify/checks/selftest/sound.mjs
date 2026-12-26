// Proves the sound rules on sounds with one fault each. Needs ffmpeg and the stage 0 commit.
// node selftest/sound.mjs [--only=rules|webm|m4a|engine]   Alone it takes half a minute; the parts can run side by side.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { HOME, args } from '../lib.mjs'
import { seeded } from '../random.mjs'
import { judgeBackground } from '../background.mjs'
import { RATE, decode, hum, loopLength, loudness, pitchChange, pops } from '../sound.mjs'

const { only } = args()
const wanted = part => !only || only === part
const N = 30 * RATE
const random = seeded(7)
const noise = (low, high, n = N) => {
  const a = 1 - Math.exp(-2 * Math.PI * high / RATE), b = 1 - Math.exp(-2 * Math.PI * low / RATE)
  let x = 0, y = 0, z = 0
  return Float32Array.from({ length: n }, () => { x += a * (random() * 2 - 1 - x); y += a * (x - y); z += b * (y - z); return y - z })
}
const wander = (every, floor) => { const p = Array.from({ length: 400 }, random); return i => { const x = i / RATE / every, k = Math.floor(x) % 399, f = x % 1; return floor + (1 - floor) * (p[k] + (p[k + 1] - p[k]) * f * f * (3 - 2 * f)) } }
const add = (base, make) => base.map((value, i) => value + make(i / RATE, i))
const tau = 2 * Math.PI

const crowd = (() => { const body = noise(150, 700), air = noise(300, 2500), one = wander(0.37, 0.5), two = wander(1.9, 0.6); return body.map((value, i) => value * 0.5 * two(i) + air[i] * 0.12 * one(i)) })()
const burst = noise(3000, 6000), low = noise(200, 700)
const cases = {
  crowd: [crowd, []],
  whine: [add(crowd, t => 0.002 * Math.sin(tau * 7800 * t)), ['steady tone']],
  beep: [add(crowd, t => t % 5 < 0.2 ? 0.02 * Math.sin(tau * 1250 * t) : 0), ['beep']],
  chirp: [add(crowd, (t, i) => t * 1.6 % 1 < 0.3 ? 0.06 * burst[i] : 0), ['chirps']],
  bump: [add(crowd, (t, i) => 0.9 * low[i] * Math.exp(-(((t - 12) / 0.5) ** 2))), ['stands out']],
}
if (wanted('rules')) for (const [name, [samples, expected]] of Object.entries(cases)) {
  const failed = judgeBackground(samples, { loop: 24 }).rows.filter(row => !row.ok)
  console.log(name.padEnd(8), failed.map(row => `${row.what}: ${row.got}`).join(' | ') || 'passes')
  assert.equal(failed.length > 0, expected.length > 0, name)
  for (const word of expected) assert.ok(failed.some(row => row.what.includes(word)), `${name} must fail on "${word}"`)
}

// The stage 0 loop must fail on its tones, its chirping and its returning engine blips.
const folder = path.join(HOME, 'sound')
fs.mkdirSync(folder, { recursive: true })
for (const name of ['ambience.webm', 'ambience.m4a'].filter(item => wanted(item.split('.')[1]))) {
  const file = path.join(folder, `stage0-${name}`)
  fs.writeFileSync(file, execFileSync('git', ['show', `ac825a5:public/audio/${name}`], { cwd: import.meta.dirname, maxBuffer: 1 << 26 }))
  const old = decode(file), judged = judgeBackground(old, { loop: 24 })
  assert.deepEqual(judged.rows.map(row => row.ok), [false, false, false, false], `${name}: ${JSON.stringify(judged.rows)}`)
  assert.ok(judged.hum.dB > -22, 'hum found')
  console.log(name, judged.rows.map(row => row.got).join(' | '), judged.hum)
  // The same loop heard for 70 s in the running game.
  const once = old.subarray(RATE / 2, RATE / 2 + 24 * RATE), long = Float32Array.from({ length: 70 * RATE }, (_, i) => once[i % once.length])
  assert.equal(judgeBackground(long).rows.at(-1).ok, false, 'returning blips are heard in a long recording')
  assert.ok(Math.abs(loopLength(long).seconds - 24) < 0.1)
}
if (wanted('engine')) {
  assert.equal(loopLength(crowd), null)
  assert.ok(hum(add(crowd, t => 0.05 * Math.sin(tau * 60 * t))).dB > -32 && hum(crowd).dB < -90)
  assert.ok(Math.abs(loudness(Float32Array.from({ length: RATE }, (_, i) => Math.sin(tau * 440 * i / RATE))) + 3) < 0.1)

  // An engine at two speeds, and knocks after a lift.
  const engine = (rpm, n = 24000) => { const hiss = noise(300, 3000, n); return Float32Array.from({ length: n }, (_, i) => { let sum = 0; for (let k = 1; k <= 24; k++) sum += Math.sin(tau * rpm / 120 * k * i / RATE + k * k) * [1, 0.3, 0.5, 0.2, 0.4, 0.3, 0.2, 1.2][k % 8] / k; return sum * 0.2 + hiss[i] * 0.1 }) }
  for (const [from, to] of [[6000, 7200], [8000, 6600], [5000, 5000]]) assert.ok(Math.abs(pitchChange(engine(from), engine(to)) / (to / from) - 1) < 0.02, `pitch ${from} to ${to}`)
  const knocks = noise(300, 3000, RATE).map((value, i) => value * 0.1 + (i % 6000 < 200 ? value * 3 : 0))
  assert.ok(pops(knocks) >= 7 && pops(noise(300, 3000, RATE)) < 2, `${pops(knocks)}, ${pops(noise(300, 3000, RATE))}`)
}
console.log('sound rules: as expected')
