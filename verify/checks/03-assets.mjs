// AC-0.17, the part a script can check. node 03-assets.mjs --clone=<dir> [--out=<dir>]   Light, no browser.
// The Reviewer owns this AC: origin, license, and assets made in src/ need a person to judge.
import fs from 'node:fs'
import path from 'node:path'
import { args, report } from './lib.mjs'

const options = args()
const result = report('03-assets', options)
const root = path.resolve(options.clone)
const rows = fs.readFileSync(path.join(root, 'docs/ASSETS.md'), 'utf8').split('\n')
  .filter(line => line.startsWith('|')).map(line => line.split('|').slice(1, -1).map(cell => cell.trim().replaceAll('`', ''))).slice(2)
const list = folder => fs.existsSync(path.join(root, folder))
  ? fs.readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true }).filter(entry => entry.isFile())
    .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/')) : []

for (const file of list('public')) {
  const row = rows.find(cells => cells[0].split(/[,;\s]+/).some(name => [file, file.replace(/^public\//, '')].includes(name.replace(/^\.?\//, ''))))
  result.check('AC-0.17', `${file} has a full row`, row?.length >= 6 && row.every(Boolean), row ? row.join(' | ') : 'no row')
}
const media = list('src').filter(file => /\.(png|jpe?g|webp|svg|ktx2|hdr|exr|glb|gltf|mp3|m4a|ogg|wav|woff2?|ttf)$/i.test(file))
for (const file of media) result.check('AC-0.17', `${file} has a row`, rows.some(cells => cells[0].includes(file)))
for (const cells of rows) result.info('AC-0.17', 'row', cells.join(' | '))
result.look('AC-0.17', 'assets made by code in src/ need a row too', 'Reviewer')
result.save()
