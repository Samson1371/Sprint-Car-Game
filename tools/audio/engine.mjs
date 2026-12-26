// Makes the engine's loops from a CC0 recording of a supercharged V8 at a burnout contest.
// node tools/audio/engine.mjs <recordings dir> <out dir>. Needs ffmpeg on PATH. Get the recordings with sources.mjs.
//
// It finds every firing of the engine in the recording, then lays the same firings out closer together or further apart.
// That gives a steady loop at each engine speed without the chipmunk sound of simply playing it faster.
// Every loop starts at the same point of the engine's cycle, so the game can fade between two of them in step.
// Also writes where each loop sits in the file: src/view/audio/engineLoops.ts.
import { mkdirSync, writeFileSync } from 'node:fs'
import { RATE, Reel, closeLoop, decode, encode, level, peak } from './files.mjs'

const [from, to] = process.argv.slice(2)
if (!from || !to) throw new Error('node tools/audio/engine.mjs <recordings dir> <out dir>')
mkdirSync(to, { recursive: true })

const FIRINGS = 8
const LOOP_SECONDS = 4.5
/** How far the tone moves with engine speed: 0 stays put, 1 is the same as playing the recording faster. */
const TONE_FOLLOWS = 0.4

/** How far off its beat a firing may land. A real engine is never exact, and an exact one sounds like a buzzer. */
const LOOSE = 0.05

/** `cycles` is how many times a second the engine goes through all eight firings at the start of the part. */
const PARTS = {
  // Flat out, close by. Rumble and a little treble brought up, because the open air took them off.
  gas: { start: 35.2, seconds: 6.4, cycles: 53.8, filters: 'highpass=f=45,equalizer=f=150:t=q:w=0.8:g=3,equalizer=f=1800:t=q:w=0.6:g=9,highshelf=f=3500:g=10,lowpass=f=10000' },
  // The same engine with the gas eased off.
  lift: { start: 42.4, seconds: 2.7, cycles: 54.4, filters: 'highpass=f=45,equalizer=f=150:t=q:w=0.6:g=-3,equalizer=f=900:t=q:w=0.5:g=11,lowpass=f=5000' },
}
/** Engine speeds, each a whole number of samples to a cycle, so no loop ever drifts out of step with another. */
const SPEEDS = [3200, 4500, 6000, 7500, 9000]
const LOOPS = [
  ...SPEEDS.map((rpm) => ({ load: 'gas', rpm, drive: 2.6, treble: 9000, uneven: 0.25 })),
  // Closed throttle: softer, and every firing a different strength, some almost missing. That is the burble.
  ...SPEEDS.map((rpm) => ({ load: 'lift', rpm, drive: 2, treble: 4500, uneven: 0.7 })),
]
const IDLE = { start: 5.6, seconds: 3.6, fade: 0.7, rpm: 1400, filters: 'highpass=f=40,equalizer=f=900:t=q:w=0.6:g=6,lowpass=f=5000' }
/** Backfires, each cut from a different moment flat out: the hard front of a blast and a quick fall, slowed down for weight. */
const POP = { from: [0.31, 1.87, 3.42, 5.05], seconds: 0.2, slower: 0.62, attack: 0.0015, fall: 0.028, drive: 5 }

let seed = 410
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 2 ** 32
}

const at = (sound, place) => {
  const i = Math.floor(place), share = place - i
  return i < 0 || i + 1 >= sound.length ? 0 : sound[i] * (1 - share) + sound[i + 1] * share
}

/** How alike the two stretches of sound starting at `a` and `b` are, up to 1. */
function likeness(sound, a, b, length) {
  let ab = 0, aa = 0, bb = 0
  for (let i = 0; i < length; i += 4) {
    const x = at(sound, a + i), y = at(sound, b + i)
    ab += x * y; aa += x * x; bb += y * y
  }
  return ab / Math.sqrt(aa * bb + 1e-12)
}

/** Where each cycle of the engine starts, in samples. */
function findCycles(sound, cycles) {
  let period = RATE / cycles
  const starts = [0], scores = []
  while (starts.at(-1) + period * 3.2 < sound.length) {
    const last = starts.at(-1)
    let best = -1, bestStep = period
    for (let step = period * 0.975; step <= period * 1.025; step += 0.5) {
      const score = likeness(sound, last, last + step, period * 2)
      if (score > best) { best = score; bestStep = step }
    }
    scores.push(best)
    period += (bestStep - period) * 0.5
    starts.push(last + bestStep)
  }
  return { starts, score: scores.reduce((a, b) => a + b, 0) / scores.length }
}

/** Moves the marks so each firing's loudest moment sits in the middle of its piece. */
function centreFirings(sound, starts) {
  let best = 0, most = -1
  for (let shift = 0; shift < 1; shift += 0.05) {
    let sum = 0
    for (let c = 0; c + 1 < starts.length; c++) {
      const firing = (starts[c + 1] - starts[c]) / FIRINGS
      for (let f = 0; f < FIRINGS; f++) for (let i = -24; i <= 24; i += 4) sum += at(sound, starts[c] + (f + shift) * firing + i) ** 2
    }
    if (sum > most) { most = sum; best = shift }
  }
  return best
}

