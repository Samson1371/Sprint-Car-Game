// Rules for AC-1.36 and 1.37, as plain functions over a recording: one track per kind of sound, and what the car was doing.
// Limits are mine. They are measured signs of "harsh", "popping" and "whine"; whether it sounds right is for the owner's ears.
import { RATE, average, dB, heard, highTones, level, loudness, pitchChange, pops, spectrum } from './sound.mjs'

const SIZE = 4096
const middle = list => list.length ? list.toSorted((a, b) => a - b)[list.length >> 1] : null
const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length
/** Half-second pieces with what the car did in them. `samples` are readings every 20 ms, `from` is when the tape began. */
export function pieces(tape, seconds = 0.5) {
  const out = [], end = Math.min(...Object.values(tape.stems).map(item => item.length)) / RATE
  for (let at = 0; at + seconds <= end; at += seconds / 2) {
    const near = tape.samples.filter(item => item.at - tape.from >= at && item.at - tape.from < at + seconds)
    if (near.length < 4) continue
    const span = key => { const list = near.map(item => item[key] ?? 0); return { low: Math.min(...list), high: Math.max(...list), mean: mean(list) } }
    out.push({ at, screen: near.every(item => item.screen === near[0].screen) ? near[0].screen : null, rpm: span('rpm'), gas: span('gas'), slip: span('slip'), scrape: span('scrape'), cut: name => tape.stems[name].subarray(at * RATE, (at + seconds) * RATE) })
  }
  return out
}
const ears = samples => dB(heard(average(samples, SIZE), SIZE) + 1e-14)
/** Usual level, and share above 1 kHz, over 21 ms frames. The middle frame counts, so knocks on a lift don't. */
function tone(samples) {
  const frames = []
  for (let at = 0; at + 1024 <= samples.length; at += 1024) { const power = spectrum(samples, at, 1024); frames.push([dB(heard(power, 1024) + 1e-14), dB(level(power, 1024, 1000, 8000) + 1e-14) - dB(level(power, 1024, 60, 1000) + 1e-14)]) }
  return { loud: middle(frames.map(item => item[0])), bright: middle(frames.map(item => item[1])) }
}

