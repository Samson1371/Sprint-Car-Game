/**
 * Takes the ground heights out of the track model, so the car drives on the clay you see.
 * Run again whenever public/models/track.glb changes: npm run track-data
 */
import { writeFileSync } from 'node:fs'
import { readTrackHeights } from './readTrack.ts'

const MODEL = 'public/models/track.glb'
const TARGET = 'src/core/track/heights.json'

const { out, rows } = await readTrackHeights(MODEL)
writeFileSync(TARGET, `{\n"out": ${JSON.stringify(out)},\n"rows": [\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]\n}\n`)
console.log(`${TARGET}: ${rows.length} rows of ${out.length} heights`)
