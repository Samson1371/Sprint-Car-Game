/**
 * What the simulation tells the view about a drive. Metres, seconds, radians, newtons.
 * World: +Y up, the front straight runs along +X at z > 0. Car: +Z forward, +X to its left.
 */
export type SurfaceId = 'tacky' | 'slick' | 'loose' | 'infield'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface Quat extends Vec3 {
  w: number
}

export interface WheelFrame {
  /** Turned about local X. Positive rolls forward. Keeps counting past a full turn. */
  angle: number
  spinSpeed: number
  /** Up toward the body. 0 when the car stands still. */
  travel: number
  /** Speed between the tire and the ground. */
  slip: number
  load: number
  surface: SurfaceId
  onGround: boolean
}

export interface CarFrame {
  /** The car's origin: on the ground, midway between the axles. */
  position: Vec3
  /** Includes the body's roll and pitch. */
  rotation: Quat
  /** Its direction is where the car is going, which in a slide is not where it points. */
  velocity: Vec3
  speed: number
  /** From where the car goes to where it points. Positive: nose to the left, a normal slide. */
  slideAngle: number
  /** Front wheels. Positive steers left. */
  steer: number
  /** 0 to 1, after any help. */
  throttle: number
  /** 0 to 1. */
  brake: number
  engineRpm: number
  /** 0 to 1: how hard the car is rubbing on something right now. */
  scrape: number
  /** Front left, front right, rear left, rear right. */
  wheels: readonly [WheelFrame, WheelFrame, WheelFrame, WheelFrame]
}

/** Seconds, or null when there is no such lap yet. */
export interface LapFrame {
  current: number | null
  last: number | null
  best: number | null
}

export type RaceEvent =
  /** Speed is metres a second into the wall or object. */
  | { type: 'hit'; speed: number; at: Vec3 }
  /** The car jumped: cut the camera and drop the dust trail. */
  | { type: 'reset' }

/** The app reuses this object, so read it during draw() and don't keep it. */
export interface RaceFrame {
  car: CarFrame
  lap: LapFrame
  /** What happened since the last draw. */
  events: readonly RaceEvent[]
}
