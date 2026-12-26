// A small stand-in car with the same way in as src/core, to prove the checks pass and fail when they should. It is not
// the game's physics and nothing here goes into it. Faults to show on purpose: BREAK=<name>,<name>.
import path from 'node:path'
import { LAP, SOLIDS, ahead, locate, place, readTrack } from '../../track.mjs'
import { slider } from '../../drivers.mjs'

const broken = new Set((process.env.BREAK ?? '').split(','))
const track = await readTrack(path.join(import.meta.dirname, '../../../../public/models/track.glb'))
export const STEP = 1 / 120
const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
const MASS = broken.has('mass') ? 750 : 646, POWER = broken.has('power') ? 900e3 : 670e3, YAW = 620, LOCK = 0.45, YAW_DRAG = 0.5, G = 9.81
const WHEELS = [[0.66, 1.1, 0.344], [-0.66, 1.1, 0.344], [0.73, -1.1, 0.38], [-0.855, -1.1, 0.4245]]
const surfaceAt = t => t < -1.6 ? 'infield' : t < 5.5 ? 'tacky' : t < 13 ? 'slick' : 'loose'
const GRIP = broken.has('onegrip') ? { tacky: 1.2, slick: 1.2, loose: 1.2, infield: 1.2 } : { tacky: 1.45, slick: 1.2, loose: 1.05, infield: 0.85 }

export const createDriverInput = () => ({ steer: 0, gas: 0, brake: 0, keys: { left: false, right: false, gas: false, brake: false } })
const wheel = () => ({ angle: 0, spinSpeed: 0, travel: 0, slip: 0, load: MASS * G / 4, surface: 'slick', onGround: true })

