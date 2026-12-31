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

export type DrivePhase = 'pushing' | 'racing' | 'pits' | 'parked'

export interface PushRigFrame {
  visible: boolean
  state: 'pushing' | 'peeling' | 'parked'
  position: Vec3
  /** Heading in radians about +Y from +Z. */
  heading: number
  /** Forward speed in m/s (used for wheel spin). */
  speed: number
  /** Flashing amber roof/beacon light. */
  beacon: boolean
}

export interface PitFrame {
  phase: DrivePhase
  /** True once the 410 engine has fired; false while being push-started. */
  engineLit: boolean
  /** True when stopped inside your team's trailer bay and ready to enter the Trailer screen. */
  atTrailer: boolean
  pushRig: PushRigFrame
}

export type WreckKind = 'none' | 'front' | 'rear' | 'flipped'
export type WreckStage = 'none' | 'tumbling' | 'approaching' | 'hooking' | 'recovering' | 'done'

export interface WreckFrame {
  kind: WreckKind
  stage: WreckStage
  /** True when the tow truck (wrecker) is recovering a flipped car; false when a push truck pushes off a broken car. */
  tow: boolean
  /** 0 to 1 visual bend/crumple severity on the broken axle or top wing. */
  crumple: number
  /** Recovery vehicle (wrecker or push truck) pose while recovering a wrecked car. */
  truck: PushRigFrame
}

export type RaceEvent =
  /** Speed is metres a second into the wall or object. */
  | { type: 'hit'; speed: number; at: Vec3 }
  /** The car jumped: cut the camera and drop the dust trail. */
  | { type: 'reset' }
  /** The 410 engine just fired off the push truck or four-wheeler. */
  | { type: 'fired' }
  /** The car broke a front/rear end or flipped on a hard wall impact. */
  | { type: 'wreck'; kind: Exclude<WreckKind, 'none'> }

/** One car raced against. */
export interface BotFrame {
  position: Vec3
  rotation: Quat
  /** Front wheels. Positive steers left. */
  steer: number
  /** How far the wheels have rolled, radians. */
  roll: number
}

export interface HeatFrame {
  /** Seconds until the green flag, 0 once racing. */
  countdown: number
  /** The lap the player is on, 1 to `laps`. */
  lap: number
  laps: number
  /** 1 is leading. */
  place: number
  /** Cars in the race, the player's too. */
  field: number
  /** Null until the player takes the flag. */
  finished: { place: number; seconds: number } | null
  bots: BotFrame[]
}

/** The app reuses this object, so read it during draw() and don't keep it. */
export interface RaceFrame {
  car: CarFrame
  lap: LapFrame
  pit: PitFrame
  wreck: WreckFrame
  /** Only in a heat race. */
  heat?: HeatFrame
  /** What happened since the last draw. */
  events: readonly RaceEvent[]
}
