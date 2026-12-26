// AC-0.25 (sizes and clearances). node 04-top-wing.mjs --clone=<dir> [--file=<glb>] [--out=<dir>]   Light, no browser.
// Height and angle are in 02-car-parts.mjs. The helmet view is checked in 10-views.mjs. The look is the Reviewer's.
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { args, report } from './lib.mjs'
import { box, crosses, linesAt, measurePart, readModel, rod, shells, span, toTriangle, touches } from './model.mjs'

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
const level = ([z, y]) => [z * Math.cos(tilt) + y * Math.sin(tilt), y * Math.cos(tilt) - z * Math.sin(tilt)] // along the wing, up from it
/** Height of the top skin at this place along the wing, or null past its edges. */
const skinTop = (skin, along) => skin.reduce((top, [a, b]) => {
  if ((a[0] - along) * (b[0] - along) > 0 || a[0] === b[0]) return top
  return Math.max(top ?? -Infinity, a[1] + (along - a[0]) / (b[0] - a[0]) * (b[1] - a[1]))
}, null)
const known = new Set([foil, ...boards.left, ...boards.right, ...pieces.filter(piece => size(piece, 0) > 1.3)])

// Braces, judged by their two ends (Lead's ruling on task #11): the end braces lean out past the foil's edges, so there is
// no skin under their whole length. A long piece whose board end is the higher one is a brace; the rods below run downhill.
const small = pieces.filter(piece => !known.has(piece) && [0, 1, 2].every(axis => size(piece, axis) < 0.1))
const near = (points, faces) => Math.min(...points.map(point => Math.min(...faces.map(face => toTriangle(point, face)))))
/** The end lies on these faces, or on a tab or bolt that does. */
const meets = (points, faces) => near(points, faces) <= TOUCH || small.some(tab => near(points, tab.faces) <= TOUCH && touches(tab, { faces, box: [0, 1, 2].map(axis => span(faces.flat().map(point => point[axis]))) }, TOUCH))
for (const [side, sign] of [['left', 1], ['right', -1]]) {
  const boardFaces = boards[side].flatMap(piece => piece.faces)
  const spots = boardFaces.flat().map(point => level([point[2], point[1]]))
  const edge = span(spots.map(spot => spot[1]))[1], [rear, nose] = span(spots.map(spot => spot[0]))
  const braces = pieces.filter(piece => !known.has(piece) && piece.box[0].every(x => x * sign > 0) && size(piece, 0) > 0.1).map(piece => {
    const { ends, ...shape } = rod(piece)
    const [foot, head] = ends.sort((a, b) => Math.abs(a.middle[0]) - Math.abs(b.middle[0])).map(end => ({ ...end, spot: level([end.middle[2], end.middle[1]]), up: span(end.points.map(point => level([point[2], point[1]])[1])) }))
    return { ...shape, foot, head }
  }).filter(brace => brace.head.spot[1] > brace.foot.spot[1]).sort((a, b) => b.head.spot[0] - a.head.spot[0])
  result.check(AC, `${side}: exactly four braces above the wing`, braces.length === 4, `${braces.length}, board ends at ${braces.map(brace => `${(100 * (nose - brace.head.spot[0]) / (nose - rear)).toFixed(0)}%`).join(', ')} of the board from its front`)
  for (const [n, { foot, head, bend, thick, length }] of braces.entries()) {
    const name = `${side} brace ${n + 1}, front to back`
    const skin = skinTop(linesAt(foil.faces, foot.middle[0]).map(line => line.map(level)), foot.spot[0])
    const gap = skin === null ? null : foot.up[0] - skin
    const through = gap !== null && gap <= 0 && foot.up[1] >= skin // part of the end above the skin, part below: it is in the skin
    result.check(AC, `${name}: lower end meets the wing's top skin`, gap !== null && gap >= -0.03 && gap <= 0.015 && (through || meets(foot.points, foil.faces)),
      gap === null ? 'no skin under its lower end' : `${gap.toFixed(3)} m above the skin, nearest point ${near(foot.points, foil.faces).toFixed(3)} m away`)
    const under = edge - head.up[1]
    result.check(AC, `${name}: upper end meets the side board, 0.10 m or less below its top edge`, under >= -0.002 && under <= 0.1 && meets(head.points, boardFaces),
      `${under.toFixed(3)} m below the edge, nearest point ${near(head.points, boardFaces).toFixed(3)} m away`)
    result.check(AC, `${name}: one straight tube`, bend <= 0.01 && thick <= 0.05, `${length.toFixed(3)} m long, ${thick.toFixed(3)} m thick, bend ${Math.max(0, bend).toFixed(3)} m`)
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
