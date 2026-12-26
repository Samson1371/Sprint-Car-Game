/**
 * What steering help does. It moves the front wheels the way practiced hands would, and takes gas away like a light
 * right foot. It never adds grip, force or speed. At 0% the hands and the pedal go straight to the car.
 */
export const helpConfig = {
  /** Strength at 100%. Above 1, so the default of 80% follows a slide completely and 100% steers out of it. */
  strength: 1.25,
  /** The front wheels start to follow the slide by themselves between these speeds, metres a second. */
  followFrom: 2,
  followFull: 7,
  /**
   * A driver who boots the gas and holds the steering over from below this speed, metres a second, may spin the car,
   * as in a real one. The help stays for the first `jab` seconds, so a short one is forgiven, and is gone `letGo` seconds later.
   */
  spinBelow: 10,
  jab: 0.5,
  letGo: 0.6,
  /** How far over the steering and the gas have to be, 0 to 1, and the slide that counts as going the other way. */
  heldSteer: 0.6,
  heldGas: 0.6,
  otherWay: 0.12,
  /** Radians of steering against each radian a second that the slide grows. */
  catchGain: 0.16,
  /** Slide in radians where the help starts to steer out of it, and radians of steering for each radian past that. */
  slideLimit: 0.3,
  slideGain: 1.5,

  /** Wheelspin allowed before the foot eases off, in metres a second: this much, plus this share of the car's speed. */
  spinBase: 2,
  spinShare: 0.15,
  /** Slide angles, in radians, where easing off begins and where it is complete. */
  slideFrom: 0.42,
  slideFull: 0.85,
  /** Gas left at most in a slide past `slideFull`. */
  slideLeast: 0.1,
} as const
