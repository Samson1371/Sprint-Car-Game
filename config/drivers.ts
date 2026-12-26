/** The automatic driver for F8 and the checks. It uses the same steering and pedals a player has. */
export const testDriverConfig = {
  /** Metres out from the inside edge the car aims for. */
  line: 7.5,
  /** Metres a second wanted on the straights and in the turns. */
  straightSpeed: 34,
  turnSpeed: 24.5,
  /** Metres before a turn where it lifts, and before the end of a turn where it gets back on the gas. */
  liftBefore: 16,
  driveBefore: 22,
  /** Slide wanted through the turns, radians. */
  slide: 0.5,
  /** How hard it answers being off line (per metre), off course (per radian), off its turning rate and off its slide. */
  lineGain: 0.012,
  courseGain: 0.16,
  turnGain: 0.9,
  slideGain: 2.4,
  speedGain: 0.22,
  /** Gas that about holds the speed in a turn. */
  turnGas: 0.5,
} as const

/** A first-timer on the keyboard, for checking that the car forgives one. Each seed picks its own values in the ranges. */
export const beginnerConfig = {
  /** Seconds between seeing something and the finger moving. */
  reaction: 0.25,
  /** The spot they look at: this far ahead, plus this many seconds of travel. */
  lookAhead: { metres: 8, seconds: 0.7 },
  /** Metres out from the inside edge they try to follow. */
  aim: [6, 10],
  /** Seconds ahead they can tell where the car is turning to. */
  foresight: 0.3,
  /** Radians off target before they press a key. */
  steadyHand: 0.05,
  /** Metres a second where they stop adding gas, and where they grab the brake. */
  comfortable: [17, 26],
  scared: 30,
  /** Metres from the wall that make them brake. */
  nearWall: 3,
  /** Slower than this, metres a second, this far out on the grass, or pointing the wrong way, for so many seconds: they press R. */
  lostBelow: 1,
  lostInside: -3,
  patience: 2.5,
} as const
