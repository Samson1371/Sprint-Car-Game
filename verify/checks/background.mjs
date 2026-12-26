// The rules for the track sound, AC-1.30. Limits are mine, set so that the stage 0 loop fails on each fault the owner named
// and a plain crowd murmur passes. See selftest/sound.mjs.
import { beats, events, highTones, hum, loudness, returns } from './sound.mjs'

export const LIMITS = { beat: 0.25, event: 4, humDrop: 6 }
const tones = list => list.slice(0, 6).map(item => `${item.hz} Hz +${item.over} dB${item.seconds ? ` in ${item.seconds} s` : ''}`).join(', ') || 'none'

/** One row per rule: { what, ok, got }. `loop` is how often the sound comes round, in seconds; null for a long recording of the mix. */
export function judgeBackground(samples, { loop = null } = {}) {
  const { steady, passing } = highTones(samples)
  const beat = beats(samples).sort((a, b) => b.regular - a.regular)
  const rows = [
    { what: 'no steady tone above 1 kHz', ok: steady.length === 0, got: tones(steady) },
    { what: 'no beep or whistle above 1 kHz that comes and goes', ok: passing.length === 0, got: tones(passing) },
    { what: 'nothing chirps or beats at a regular pace', ok: beat[0].regular < LIMITS.beat, got: beat.slice(0, 3).map(item => `${item.band} Hz ${item.regular} every ${item.every} s`).join(', ') },
  ]
  if (loop) {
    const found = events(samples, LIMITS.event)
    rows.push({ what: 'nothing stands out and comes round again within a minute', ok: found.length === 0 || loop >= 60, got: `loop ${loop.toFixed(1)} s; ${found.map(item => `${item.at} s ${item.band} Hz +${item.over} dB`).join(', ') || 'nothing stands out'}` })
  } else {
    const found = returns(samples, { over: LIMITS.event })
    rows.push({ what: 'nothing stands out and comes round again within a minute', ok: found.length === 0, got: found.slice(0, 4).map(item => `${item.first} s again at ${item.again} s, ${item.band} Hz +${item.over} dB`).join(', ') || 'none' })
  }
  return { rows, hum: hum(samples), loudness: loudness(samples) }
}

/** One recording once through, with the others going round under it, each at its level in the running game. */
export function mixed(sources, levels, name) {
  const mix = new Float32Array(sources[name].length)
  for (const [other, data] of Object.entries(sources)) {
    const gain = 10 ** ((levels[other] - loudness(data)) / 20)
    for (let i = 0; i < mix.length; i++) mix[i] += gain * data[i % data.length]
  }
  return mix
}
/** Moments in the track recordings that still stand out once everything plays together at its measured level. */
export function standsOut(sources, levels, over = LIMITS.event) {
  return Object.keys(sources).flatMap(name => {
    const mix = mixed(sources, levels, name)
    const own = new Set(events(sources[name], over).map(item => Math.round(item.at))), near = at => [at - 1, at, at + 1].some(second => own.has(second))
    const loudest = new Map()
    for (const item of events(mix, over)) { const at = Math.round(item.at); if (near(at) && !(loudest.get(at)?.over > item.over)) loudest.set(at, item) }
    return [...loudest.values()].map(({ at, over: by }) => ({ name, at, over: by }))
  })
}
/** How soon a moment in a recording is heard again, from the list of pieces the game lined up. */
export function soonAgain(starts, { name, at }) {
  const times = starts.filter(item => item.name === name && at > item.offset + 0.5 && at < item.offset + item.length - 0.5).map(item => item.at + (at - item.offset) / item.rate).sort((a, b) => a - b)
  const gaps = times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b)
  return { played: times.length, shortest: gaps[0] ?? null, usual: gaps[gaps.length >> 1] ?? null }
}
