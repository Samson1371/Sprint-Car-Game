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
   * Radians of steering against each radian a second that the slide grows. While a slide shrinks it holds back less, so a
   * catch isn't slowed: this share of it, coming in between these slides, in radians.
   */
  catchGain: 0.2,
  shrinking: { share: 0.8, from: 0.05, full: 0.17 },
  /** Slide in radians where the help starts to steer out of it, and radians of steering for each radian past that. */
  slideLimit: 0.3,
  slideGain: 1.5,

  /** Hands off: with no steering from the driver, the front wheels keep the car going the way it goes. */
  straight: {
    /** Steering this close to the middle, 0 to 1, counts as none. */
    centered: 0.02,
    /** Radians of steering for each radian the nose is off, and against each radian a second it turns. */
    noseGain: 1.5,
    turnGain: 0.3,
    /** The most it steers, in radians. */
    mostSteer: 0.3,
    /** It aims for the line this far ahead: metres, plus seconds of travel. The nose points at most `mostNose` radians off to get there. */
    lookAhead: { metres: 4, seconds: 0.5 },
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
    /** Seconds it remembers that while the driver steers, and the steering, 0 to 1, over which the driver takes over. */
    forgetTime: 1,
    handOver: { from: 0.1, full: 0.4 },
    /** Radians of slide between which it lets go. The slide belongs to the driver. */
    slideFrom: 0.1,
    slideFull: 0.2,
    /** It comes in between these speeds, metres a second. A parked car's wheels stay still. */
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
