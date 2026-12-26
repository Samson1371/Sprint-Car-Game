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
