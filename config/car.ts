/**
 * The 410. Sizes, weight, power and stagger come from docs/REAL-CAR-SPECS.md and docs/CAR-CONTRACT.md.
 * The rest are starting values tuned by driving. Metres, kilograms, seconds, newtons, radians.
 * Car axes: x to the left, y up, z forward, from the ground midway between the axles.
 */
export const carConfig = {
  body: {
    /** With driver. */
    mass: 646,
    /**
     * Tail heavy, like the real thing: the rear tires carry 60%. Set so the right rear carries about 46% of that. With
     * much less, a boot of gas turns the nose toward the wall.
     */
    center: { x: 0.008, y: 0.42, z: -0.22 },
    /** Resistance to pitching, turning and rolling, kg m². The engine sits in the middle, so it turns quickly. */
    inertia: { x: 620, y: 700, z: 210 },
  },

  /** Front left, front right, rear left, rear right. */
  wheels: [
    { x: 0.66, z: 1.1, radius: 0.344, halfWidth: 0.1, rear: false },
    { x: -0.66, z: 1.1, radius: 0.344, halfWidth: 0.1, rear: false },
    // 94 and 105 inches around: the 11 inches of stagger.
    { x: 0.65, z: -1.1, radius: 0.38, halfWidth: 0.19, rear: true },
    { x: -0.75, z: -1.1, radius: 0.4245, halfWidth: 0.205, rear: true },
  ],

  suspension: {
    /** Newtons per metre at each wheel. Soft, so the body visibly rolls and pitches. */
    spring: 27000,
    /** Newtons per metre a second, squeezing and letting go. Letting go is softer, so the tires follow a drop in the track. */
    damper: { squeeze: 2600, release: 1500 },
    /** Travel past this meets the stop. */
    bumpTravel: 0.09,
    bumpSpring: 260000,
    /**
     * Newtons per metre a second that the stop holds back as it lets go, all of it from `bumpFull` metres past the stop.
     * Rubber swallows a landing. Without this the springs would hand it all back and throw the car into the air.
     */
    bumpRelease: 9000,
    bumpFull: 0.05,
    /** The most any one wheel can push, so a hard landing doesn't throw the car. */
    mostLoad: 16000,
  },

  driveline: {
    /** Engine turns for one turn of the axle. 9,000 rpm is about 48 m/s. */
    ratio: 7.9,
    /** Axle, wheels and engine together, kg m². */
    rearInertia: 13,
    frontInertia: 1.1,
    /** Newton metres at the crank with the gas flat, by rpm. 737 at 8,700 rpm is 900 hp; eases in smoothly off idle. */
    torque: [
      [0, 520],
      [2500, 620],
      [5000, 740],
      [7000, 775],
      [8700, 737],
      [9200, 420],
      [9600, 0],
    ],
    /**
     * Newton metres the closed engine holds back, by rpm. High compression and direct drive make it strong from low rpm
     * on, so lifting swings the back out at any speed. It idles freely.
     */
    engineBrake: [
      [800, 10],
      [2200, 220],
      [9000, 300],
    ],
    /** What the engine shows when the axle turns slower. */
    idleRpm: 1700,
    /** Seconds for the engine to answer the pedal. */
    throttleLag: 0.06,
    /** Gas at the engine = pedal to this power. Above 1 makes the first half of the pedal gentler. */
    pedalCurve: 1.2,
  },

  brakes: {
    /** Newton metres at full pedal: on the rear axle, and on each front wheel. Rear heavy, to help the car turn in. */
    rear: 1500,
    front: 260,
  },

  tires: {
    /** Metres a tire rolls before it takes on a new slip. Longer on dirt than on pavement. */
    relaxation: 0.45,
    /** Newtons per metre a second of rubbing. Settles a car that is almost stopped. */
    rub: 900,
    /** Newtons a tire is rated at. Past that each newton of load adds a little less grip. */
    ratedLoad: 1900,
    loadLoss: 0.08,
    front: { grip: 1.0, peakAlong: 0.18, peakAcross: 0.22, slidingShare: 0.74 },
    rear: { grip: 1.0, peakAlong: 0.24, peakAcross: 0.3, slidingShare: 0.8 },
    /** Share of peak grip left when a tire slides far past its peak. High on dirt, which is why slides can be held. */
    slidingShare: 0.8,
    /** Most slip that counts, in multiples of the slip at peak grip. */
    mostSlip: 5,
  },

  wings: {
    airDensity: 1.2,
    top: {
      at: { x: 0, y: 1.75, z: -0.53 },
      /** Square metres times lift coefficient, and times drag coefficient. */
      down: 3.7,
      drag: 1.15,
      /** Square metres times side coefficient of both side boards. In a slide they push the car into the turn. */
      side: 2.7,
      /** Left board sits high, right board sits low: left slides get full side bite and clean air; right slides blanket the foil. */
      asymmetry: { rightDownLoss: 0.3, rightSideLoss: 0.25 },
    },
    front: { at: { x: 0, y: 0.75, z: 1.3 }, down: 0.75, drag: 0.2, side: 0.15, asymmetry: { rightDownLoss: 0, rightSideLoss: 0 } },
    /** Everything else in the wind. */
    bodyDrag: 0.75,
  },

  steering: {
    /** Front wheel angle at full steering when the car crawls, and at speed. */
    slowReach: 0.4,
    fastReach: 0.26,
    /** Speed where the steering has come all the way down to fastReach. */
    fastAt: 38,
    /**
     * Steering past the direction of travel at full steering, with steering help on: up to `slowAt` metres a second, and
     * at `fastAt`. More at low speed, so the car can still be thrown in there.
     */
    helpedReach: { slow: 0.36, slowAt: 15, fast: 0.26 },
    /** As far as the front wheels can turn, either way. */
    lock: 0.75,
    /** Radians a second the front wheels turn. */
    speed: 3.6,
    /** Mechanical kingpin caster: gentle self-alignment in normal driving, firm catch in deep slides. */
    caster: 0.72,
    casterDamp: 0.14,
    casterCatch: 2.25,
    /** The pull of the stagger is steered out on the straights. */
    trim: 0,
  },

  /** Flips belong to the wreck stage. Past this lean the car is pushed back down. */
  upright: { freeLean: 0.16, spring: 52000, damper: 5200, most: 30000 },

  /** Outline of what can touch a wall, seen from above: tires and bumpers. Pairs of x and z. */
  outline: {
    points: [
      [0.82, -1.5],
      [0.82, -0.72],
      [0.74, 1.42],
      [0.34, 1.62],
      [-0.34, 1.62],
      [-0.74, 1.42],
      [-0.935, -0.68],
      [-0.935, -1.52],
    ],
    /** Metres up. Hub height is in between: a tire or a bumper that touches higher than that would roll the car over. */
    bottom: 0.2,
    top: 0.6,
    /** Rounded edges slide along a wall instead of catching. */
    rounding: 0.02,
    /**
     * Against the things on the infield. Slippery on purpose: with more, a car that runs nose-first into a marker tire
     * is pinned on its corner. Now it mostly slides off on gas and steering.
     */
    friction: 0.05,
    bounce: 0.12,
    /** Against the outside wall. */
    wall: {
      /**
       * Tires and bumpers on concrete, as a share of the push. At speed (metres a second) it is high enough that
       * leaning on the wall is slower than driving the turn. A slow car slips more easily, so it can work itself free.
       */
      friction: { fast: 0.75, slow: 0.3, slowBelow: 5, fastAbove: 14 },
      /** The same for the first knock, taken from the car's own speed into the wall. Lower, so the nose doesn't dig in. */
      hitFriction: 0.2,
      /**
       * Metres a second one corner can take off the car in a single step on top of that. Without a limit, a tail that
       * swings into the wall would stop the car as if it had hit a post.
       */
      mostGrab: 0.2,
      /** Share of its speed into the wall that the car comes off with, from this many metres a second up. */
      bounce: 0.12,
      bounceFrom: 0.5,
      /** Share of the way out it is moved each step when it is in the wall, and at most how fast, in metres a second. */
      pushOut: 0.1,
      mostPushOut: 0.5,
      /** Metres from the wall that already scrape, because neither the wall nor the car is smooth. */
      graze: 0.02,
      /** Share of the gas that gets through while the car is on the wall and steered fully away from it. */
      gasLeft: 0.4,
    },
  },
} as const
