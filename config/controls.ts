/** How keys turn into pedals and steering. A key is either up or down, so each one ramps instead of jumping. */
export const controlsConfig = {
  keys: {
    /**
     * Share of full steering added per second while a steering key is held, up to `slowAt` metres a second, from `fastAt`
     * on, and in between. Slower at speed, where the same steering moves the car further.
     */
    steerIn: { slow: 2.45, slowAt: 20, fast: 2, fastAt: 25 },
    /**
     * A press starts at this share of that and gets all of it after `pressFull` seconds. At speed that makes a tap a small
     * correction. In the corners a soft start came too late: a driver who taps drifted wide and then steered too much.
     */
    pressStart: { slow: 1, fast: 0.4 },
    pressFull: 0.25,
    /** At low steering help, start gentler on brief taps and build steering more slowly at high speed. */
    rawSteerIn: { slow: 2.29, slowAt: 18, fast: 1.62, fastAt: 32 },
    rawPressStart: { slow: 0.56, fast: 0.26 },
    rawPressFull: 0.26,
    /** Back toward straight. Faster, so letting go settles the car at once. */
    steerOut: 4.5,
    /**
     * Steering into a slide is quick from the first moment, or the slide wins. It takes over between these slides, in
     * radians, and these speeds, in metres a second: a slow car that turns tightly looks sideways without sliding.
     */
    catching: { steerIn: 3.4, steerOut: 6, slideFrom: 0.05, slideFull: 0.12, speedFrom: 5, speedFull: 8 },
    /** Share of full gas added per second. */
    gasOn: 3.5,
    gasOff: 9,
    /** Share of full brake added per second. */
    brakeOn: 5,
    brakeOff: 10,
  },
} as const
