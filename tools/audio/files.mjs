// Reading recordings, and packing finished sounds into the two kinds of file the game ships.
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { sourcePath } from './sources.mjs'

export const RATE = 48000

function ffmpeg(args, input) {
  const run = spawnSync('ffmpeg', ['-y', '-v', 'error', ...args], { input, maxBuffer: 2 ** 28 })
  if (run.status !== 0) throw new Error(run.stderr.toString())
  return run.stdout
}

/** Part of a recording as one channel of numbers from -1 to 1. */
export function decode(dir, source, { start, seconds, filters }) {
  const out = ffmpeg(['-ss', String(start), '-t', String(seconds), '-i', sourcePath(dir, source), '-af', filters, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'])
  return new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + out.length))
}

/** Writes name.webm and name.m4a. */
export function encode(dir, name, sound, { opus, aac }) {
  const input = Buffer.from(sound.buffer, sound.byteOffset, sound.byteLength)
  for (const [kind, codec] of [['webm', ['-c:a', 'libopus', '-b:a', opus]], ['m4a', ['-c:a', 'aac', '-b:a', aac, '-fflags', '+bitexact']]]) {
    ffmpeg(['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', ...codec, join(resolve(dir), `${name}.${kind}`)], input)
  }
}

export const level = (sound) => Math.sqrt(sound.reduce((sum, v) => sum + v * v, 0) / sound.length)
export const peak = (sound) => sound.reduce((most, v) => Math.max(most, Math.abs(v)), 0)

/** The first `seconds` of a sound, its start faded in from what comes after them, so it can go round. */
export function closeLoop(sound, seconds, fade) {
  const length = Math.round(seconds * RATE), blend = Math.round(fade * RATE), loop = sound.slice(0, length)
  for (let i = 0; i < blend; i++) {
    const turn = (i / blend) * (Math.PI / 2)
    loop[i] = sound[i] * Math.sin(turn) + (sound[length + i] ?? 0) * Math.cos(turn)
  }
  return loop
}

/**
 * Lines sounds up in one file with quiet between them. A loop gets a little of itself on both sides instead,
 * so packing the file can't leave a click where it wraps. add() returns where the sound starts, in seconds.
 */
export class Reel {
  static PAD = 0.15
  pieces = []
  length = 0

  add(sound, loops) {
    const pad = Math.round(Reel.PAD * RATE), piece = new Float32Array(sound.length + pad * 2)
    if (loops) for (let i = 0; i < piece.length; i++) piece[i] = sound[(i - pad + sound.length) % sound.length]
    else piece.set(sound, pad)
    const start = (this.length + pad) / RATE
    this.pieces.push(piece)
    this.length += piece.length
    return start
  }

  join() {
    const whole = new Float32Array(this.length)
    let at = 0
    for (const piece of this.pieces) { whole.set(piece, at); at += piece.length }
    return whole
  }
}