export function judgeEngine(tape, name) {
  const all = pieces(tape).filter(item => item.screen === 'race' && item.rpm.mean > 0), rows = []
  const steady = all.filter(item => item.rpm.high / item.rpm.low < 1.04)
  // Pitch: the same change in the sound as in the engine speed the race state shows.
  const pairs = []
  for (const [i, a] of steady.entries()) for (const b of steady.slice(i + 1)) {
    const wanted = b.rpm.mean / a.rpm.mean
    if (wanted > 1.1 && wanted < 1.45 || wanted < 0.9 && wanted > 0.69) pairs.push([a, b, wanted])
  }
  const tried = pairs.filter((_, i) => i % Math.ceil(pairs.length / 60) === 0).map(([a, b, wanted]) => ({ wanted, got: pitchChange(a.cut(name), b.cut(name)) }))
  const right = tried.filter(item => Math.abs(item.got / item.wanted - 1) < 0.05).length
  rows.push({ what: 'its pitch follows the engine speed', ok: tried.length >= 10 && right / tried.length >= 0.7, got: `${right} of ${tried.length} pairs of moments within 5%` })
  // Gas on against gas off at about the same engine speed.
  const on = all.filter(item => item.gas.low > 0.6), off = all.filter(item => item.gas.high < 0.1), louder = [], harsher = []
  for (const item of [...on, ...off]) item.tone = tone(item.cut(name))
  for (const a of on) for (const b of off.filter(item => Math.abs(item.rpm.mean / a.rpm.mean - 1) < 0.06)) { louder.push(a.tone.loud - b.tone.loud); harsher.push(a.tone.bright - b.tone.bright) }
  rows.push({ what: 'on the gas it is louder and has more bite than off it, at the same engine speed', ok: louder.length >= 5 && middle(louder) > 1.5 && middle(harsher) > 1, got: `${louder.length} pairs; ${middle(louder)?.toFixed(1)} dB louder, ${middle(harsher)?.toFixed(1)} dB more above 1 kHz` })
  // Pops: knocks a second in the second after a lift, against full gas. Only lifts where the car keeps the engine turning count:
  // with spinning wheels it drops to idle in less than half a second, and there is little left to hear.
  const lifts = tape.samples.filter((item, i) => i > 25 && item.gas < 0.1 && tape.samples[i - 25].gas > 0.6 && tape.samples[i - 1].gas >= 0.1 && item.rpm > 3000 && tape.samples[i + 30]?.rpm > 3000).map(item => item.at - tape.from)
  const after = lifts.map(at => pops(tape.stems[name].subarray(at * RATE, (at + 1.2) * RATE))).filter(Number.isFinite), under = on.map(item => pops(item.cut(name)))
  rows.push({ what: 'it pops on a lift, and does not on steady gas', lifts: after.length, ok: after.length >= 2 && middle(after) >= 1.5 && middle(after) > (middle(under) ?? 0) + 1, got: `${after.length} lifts: ${after.map(value => value.toFixed(1)).join(', ')} knocks a second; on the gas ${middle(under)?.toFixed(1)}` })
  // Whine: a high tone that stays at one place while the engine speed changes, or one line far above the rest at a steady speed.
  const race = all.length ? tape.stems[name].subarray(all[0].at * RATE, (all.at(-1).at + 0.5) * RATE) : new Float32Array(RATE)
  const fixed = highTones(race).steady.filter(item => item.under < 40)
  const sharp = steady.map(item => highTones(item.cut(name)).steady.filter(tone => tone.over > 18 && tone.under < 25)[0]).filter(Boolean)
  rows.push({ what: 'no whine: no high tone that stays put, and no single line far above the rest', ok: fixed.length === 0 && sharp.length / Math.max(1, steady.length) < 0.2, got: `${fixed.slice(0, 3).map(item => `${item.hz} Hz +${item.over} dB all the time`).join(', ') || 'none all the time'}; sharp in ${sharp.length} of ${steady.length} steady moments${sharp[0] ? `, such as ${sharp[0].hz} Hz +${sharp[0].over} dB` : ''}` })
  return rows
}
/** AC-1.37: another sound against the engine, moment by moment, as the ear weighs them. */
export function judgeBelow(tape, engine, name) {
  const all = pieces(tape).filter(item => item.screen === 'race').map(item => ({ at: item.at, gas: item.gas.mean, own: ears(item.cut(name)), engine: ears(item.cut(engine)) })).filter(item => item.own > -65)
  const over = all.filter(item => item.own >= item.engine)
  const least = list => { const close = list.toSorted((a, b) => (b.own - b.engine) - (a.own - a.engine))[0]; return close ? `${(close.engine - close.own).toFixed(1)} dB at ${close.at} s (${list.length} moments)` : 'never heard' }
  return { count: all.length, gasOn: all.filter(item => item.gas >= 0.5).length, ok: all.length > 0 && over.length / all.length <= 0.05, got: all.length ? `smallest gap under the engine: gas on ${least(all.filter(item => item.gas >= 0.5))}, gas off ${least(all.filter(item => item.gas < 0.5))}; middle ${middle(all.map(item => item.engine - item.own)).toFixed(1)} dB` : 'never heard' }
}
/** Quiet on the pause screen, from half a second after it opens. */
export function judgePause(tape, name) {
  const paused = pieces(tape).filter(item => item.screen === 'pause'), late = paused.filter(item => item.at > paused[0].at + 0.5)
  const loudest = late.length ? Math.max(...late.map(item => loudness(item.cut(name)))) : null
  return { ok: loudest !== null && loudest < -60, got: loudest === null ? 'no pause on the tape' : `${loudest.toFixed(0)} dB at most` }
}
/** Which sound is which, from when it is heard: the wall only while rubbing, the tires with slip, the engine always. */
export function nameStems(tape) {
  const all = pieces(tape).filter(item => item.screen === 'race'), out = {}
  for (const name of Object.keys(tape.stems)) {
    const loud = all.map(item => ({ item, on: loudness(item.cut(name)) > -60 })), share = test => { const list = loud.filter(({ item }) => test(item)); return list.length ? list.filter(({ on }) => on).length / list.length : 0 }
    out[name] = { always: +share(() => true).toFixed(2), calm: +share(item => item.scrape.high < 0.01 && item.slip.high < 1.5).toFixed(2), sliding: +share(item => item.slip.mean > 4).toFixed(2), rubbing: +share(item => item.scrape.mean > 0.05).toFixed(2), dB: +loudness(tape.stems[name]).toFixed(1) }
  }
  return out
}
