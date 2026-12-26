// Tests view3d.mjs on a made-up scene: a car leaning in a slide with turned and rolled wheels, seen by a camera I placed.
import assert from 'node:assert/strict'
import { HUBS, PIVOTS } from '../lib.mjs'
import { look, rolled } from '../view3d.mjs'

const mul = (a, b) => Array.from({ length: 16 }, (_, i) => { const c = i >> 2, r = i % 4; return a[r] * b[4 * c] + a[r + 4] * b[4 * c + 1] + a[r + 8] * b[4 * c + 2] + a[r + 12] * b[4 * c + 3] })
const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]
const about = { x: a => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1], y: a => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1], z: a => [Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }
const inverse = m => { const t = [0, 1, 2].map(i => -(m[4 * i] * m[12] + m[4 * i + 1] * m[13] + m[4 * i + 2] * m[14])); return [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, ...t, 1] }
const quat = m => { const w = Math.sqrt(1 + m[0] + m[5] + m[10]) / 2; return { w, x: (m[6] - m[9]) / 4 / w, y: (m[8] - m[2]) / 4 / w, z: (m[1] - m[4]) / 4 / w } }

function scene({ steer = -0.2, roll = [1, 2, 3, 4], travel = [0.02, -0.01, 0.03, 0], lean = 0, cam = [30, 2, 40] } = {}) {
  const turn = mul(about.y(1.2), mul(about.x(0.03), about.z(-0.05))), body = mul(move(33, 0.7, 36), turn)
  const camera = mul(move(...cam), mul(about.y(-2.4), about.x(-0.2))), V = inverse(camera)
  const drawn = mul(body, about.z(lean)), models = [V, ...Object.values(PIVOTS).map(pivot => mul(V, mul(drawn, move(...pivot))))]
  Object.values(HUBS).forEach((hub, i) => models.push(mul(V, mul(drawn, mul(move(hub[0], hub[1] + travel[i], hub[2]), mul(about.y(i < 2 ? steer : 0), about.x(roll[i])))))))
  return { view: { fov: 50, models }, race: { car: { position: { x: 33, y: 0.7, z: 36 }, rotation: quat(turn) } } }
}
const near = (a, b, size = 0.01) => Math.abs(a - b) < size
const seen = look(scene())
assert.ok(seen && seen.camera.every((value, i) => near(value, [30, 2, 40][i], 0.02)), JSON.stringify(seen?.camera))
assert.ok(near(seen.forward[1], Math.sin(-0.2), 0.01))
assert.ok(near(seen.wheels.fl.steer, -0.2) && near(seen.wheels.rl.steer, 0) && near(seen.wheels.fl.travel, 0.02) && near(seen.wheels.rl.travel, 0.03, 0.03))
for (const [i, corner] of ['fl', 'fr', 'rl', 'rr'].entries()) assert.ok(near(Math.cos(rolled(seen.wheels[corner]) - (i + 1)), 1, 0.002), `${corner} rolled ${rolled(seen.wheels[corner])}`)
assert.ok(seen.lean < 0.5, `lean ${seen.lean}`)
assert.ok(near(look(scene({ lean: 0.1 })).lean, 5.7, 0.5), 'a body drawn with the wrong lean is seen')
console.log('view self-test: all passed')
