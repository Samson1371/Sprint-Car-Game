/** How keys turn into pedals and steering. A key is either up or down, so each one ramps instead of jumping. */
export const controlsConfig = {
  keys: {
    /**
     * Share of full steering added per second while a steering key is held, at two speeds in metres a second and in
     * between. Slower at speed, where the same steering moves the car further.
     */
    steerIn: { slow: 5.5, slowAt: 5, fast: 2.6, fastAt: 25 },
    /** A press starts at this share of that and gets all of it after `pressFull` seconds, so a tap is a small correction. */
    pressStart: 0.4,
    pressFull: 0.25,
    /** Back toward straight. Faster, so letting go settles the car at once. */
    steerOut: 4.5,
    /** Steering into a slide is quick from the first moment, or the slide wins. It takes over between these slides, in radians. */
    catching: { steerIn: 3.4, steerOut: 6, slideFrom: 0.05, slideFull: 0.12 },
    /** Share of full gas added per second. */
    gasOn: 3.5,
    gasOff: 9,
    /** Share of full brake added per second. */
    brakeOn: 5,
    brakeOff: 10,
  },
} as const
