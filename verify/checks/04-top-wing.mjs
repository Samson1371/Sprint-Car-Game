// AC-0.25 (sizes and clearances). node 04-top-wing.mjs --clone=<dir> [--file=<glb>] [--out=<dir>]   Light, no browser.
// Height and angle are in 02-car-parts.mjs. The helmet view is checked in 10-views.mjs. The look is the Reviewer's.
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { args, report } from './lib.mjs'
import { box, crosses, cutAt, linesAt, measurePart, readModel, shells, span, touches } from './model.mjs'

const options = args()
if (!options.file) { // both models, High and Low, each with its own report
  const codes = ['car.glb', 'car-low.glb'].map(name => spawnSync(process.execPath,
    [import.meta.filename, ...process.argv.slice(2), `--file=${path.join(options.clone, 'public/models', name)}`], { stdio: 'inherit' }).status)
  process.exit(codes.some(Boolean) ? 1 : 0)
}
const TOUCH = 0.005 // metres; closer than this counts as joined
const AC = 'AC-0.25'
const result = report(`04-top-wing-${path.basename(options.file, '.glb')}`, options)
const document = await readModel(path.resolve(options.file))
const wing = measurePart(document, 'wing_top')
const pieces = shells(wing.faces)
const size = (piece, axis) => piece.box[axis][1] - piece.box[axis][0]
const at = piece => piece.box.map(([low, high]) => ((low + high) / 2).toFixed(2)).join(', ')

const foil = pieces.filter(piece => size(piece, 0) > 1.3 && size(piece, 2) > 1).sort((a, b) => b.faces.length - a.faces.length)[0]
const board = sign => pieces.filter(piece => size(piece, 0) < 0.05 && size(piece, 2) > 1.5 && Math.sign(piece.box[0][0] + piece.box[0][1]) === sign)
const boards = { left: board(1), right: board(-1) }
if (!result.check(AC, 'foil and both side boards found', Boolean(foil && boards.left.length && boards.right.length))) { result.save(); process.exit() }

// The wing's tilt comes from the side boards. The foil's top skin is curved, so it reads a few degrees steeper.
const tilt = box([...boards.left, ...boards.right].flatMap(piece => piece.faces.flat().map(point => [point[2], point[1]]))).degrees * Math.PI / 180
// Braces: everything above the top skin that is not a side board or a bill, cut every half centimetre from the middle out.
const level = ([z, y]) => [z * Math.cos(tilt) + y * Math.sin(tilt), y * Math.cos(tilt) - z * Math.sin(tilt)] // along the wing, up from it
/** Height of the top skin at this place along the wing, or null past its edges. */
const skinTop = (skin, along) => skin.reduce((top, [a, b]) => {
  if ((a[0] - along) * (b[0] - along) > 0 || a[0] === b[0]) return top
  return Math.max(top ?? -Infinity, a[1] + (along - a[0]) / (b[0] - a[0]) * (b[1] - a[1]))
}, null)
const known = new Set([foil, ...boards.left, ...boards.right, ...pieces.filter(piece => size(piece, 0) > 1.3)])
const rest = pieces.filter(piece => !known.has(piece)).flatMap(piece => piece.faces)
for (const [side, sign] of [['left', 1], ['right', -1]]) {
  const inner = Math.min(...boards[side].flatMap(piece => piece.box[0].map(Math.abs)))
  const edge = span(boards[side].flatMap(piece => piece.faces.flat().map(point => level([point[2], point[1]])[1])))[1]
  const cuts = []
  for (let x = inner - 0.008; x > 0.1; x -= 0.005) {
    const skin = linesAt(foil.faces, sign * x).map(line => line.map(level))
    const above = cutAt(rest, sign * x).map(level).filter(([along, up]) => {
      const under = skinTop(skin, along)
      return under !== null && up > under + 0.003
    }).sort((a, b) => a[0] - b[0])
    const groups = []
    for (const point of above) (groups.length && point[0] - groups.at(-1).at(-1)[0] < 0.04 ? groups.at(-1) : groups[groups.push([]) - 1]).push(point)
    cuts.push({ x, skin, groups: groups.map(group => ({ along: span(group.map(point => point[0])), up: span(group.map(point => point[1])) })) })
  }
  const four = cuts.filter(cut => cut.groups.length === 4)
  const counts = cuts.map(cut => cut.groups.length)
  const seen = cuts.filter(cut => cut.groups.length)
  if (!result.check(AC, `${side}: four braces above the wing`, four.length >= 16 && four.length >= seen.length * 0.8, `braces in each half-centimetre cut, side board to middle: ${counts.join('').replace(/(.)\1*/g, run => `${run[0]} in ${run.length}, `).slice(0, -2)}`)) continue
  const middle = range => (range[0] + range[1]) / 2
  for (let n = 0; n < 4; n++) {
    // Straightness is read off the ends, where tabs and the skin change the outline.
    const clear = four.filter(cut => cut.groups[n].up[0] > skinTop(cut.skin, middle(cut.groups[n].along)) + 0.006)
    const inside = clear.slice(Math.ceil(clear.length * 0.1), -Math.ceil(clear.length * 0.1)).map(cut => ({ x: cut.x, along: middle(cut.groups[n].along), up: middle(cut.groups[n].up) }))
    const [a, b] = [inside[0], inside.at(-1)]
    if (!result.check(AC, `${side} brace ${n + 1}: stands clear of the skin`, inside.length >= 3, `${inside.length} clear cuts`)) continue
    const bend = Math.max(...inside.map(p => { const t = (p.x - a.x) / (b.x - a.x); return Math.hypot(p.along - a.along - t * (b.along - a.along), p.up - a.up - t * (b.up - a.up)) }))
    const under = edge - four[0].groups[n].up[1]
    const foot = Math.min(...four.map(cut => cut.groups[n].up[0] - skinTop(cut.skin, middle(cut.groups[n].along))))
    result.check(AC, `${side} brace ${n + 1}: straight, from the top skin to just under the side board's top edge`,
      bend <= 0.01 && four[0].x >= inner - 0.02 && under >= -0.002 && under <= 0.1 && foot <= 0.015,
      `bend ${bend.toFixed(3)} m, reaches ${(inner - four[0].x).toFixed(3)} m from the board, ${under.toFixed(3)} m under its top edge, foot ${foot.toFixed(3)} m above the skin`)
  }
}

