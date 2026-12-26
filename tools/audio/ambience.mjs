// Makes the two track sounds from CC0 recordings: the crowd in the stands, and cars a long way off.
// node tools/audio/ambience.mjs <recordings dir> <out dir>. Needs ffmpeg on PATH. Get the recordings with sources.mjs.
// The game plays random slices of each, so neither file has to loop.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { sourcePath } from './sources.mjs'

const [from, to] = process.argv.slice(2)
if (!from || !to) throw new Error('node tools/audio/ambience.mjs <recordings dir> <out dir>')
mkdirSync(to, { recursive: true })

const SOUNDS = [
  {
    // About a thousand people talking. Night air takes the treble off, which also takes off a faint 5.3 kHz tone in the recording.
    name: 'crowd', source: 'crowd', start: 0.1, seconds: 57, channels: 2, opus: '56k', aac: '72k',
    filters: 'highpass=f=140,lowpass=f=1700,lowpass=f=2100,lowpass=f=2600,loudnorm=I=-23:TP=-3:LRA=5',
  },
  {
    // Real race cars passing, pushed far away: treble gone, and the loud passes brought down to the rest.
    name: 'far-cars', source: 'farCars', start: 26, seconds: 100, channels: 1, opus: '28k', aac: '40k',
    filters: 'highpass=f=70,lowpass=f=420,lowpass=f=520,lowpass=f=700,acompressor=threshold=-38dB:ratio=6:attack=300:release=1500:knee=6,loudnorm=I=-23:TP=-3:LRA=4',
  },
]

for (const { name, source, start, seconds, channels, opus, aac, filters } of SOUNDS) {
  const input = ['-y', '-loglevel', 'error', '-ss', String(start), '-t', String(seconds), '-i', sourcePath(from, source), '-map_metadata', '-1', '-af', filters, '-ac', String(channels), '-ar', '48000']
  for (const [file, codec] of [[`${name}.webm`, ['-c:a', 'libopus', '-b:a', opus]], [`${name}.m4a`, ['-c:a', 'aac', '-b:a', aac, '-fflags', '+bitexact']]]) {
    const run = spawnSync('ffmpeg', [...input, ...codec, join(resolve(to), file)])
    if (run.status !== 0) throw new Error(run.stderr.toString())
  }
}
