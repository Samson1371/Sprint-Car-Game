import type { CarFrame, HeatFrame, LapFrame, PitFrame, Quat, RaceEvent, Vec3, WheelFrame, WreckFrame } from '../shared/race'
import { mix } from './math'

type Writable<T> = { -readonly [K in keyof T]: T[K] }

/** The simulation's own copy of a RaceFrame, which it writes into every step. */
export interface MutableRaceFrame {
  car: Writable<CarFrame>
  lap: LapFrame
  pit: PitFrame
  wreck: WreckFrame
  heat?: HeatFrame
  events: RaceEvent[]
}

function createWheel(): WheelFrame {
  return { angle: 0, spinSpeed: 0, travel: 0, slip: 0, load: 0, surface: 'slick', onGround: true }
}

export function createRaceFrame(): MutableRaceFrame {
  return {
    car: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      velocity: { x: 0, y: 0, z: 0 },
      speed: 0,
      slideAngle: 0,
      steer: 0,
      throttle: 0,
      brake: 0,
      engineRpm: 0,
      scrape: 0,
      wheels: [createWheel(), createWheel(), createWheel(), createWheel()],
    },
    lap: { current: null, last: null, best: null },
    pit: {
      phase: 'racing',
      engineLit: true,
      atTrailer: false,
      pushRig: { visible: false, state: 'parked', position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0, beacon: false },
    },
    wreck: {
      kind: 'none',
      stage: 'none',
      tow: false,
      crumple: 0,
      truck: { visible: false, state: 'parked', position: { x: 0, y: 0, z: 0 }, heading: 0, speed: 0, beacon: false },
    },
    events: [],
  }
}

function mixVec(from: Readonly<Vec3>, to: Readonly<Vec3>, share: number, out: Vec3): void {
  out.x = mix(from.x, to.x, share)
  out.y = mix(from.y, to.y, share)
  out.z = mix(from.z, to.z, share)
}

function mixAngle(from: number, to: number, share: number): number {
  const diff = to - from - 2 * Math.PI * Math.round((to - from) / (2 * Math.PI))
  return from + diff * share
}

function mixQuat(from: Readonly<Quat>, to: Readonly<Quat>, share: number, out: Quat): void {
  // A rotation and its negative are the same pose. Blending the near pair avoids spinning the long way around.
  const sign = from.x * to.x + from.y * to.y + from.z * to.z + from.w * to.w < 0 ? -1 : 1
  out.x = mix(from.x * sign, to.x, share)
  out.y = mix(from.y * sign, to.y, share)
  out.z = mix(from.z * sign, to.z, share)
  out.w = mix(from.w * sign, to.w, share)
  const length = Math.hypot(out.x, out.y, out.z, out.w)
  out.x /= length
  out.y /= length
  out.z /= length
  out.w /= length
}

function createHeat({ bots }: HeatFrame): HeatFrame {
  return {
    countdown: 0, lap: 1, laps: 0, place: 1, field: 1, finished: null,
    bots: bots.map(() => ({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, steer: 0, roll: 0 })),
  }
}

function blendHeat(from: Readonly<HeatFrame>, to: Readonly<HeatFrame>, share: number, out: HeatFrame): void {
  const { bots } = out
  Object.assign(out, to, { bots })
  bots.forEach((bot, i) => {
    const a = from.bots[i]!, b = to.bots[i]!
    mixVec(a.position, b.position, share, bot.position)
    mixQuat(a.rotation, b.rotation, share, bot.rotation)
    bot.steer = mix(a.steer, b.steer, share)
    bot.roll = mix(a.roll, b.roll, share)
  })
}

/** Writes the car and lap clock between two steps into `out`, so motion stays smooth at any frame rate. Leaves events alone. */
export function blendFrames(from: Readonly<MutableRaceFrame>, to: Readonly<MutableRaceFrame>, share: number, out: MutableRaceFrame): void {
  const a = from.car
  const b = to.car
  const car = out.car
  mixVec(a.position, b.position, share, car.position)
  mixQuat(a.rotation, b.rotation, share, car.rotation)
  mixVec(a.velocity, b.velocity, share, car.velocity)
  car.speed = mix(a.speed, b.speed, share)
  // The slide angle jumps from PI to -PI when the car goes backward, and the middle of that jump means nothing.
  car.slideAngle = Math.abs(b.slideAngle - a.slideAngle) > Math.PI ? b.slideAngle : mix(a.slideAngle, b.slideAngle, share)
  car.steer = mix(a.steer, b.steer, share)
  car.throttle = mix(a.throttle, b.throttle, share)
  car.brake = mix(a.brake, b.brake, share)
  car.engineRpm = mix(a.engineRpm, b.engineRpm, share)
  car.scrape = mix(a.scrape, b.scrape, share)
  for (const [i, wheel] of car.wheels.entries()) {
    const before = a.wheels[i]!
    const after = b.wheels[i]!
    wheel.angle = mix(before.angle, after.angle, share)
    wheel.spinSpeed = mix(before.spinSpeed, after.spinSpeed, share)
    wheel.travel = mix(before.travel, after.travel, share)
    wheel.slip = mix(before.slip, after.slip, share)
    wheel.load = mix(before.load, after.load, share)
    wheel.surface = after.surface
    wheel.onGround = after.onGround
  }
  // The clock starts, stops and drops back to zero between steps. Only a running clock can be blended.
  const ran = from.lap.current !== null && to.lap.current !== null && to.lap.current > from.lap.current
  out.lap.current = ran ? mix(from.lap.current!, to.lap.current!, share) : to.lap.current
  out.lap.last = to.lap.last
  out.lap.best = to.lap.best
  if (from.heat && to.heat) {
    if (!out.heat || out.heat.bots.length !== to.heat.bots.length) out.heat = createHeat(to.heat)
    blendHeat(from.heat, to.heat, share, out.heat)
  } else delete out.heat
  out.pit.phase = to.pit.phase
  out.pit.engineLit = to.pit.engineLit
  out.pit.atTrailer = to.pit.atTrailer
  const rigA = from.pit.pushRig
  const rigB = to.pit.pushRig
  const rig = out.pit.pushRig
  rig.visible = rigB.visible
  rig.state = rigB.state
  rig.beacon = rigB.beacon
  if (rigA.visible && rigB.visible) {
    mixVec(rigA.position, rigB.position, share, rig.position)
    rig.heading = mixAngle(rigA.heading, rigB.heading, share)
    rig.speed = mix(rigA.speed, rigB.speed, share)
  } else {
    Object.assign(rig.position, rigB.position)
    rig.heading = rigB.heading
    rig.speed = rigB.speed
  }
  out.wreck.kind = to.wreck.kind
  out.wreck.stage = to.wreck.stage
  out.wreck.tow = to.wreck.tow
  out.wreck.crumple = mix(from.wreck.crumple, to.wreck.crumple, share)
  const wA = from.wreck.truck
  const wB = to.wreck.truck
  const wOut = out.wreck.truck
  wOut.visible = wB.visible
  wOut.state = wB.state
  wOut.beacon = wB.beacon
  if (wA.visible && wB.visible) {
    mixVec(wA.position, wB.position, share, wOut.position)
    wOut.heading = mixAngle(wA.heading, wB.heading, share)
    wOut.speed = mix(wA.speed, wB.speed, share)
  } else {
    Object.assign(wOut.position, wB.position)
    wOut.heading = wB.heading
    wOut.speed = wB.speed
  }
}