function buildLoop(sound, { starts, shift }, { rpm, drive, treble, uneven }) {
  const cycles = Math.round((LOOP_SECONDS * rpm) / 120), length = (cycles * 120 * RATE) / rpm
  const loop = new Float32Array(length)
  const spacing = length / cycles / FIRINGS
  // Short runs of real cycles in a shuffled order, so the loop holds no phrase to recognise.
  let from = 0, left = 0
  for (let c = 0; c < cycles; c++) {
    if (left-- <= 0) { from = Math.floor(random() * (starts.length - 9)); left = 2 + Math.floor(random() * 5) } else from++
    const firing = (starts[from + 1] - starts[from]) / FIRINGS
    const faster = (firing / spacing) ** TONE_FOLLOWS
    const half = Math.min(spacing, (firing * 1.35) / faster)
    for (let f = 0; f < FIRINGS; f++) {
      const strength = 1 - uneven * random() ** 2, middle = starts[from] + (f + shift) * firing, centre = (c * FIRINGS + f + (random() - 0.5) * LOOSE) * spacing
      for (let i = Math.ceil(centre - half); i <= centre + half; i++) {
        const window = Math.cos(((i - centre) / half) * (Math.PI / 2)) ** 2
        loop[(i + length) % length] += at(sound, middle + (i - centre) * faster) * window * strength
      }
    }
  }
  return finish(loop, drive, treble)
}

/** Overdrives it a little, rounds off the top, and brings every loop to the same level. */
function finish(loop, drive, treble) {
  const push = drive / (level(loop) * 3)
  const out = loop.map((v) => Math.tanh(v * push + 0.12) - Math.tanh(0.12))
  const share = 1 - Math.exp((-2 * Math.PI * treble) / RATE), steady = 1 - Math.exp((-2 * Math.PI * 30) / RATE)
  let a = 0, b = 0, low = 0
  // Twice round, so the filters arrive at the start in the state they had at the end.
  for (let turn = 0; turn < 2; turn++) {
    const input = out.slice()
    for (let i = 0; i < out.length; i++) {
      if (turn === 0) { a += (input[i] - a) * share; b += (a - b) * share; low += (b - low) * steady }
      else { a += (input[i] - a) * share; b += (a - b) * share; low += (b - low) * steady; out[i] = b - low }
    }
  }
  const gain = 0.16 / level(out)
  return out.map((v) => v * gain)
}

/** The idle lopes too much to take apart, so it plays as recorded, its end faded into its start. */
function buildIdle({ start, seconds, fade, filters }) {
  return finish(closeLoop(decode(from, 'engine', { start, seconds: seconds + fade, filters }), seconds, fade), 1.4, 5000)
}

function buildPop(sound, from) {
  const pop = Float32Array.from({ length: Math.round(POP.seconds * RATE) }, (_, i) => {
    const t = i / RATE
    return at(sound, (from + t * POP.slower) * RATE) * Math.min(1, t / POP.attack) * Math.exp(-t / POP.fall) * Math.min(1, (POP.seconds - t) / 0.03)
  })
  const push = POP.drive / peak(pop), out = pop.map((v) => Math.tanh(v * push)), loudest = peak(out)
  return out.map((v) => (v / loudest) * 0.9)
}

const marked = Object.fromEntries(Object.entries(PARTS).map(([load, part]) => {
  const sound = decode(from, 'engine', part), { starts, score } = findCycles(sound, part.cycles)
  console.log(`${load}: ${starts.length} cycles, each ${score.toFixed(2)} like the next, ${((RATE * 120 * (starts.length - 1)) / (starts.at(-1) - starts[0])).toFixed(0)} rpm`)
  return [load, { sound, marks: { starts, shift: centreFirings(sound, starts) } }]
}))

const reel = new Reel()
const place = (loop, { load, rpm }) => ({ load, rpm, start: reel.add(loop, true), seconds: loop.length / RATE })
const placed = [place(buildIdle(IDLE), { load: 'idle', rpm: IDLE.rpm })]
for (const loop of LOOPS) placed.push(place(buildLoop(marked[loop.load].sound, marked[loop.load].marks, loop), loop))
const popStarts = POP.from.map((moment) => reel.add(buildPop(marked.gas.sound, moment), false))
encode(to, 'engine', reel.join(), { opus: '80k', aac: '96k' })

const line = ({ load, rpm, start, seconds }) => `  { load: '${load}', rpm: ${rpm}, start: ${start.toFixed(9)}, seconds: ${seconds.toFixed(9)} },`
writeFileSync(new URL('../../src/view/audio/engineLoops.ts', import.meta.url), `// Written by tools/audio/engine.mjs. Don't edit by hand.

/** Where a loop sits in the engine sound file, in seconds, and the engine speed it was made at. */
export interface EngineLoop {
  load: 'idle' | 'gas' | 'lift'
  rpm: number
  start: number
  seconds: number
}

/** Slowest first within each load. */
export const engineLoops: readonly EngineLoop[] = [
${placed.map(line).join('\n')}
]

/** Bangs from the exhaust. */
export const enginePops = { starts: [${popStarts.map((start) => start.toFixed(5)).join(', ')}], seconds: ${POP.seconds} } as const
`)
