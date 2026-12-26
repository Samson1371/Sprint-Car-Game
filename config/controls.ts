/** How keys turn into pedals and steering. A key is either up or down, so each one ramps instead of jumping. */
export const controlsConfig = {
  keys: {
    /** Share of full steering added per second while a steering key is held. */
    steerIn: 3.4,
    /** The same while steering back toward straight. Faster, so letting go settles the car at once. */
    steerOut: 6,
    /** Share of full gas added per second. */
    gasOn: 3.5,
    gasOff: 9,
    /** Share of full brake added per second. */
    brakeOn: 5,
    brakeOff: 10,
  },
} as const
