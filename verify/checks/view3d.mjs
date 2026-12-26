// Where the camera, the car and its wheels really are in the world, worked out from what is sent to the graphics card and
// from the race state of the same moment. Plain functions, tested in selftest/pure-view.mjs.
import { HUBS, findCar } from './lib.mjs'
import { turned } from './drivers.mjs'

const sub = (a, b) => a.map((value, i) => value - b[i]), dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0)
const unit = a => { const long = Math.hypot(...a); return a.map(value => value / long) }
const axesOf = m => [0, 4, 8].map(start => unit(m.slice(start, start + 3)))
export const between = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(unit(a), unit(b))))) * 180 / Math.PI

/** One moment: { fov, models } as the probe reads it, and the race state. Null if the car is not drawn in parts. */
export function look({ view, race }) {
  const car = view && race && findCar(view.models)
  if (!car) return null
  const { position, rotation } = race.car, here = [position.x, position.y, position.z]
  const at = car.toLocal([0, 0, 0]), world = point => turned(rotation, point).map((value, i) => value + here[i])
  const forward = unit(sub(car.toLocal([0, 0, -1]), at)), wheels = {}
  // The world itself, drawn from its own origin, tells how the camera stands without help from the car.
  const still = view.models.find(m => { const axes = axesOf(m), from = sub(car.origin, m.slice(12, 15)); return Math.hypot(...axes.map((axis, i) => dot(from, axis) - here[i])) < 0.1 && Math.abs(Math.hypot(...m.slice(0, 3)) - 1) < 1e-3 })
  const drawn = still ? axesOf(still) : null
  /** A direction in car axes, as it is drawn in the world. */
  const asDrawn = way => { const tip = [0, 1, 2].map(k => sub(car.toLocal([0, 1, 2].map(i => i === k ? 1 : 0)), at)); const seen = tip.map(row => dot(row, way)); return drawn.map(axis => dot(axis, seen)) }
  for (const [corner, hub] of Object.entries(HUBS)) {
    const list = view.models.map(m => ({ m, spot: car.toLocal(m.slice(12, 15)) })).filter(({ spot }) => Math.abs(spot[0] - hub[0]) < 0.08 && Math.abs(spot[2] - hub[2]) < 0.08 && Math.abs(spot[1] - hub[1]) < 0.25)
    if (!list.length) continue
    const { m, spot } = list[0], [x, y] = axesOf(m).map(axis => sub(car.toLocal(axis), at))
    wheels[corner] = { travel: spot[1] - hub[1], steer: Math.atan2(-x[2], x[0]), top: y, axle: x }
  }
  return {
    at, camera: world(at), forward: turned(rotation, forward), fov: view.fov, wheels, parts: car.count,
    // How far the drawn body is turned from the race state's rotation, in degrees.
    lean: drawn ? Math.max(between(asDrawn([0, 1, 0]), turned(rotation, [0, 1, 0])), between(asDrawn([0, 0, 1]), turned(rotation, [0, 0, 1]))) : null,
  }
}
/** How far a wheel has rolled, from where its own top points, in radians: positive rolls forward. */
export const rolled = wheel => { const { top, axle } = wheel, up = [0, 1, 0], flat = unit(sub(up, axle.map(value => value * dot(up, axle)))), ahead = [axle[1] * flat[2] - axle[2] * flat[1], axle[2] * flat[0] - axle[0] * flat[2], axle[0] * flat[1] - axle[1] * flat[0]]; return Math.atan2(dot(top, ahead), dot(top, flat)) }