export class Simulation {
  constructor({ steeringHelp = 0.5 } = {}) {
    this.steeringHelp = steeringHelp
    this.frame = { car: { position: {}, rotation: {}, velocity: {}, speed: 0, slideAngle: 0, steer: 0, throttle: 0, brake: 0, engineRpm: 1500, scrape: 0, wheels: [wheel(), wheel(), wheel(), wheel()] }, lap: { current: null, last: null, best: null }, events: [] }
    this.put(broken.has('pastline') ? 6 : -8, 8.5)
  }
  put(s, t) {
    const spot = place(s, t)
    Object.assign(this, { x: spot.x, z: spot.z, yaw: spot.heading, vx: 0, vz: 0, spin: 0, axle: 0, pull: 0, steer: 0, gas: 0, brake: 0, side: 0, scrape: 0, gone: this.gone ?? 0, sank: 0 })
    this.s = locate(this.x, this.z).s
    this.show()
  }
  reset() {
    if (broken.has('noreset')) return
    const { s, t } = locate(this.x, this.z)
    this.put(s, clamp(t, 3, 12))
    if (broken.has('resetback')) this.yaw += Math.PI
    this.frame.events.push({ type: 'reset' })
  }
  step(input) {
    this.frame.events.length = 0
    const { keys } = input
    this.onKeys = keys.left || keys.right || keys.gas
    const ramp = (now, want, up, down) => now + clamp(want - now, -down * STEP, up * STEP)
    this.side = ramp(this.side, (keys.left ? 1 : 0) - (keys.right ? 1 : 0), 4, 4)
    this.gas = clamp(ramp(this.gas, keys.gas ? 1 : 0, 4, 9), 0, 1)
    this.brake = clamp(ramp(this.brake, keys.brake ? 1 : 0, 5, 9), 0, 1)
    const gas = clamp(this.gas + input.gas, 0, 1), brake = clamp(this.brake + input.brake, 0, 1)
    const h = STEP / 4
    for (let part = 0; part < 4; part++) this.move(clamp(this.side + input.steer, -1, 1), gas, brake, h)
    this.frame.car.throttle = gas
    this.frame.car.brake = brake
    this.bump()
    this.lap()
    this.show()
  }
  move(want, gas, brake, h) {
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), vf = this.vx * sin + this.vz * cos, vl = this.vx * cos - this.vz * sin, speed = Math.hypot(vf, vl)
    const slide = speed > 2 ? Math.atan2(-vl, vf) : 0
    // Help: turns the front wheels into the slide, and holds some gas back when the back is well out.
    const help = broken.has('nohelp') ? 0.5 : this.onKeys ? Math.min(1, this.steeringHelp * 1.7) : this.steeringHelp
    const target = clamp(want * LOCK / (1 + speed * 0.012) - help * 0.75 * clamp(slide, -0.6, 0.6), -LOCK, LOCK)
    this.steer += clamp(target - this.steer, -4 * h, 4 * h)
    const down = broken.has('nowing') ? 0 : 3.1 * vf * vf
    const weight = MASS * G + down, shift = clamp(this.pull / G, -0.5, 1) * 0.08
    let fx = 0, fz = 0, torque = 0, drag = 0
    // Help also holds back wheelspin, but not when the driver asks for full steering at a crawl.
    const spinning = clamp((this.axle * 0.4 - Math.max(vf, 2)) / Math.max(vf, 4) / 0.35 - (vf < 14 ? 0.5 : 1.4), 0, 1)
    gas *= 1 - spinning * clamp(help * 2, 0, 1) * (Math.abs(want) > 0.98 && vf < 8.5 ? 0 : 0.95)
    const push = Math.min(3400 * 2.2, POWER / Math.max(this.axle, 20)) * gas - 850 * Math.sign(this.axle) * (1 - gas) - 2500 * brake * Math.sign(this.axle)
    this.loads = []
    for (const [i, [px, pz, radius]] of WHEELS.entries()) {
      const front = i < 2, load = weight * (front ? 0.44 - shift : 0.56 + shift) / 2
      const angle = this.yaw + (front ? this.steer : 0), s = Math.sin(angle), c = Math.cos(angle)
      const wx = this.vx + this.spin * (pz * cos - px * sin), wz = this.vz - this.spin * (pz * sin + px * cos)
      const long = wx * s + wz * c, lat = wx * c - wz * s, surface = surfaceAt(locate(this.x + px * cos + pz * sin, this.z - px * sin + pz * cos).t)
      const rolling = front ? long * (1 - 0.35 * brake) : this.axle * radius
      const dx = rolling - long, slip = Math.hypot(dx, lat), ratio = slip / Math.max(3, Math.abs(long))
      const force = load * GRIP[surface] * (front ? 1 : 0.9) * Math.sin(1.45 * Math.atan(5.5 * ratio))
      const along = slip > 1e-6 ? force * dx / slip : 0, across = slip > 1e-6 ? -force * lat / slip : 0
      if (!front) drag += along * radius
      const ax = along * s + across * c, az = along * c - across * s
      fx += ax; fz += az
      torque += (pz * cos - px * sin) * ax - (pz * sin + px * cos) * az
      this.loads[i] = load
      Object.assign(this.frame.car.wheels[i], { slip, load, surface: broken.has('surface') ? 'slick' : surface, spinSpeed: front ? long / radius : this.axle + (broken.has('openaxle') && i === 3 ? this.spin * 2 : 0) })
      this.frame.car.wheels[i].angle += this.frame.car.wheels[i].spinSpeed * h
    }
    this.axle += (push - drag) / 9 * h
    if (brake > 0.1 && Math.abs(this.axle) < 1) this.axle = 0
    const n = track.normal(this.x, this.z), air = 0.9 * speed
    fx += n[0] * MASS * G - air * this.vx; fz += n[2] * MASS * G - air * this.vz
    if (speed < 0.4 && gas < 0.05) { fx = -this.vx * MASS * 20; fz = -this.vz * MASS * 20; torque = 0; this.spin *= 0.9 }
    this.pull += ((fx * sin + fz * cos) / MASS - this.pull) * 8 * h
    this.vx += fx / MASS * h; this.vz += fz / MASS * h
    this.spin += (torque / YAW - YAW_DRAG * this.spin) * h
    this.x += this.vx * h; this.z += this.vz * h; this.yaw += this.spin * h
    if (broken.has('nan') && speed > 25) this.vx = NaN
  }
  /** Wall and solid things: push the car's box out and take away the speed into them. */
  bump() {
    this.scrape *= 0.9
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw)
    const hit = (nx, nz, deep, grab) => {
      this.x += nx * deep; this.z += nz * deep
      const into = this.vx * nx + this.vz * nz
      if (broken.has('seam') && Math.floor(this.s / 15) !== this.seam) { this.seam = Math.floor(this.s / 15); if (this.seam % 4 === 0) { this.vx *= 0.55; this.vz *= 0.55 } }
      if (into > 0) return
      const silent = broken.has('silent') && this.x > 40
      if (into < -1 && !silent) this.frame.events.push({ type: 'hit', speed: -into, at: { x: this.x, y: 0, z: this.z } })
      this.vx -= 1.2 * into * nx; this.vz -= 1.2 * into * nz
      this.vx *= grab; this.vz *= grab
      if (!silent) this.scrape = Math.min(1, Math.hypot(this.vx, this.vz) / 10)
    }
    const wall = 17.3 + (broken.has('wall') ? 0.3 : 0) - (broken.has('wallpart') && this.x > 60 ? 0.4 : 0)
    let worst = null
    for (const [cx, cz] of [[-1.06, -1.4], [-1.06, -0.7], [-0.76, 1.3], [0.92, -1.4], [0.76, 1.3], [0.4, 1.6], [-0.4, 1.6]]) {
      const x = this.x + cx * cos + cz * sin, z = this.z - cx * sin + cz * cos, spot = locate(x, z)
      if (spot.t > wall && (!worst || spot.t > worst.t)) worst = { t: spot.t, heading: spot.heading, cz, turn: Math.sign(cz) }
    }
    if (worst && !broken.has('nowall')) {
      hit(Math.sin(worst.heading + Math.PI / 2), Math.cos(worst.heading + Math.PI / 2), worst.t - wall, broken.has('sticky') ? 0 : 0.995)
      const off = Math.atan2(Math.sin(this.yaw - worst.heading), Math.cos(this.yaw - worst.heading))
      if (Math.abs(off) < 1.25) this.spin += (0 - off) * 0.8 * clamp(Math.hypot(this.vx, this.vz) / 3, 0.1, 1) + 0.02
      if (broken.has('sticky')) this.stuck = true
      if (broken.has('fly')) this.lift = 3
    }
    if (this.stuck) { this.vx = this.vz = 0 }
    if (!broken.has('ghosts')) for (const item of SOLIDS) {
      // The car is three round posts in a row, 0.8 m each way, and the thing a box. An off-center push also turns the car.
      const s = Math.sin(item.heading), c = Math.cos(item.heading)
      for (const cz of [0.95, 0, -0.95]) {
        const dx = this.x + cz * sin - item.x, dz = this.z + cz * cos - item.z, across = dx * c - dz * s, along = dx * s + dz * c
        const a = across - clamp(across, -item.half[0], item.half[0]), b = along - clamp(along, -item.half[1], item.half[1]), far = Math.hypot(a, b)
        if (far >= 0.8 || far < 1e-6) continue
        const nx = (a * c + b * s) / far, nz = (b * c - a * s) / far
        hit(nx, nz, 0.8 - far, 0.98)
        this.spin += 0.1 * cz * (cos * nx - sin * nz)
      }
    }
    if (broken.has('sink')) this.sank += this.scrape > 0.3 ? 0.01 : 0
  }
  lap() {
    const { lap } = this.frame, { s, t } = locate(this.x, this.z), move = ahead(this.s, s)
    this.gone += move
    if (t < -4) this.cut = true
    const crossed = move > 0 && this.s > LAP / 2 && s < LAP / 2 && this.z > 0
    if (lap.current !== null) lap.current += STEP
    if (crossed) {
      const whole = lap.current !== null && this.gone > LAP - 30 && !this.cut
      if (whole || (broken.has('laps') && lap.current !== null)) { lap.last = lap.current; lap.best = lap.best === null ? lap.last : Math.min(lap.best, lap.last) }
      lap.current = 0; this.gone = 0; this.cut = false
    }
    this.s = s
  }
  show() {
    const { car } = this.frame, high = broken.has('ground') ? 0.06 : 0
    // Lies the car on the ground under its four wheels, as a stiff car would.
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), under = WHEELS.map(([px, pz]) => track.height(this.x + px * cos + pz * sin, this.z - px * sin + pz * cos) ?? 0)
    const pitch = -Math.atan(((under[0] + under[1]) - (under[2] + under[3])) / 2 / 2.2), roll = Math.atan(((under[0] - under[1]) / 1.32 + (under[2] - under[3]) / 1.585) / 2)
    const [cy, sy, cp, sp, cr, sr] = [Math.cos(this.yaw / 2), Math.sin(this.yaw / 2), Math.cos(pitch / 2), Math.sin(pitch / 2), Math.cos(roll / 2), Math.sin(roll / 2)]
    Object.assign(car.rotation, { w: cy * cp * cr + sy * sp * sr, x: cy * sp * cr + sy * cp * sr, y: sy * cp * cr - cy * sp * sr, z: cy * cp * sr - sy * sp * cr })
    // Pivot heights along the car's own axes: the middle of the ground plane under it.
    const middle = (under[0] + under[1] + under[2] + under[3]) / 4 + (this.x === undefined ? 0 : 0) - 0.03125 * Math.tan(roll) * -1
    Object.assign(car.position, { x: this.x, y: middle + high - this.sank + (this.lift ?? 0), z: this.z })
    for (const [i, [px, pz]] of WHEELS.entries()) car.wheels[i].travel = (under[i] - (middle + px * Math.tan(roll) - pz * Math.tan(pitch))) * Math.cos(roll)
    const n = track.normal(this.x, this.z), vy = -(n[0] * this.vx + n[2] * this.vz) / n[1]
    Object.assign(car.velocity, { x: this.vx, y: vy, z: this.vz })
    car.speed = Math.hypot(this.vx, this.vz, vy)
    car.slideAngle = car.speed > 1 ? Math.atan2(Math.sin(this.yaw - Math.atan2(this.vx, this.vz)), Math.cos(this.yaw - Math.atan2(this.vx, this.vz))) : 0
    car.steer = broken.has('steersign') ? -this.steer : this.steer
    car.engineRpm = Math.max(1500, this.axle * 60 / (2 * Math.PI) * 6)
    car.scrape = this.scrape
  }
}
/** Stand-in for the F8 driver. */
export function createTestDriver() {
  const hold = slider({ lock: LOCK, t: 7.5, angle: 0.508, corner: 19.5, straight: 22.3, hold: 2.5, calm: 0.165 })
  return { drive(frame, input) { return Object.assign(input, hold(frame)) } }
}
