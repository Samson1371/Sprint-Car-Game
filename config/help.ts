/**
 * What steering help does. It moves the front wheels the way practiced hands would, and takes gas away like a light
 * right foot. It never adds grip, force or speed. At 0% the player steers alone, though a little of the light foot stays,
 * so full gas can be driven: see helpWithGas().
 */
export const helpConfig = {
  /** Strength at 100%. Above 1, so the default of 80% follows a slide completely and 100% steers out of it. */
  strength: 1.25,
  /** The front wheels start to follow the slide by themselves between these speeds, metres a second. */
  followFrom: 2,
  followFull: 7,
  /** A car slower than this, in metres a second, has no slide to steer against: it only settles on its springs. */
  still: { from: 0.2, to: 0.8 },
  /**
   * Radians of steering against each radian a second that the slide grows. While a slide shrinks it holds back less, so a
   * catch isn't slowed: this share of it, coming in between these slides, in radians.
   */
  catchGain: 0.24,
  shrinking: { share: 0.88, from: 0.05, full: 0.17 },
  /**
   * A car that comes back from one slide wants to swing over into the other. Turning faster than `growth`, in radians a
   * second, it gets `gain` more steering against that. It counts after a slide of `from` to `full` radians, remembered for
   * about `memory` seconds. Throwing the car in from straight is left alone.
   */
  swingBack: { growth: 0.75, gain: 1.2, from: 0.03, full: 0.08, memory: 1 },
  /** Slide in radians where the help starts to steer out of it, and radians of steering for each radian past that. */
  slideLimit: 0.285,
  slideGain: 1.5,
  /** The same again for a slide on its way to a spin. Up to there the gas still makes a slide bigger. */
  farLimit: 0.47,
  farGain: 8,

  /** Hands off: with no steering from the driver, the front wheels keep the car going the way it goes. */
  straight: {
    /** Steering this close to the middle, 0 to 1, counts as none. */
    centered: 0.02,
    /**
     * It takes hold only when the car goes almost straight. A turn eases off by itself first. Almost straight is a turn
     * slower than `straightBelow` radians a second, or than `straightCurve` radians for each metre when that is more: at
     * speed the slope of a straight alone turns the car that much. The car's way is averaged over `bendTime` seconds.
     */
    straightBelow: 0.1,
    straightCurve: 0.008,
    bendTime: 0.3,
    /**
     * Between two short presses in a corner a car can go straight for a moment. Taking hold there stops the turn, and the
     * driver has to start it over again. So after cornering, which is more than `cornering` radians a second averaged over
     * `cornerTime` seconds, it waits until the hands have been off for `seconds`. Then it takes the line of that moment.
     * The wait comes in between `from` and `full` metres a second, as a slower car rolls to a stop, and fades out from
     * `fades` to `gone`, where a car that turns by itself soon gets far.
     */
    wait: { seconds: 1, cornering: 0.12, cornerTime: 1.5, from: 6, full: 8, fades: 14, gone: 18 },
    /** Seconds in which it comes in. */
    takeTime: 0.25,
    /** A light press turns the line it holds, by this many radians a second at full steering, so a tap is a small, even correction. */
    lineTurn: 0.8,
    /** Radians of steering for each radian the nose is off, and against each radian a second it turns. */
    noseGain: 2.2,
    turnGain: 0.4,
    /** The most it steers, in radians. */
    mostSteer: 0.3,
    /** It aims for the line this far ahead: metres, plus seconds of travel. The nose points at most `mostNose` radians off to get there. */
    lookAhead: { metres: 1.7, seconds: 0.35 },
    mostNose: 0.03,
    /** Radians the nose may point to one side of the way the car goes, as it does on a slope. More than that is a slide to steer out of. */
    mostCrab: 0.03,
    /** Metres a second between which the way the car goes takes over from the way it points. */
    courseFrom: 1,
    courseFull: 5,
    /** Seconds it takes to learn a steady pull, seconds its last corrections are averaged over, and the most it learns, in radians. */
    learnTime: 1.5,
    settleTime: 0.3,
    mostLearned: 0.08,
    /** Seconds it remembers that while the driver steers. */
    forgetTime: 1,
    /** The steering, 0 to 1, over which the driver takes over, and seconds in which the line then follows the car. */
    handOver: { from: 0.1, full: 0.4 },
    followTime: 0.1,
    /** Radians of slide between which it lets go. The slide belongs to the driver. */
    slideFrom: 0.1,
    slideFull: 0.2,
    /** It comes in between these speeds, metres a second. A car slower than `rollFrom` stands: it starts afresh from there. */
    rollFrom: 0.3,
    rollFull: 1.5,
  },

  /** Wheelspin allowed before the foot eases off, in metres a second: this much, plus this share of the car's speed. */
  spinBase: 2,
  spinShare: 0.15,
  /** Slide angles, in radians, where easing off begins and where it is complete. */
  slideFrom: 0.42,
  slideFull: 0.85,
  /** Gas left at most in a slide past `slideFull`. */
  slideLeast: 0.1,
} as const
