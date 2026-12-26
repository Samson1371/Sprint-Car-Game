// AC-1.30, and what can be said of AC-1.36 and 1.37 from the files alone. About 15 s, no browser.
// node 33-sound-files.mjs --clone=<dir> [--files=<public/audio folder>] [--track=crowd,far-cars]
// The stage 0 loop must fail here: node 33-sound-files.mjs --files=<folder with ambience.webm> --track=ambience
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { args, report } from './lib.mjs'
import { judgeBackground } from './background.mjs'
import { RATE, decode, events, highTones, loudness } from './sound.mjs'

const options = args()
const folder = path.resolve(options.files ?? path.join(options.clone, 'public/audio'))
const track = (options.track ?? 'crowd,far-cars').split(',')

if (options.one) { // one file, in a process of its own
  const samples = decode(path.join(folder, options.one)), seconds = samples.length / RATE, own = track.includes(path.parse(options.one).name)
  // Each track recording is judged as something that comes round again as soon as it is over.
  const judged = own ? judgeBackground(samples, { loop: seconds }) : null
  let top = 0
  for (const value of samples) top = Math.max(top, Math.abs(value))
  console.log(JSON.stringify({ seconds, loudness: loudness(samples), top, judged, tones: judged ? null : highTones(samples).steady.slice(0, 4), moments: own ? events(samples, 4) : [] }))
} else {
  const result = report('33-sound-files', options)
  const names = fs.readdirSync(folder).filter(name => /\.(webm|m4a|mp3|ogg|wav|opus|flac)$/i.test(name))
  const read = Object.fromEntries(await Promise.all(names.map(async name => {
    const { stdout } = await promisify(execFile)(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), `--one=${name}`], { maxBuffer: 1 << 26 })
    return [name, JSON.parse(stdout)]
  })))
  result.check('AC-1.30', 'the stage 0 loop is gone', options.files ? true : !names.some(name => /^ambience\./.test(name)), names)
  for (const base of track) {
    const files = names.filter(name => path.parse(name).name === base)
    result.check('AC-1.30', `${base} is there`, files.length > 0, files)
    for (const name of files) {
      const { judged, moments, seconds } = read[name]
      // Loud moments in a file only matter if they are heard over the rest: 34-running-mix.mjs decides that.
      for (const row of judged.rows.slice(0, options.files ? 4 : 3)) {
        if (/comes and goes/.test(row.what) && !row.ok && !options.files) result.info('AC-1.30', `${name}: tones that come and go in the file; 34 decides if they are heard in the mix`, row.got)
        else result.check('AC-1.30', `${name}: ${row.what}`, row.ok, row.got)
      }
      const list = Object.values(Object.groupBy(moments, item => Math.round(item.at))).map(group => group.sort((a, b) => b.over - a.over)[0]).sort((a, b) => b.over - a.over)
      result.info('AC-1.30', `${name}: ${seconds.toFixed(0)} s, moments over its usual level, loudest first`, list.slice(0, 8).map(item => `${item.at} s +${item.over} dB`).join(', ') || 'none over 4 dB')
      result.info('AC-1.30', `${name}: low steady lines, next to its own loudness`, judged.hum.lines.length ? `${(judged.hum.dB - judged.loudness).toFixed(1)} dB at ${judged.hum.lines.join(', ')} Hz` : 'none')
    }
  }
  for (const [name, item] of Object.entries(read)) {
    const twin = Object.keys(read).find(other => other !== name && path.parse(other).name === path.parse(name).name)
    if (twin && name < twin) result.check('AC-1.42', `${path.parse(name).name}: every browser gets the same sound`, Math.abs(item.seconds - read[twin].seconds) < 0.15 && Math.abs(item.loudness - read[twin].loudness) < 1, `${item.seconds.toFixed(2)} and ${read[twin].seconds.toFixed(2)} s, ${item.loudness} and ${read[twin].loudness} dB`)
    if (!track.includes(path.parse(name).name)) result.info('AC-1.36', `${name}: ${item.seconds.toFixed(1)} s, ${item.loudness} dB, peak ${item.top.toFixed(2)}, narrow tones above 1 kHz`, item.tones.map(tone => `${tone.hz} Hz +${tone.over} dB`).join(', ') || 'none')
  }
  result.save()
}