// Every piece of the wing is joined to the foil, directly or through other pieces.
const joined = new Set([foil]), queue = [foil]
while (queue.length) {
  const piece = queue.pop()
  for (const other of pieces) if (!joined.has(other) && touches(piece, other, TOUCH)) { joined.add(other); queue.push(other) }
}
const loose = pieces.filter(piece => !joined.has(piece))
result.check(AC, 'every rod, rail, brace and tab is joined to the wing', !loose.length, loose.length ? `loose at ${loose.map(at).join(' ; ')}` : `${pieces.length} pieces`)
const rods = pieces.filter(piece => !known.has(piece) && size(piece, 0) > 0.15 && piece.box[1][1] < foil.box[1][1])
result.info(AC, 'pieces that reach sideways', rods.map(at).join(' ; '))

// The slider belongs to the frame. It may touch the rails and bracket under the middle of the wing and nothing else.
const frame = shells(measurePart(document, 'frame').faces)
const mounts = pieces.filter(piece => !known.has(piece) && piece.box[0].every(x => Math.abs(x) < 0.4))
for (const [what, test] of [['left slider post', x => x > 0.05], ['right slider post', x => x < -0.05], ['slider cylinder', x => Math.abs(x) <= 0.05]]) {
  const own = mounts.filter(piece => test((piece.box[0][0] + piece.box[0][1]) / 2))
  const held = frame.filter(piece => own.some(mount => touches(piece, mount, TOUCH)))
  result.check(AC, `${what} meets the wing`, held.length > 0, held.map(at).join(' ; ') || `nothing within ${TOUCH} m`)
}
const solid = pieces.filter(piece => !mounts.includes(piece))
for (const [name, list] of [['frame', frame], ...['driver', 'steering_wheel', 'hood'].map(part => [part, shells(measurePart(document, part).faces)])]) {
  const bad = list.filter(piece => solid.some(other => crosses(piece, other)))
  result.check(AC, `the wing does not cut into the ${name === 'frame' ? 'cage or anything else on the frame' : name}`, !bad.length, bad.map(at).join(' ; ') || 'clear')
}
result.save()
