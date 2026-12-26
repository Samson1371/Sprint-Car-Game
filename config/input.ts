/** How the controls feel. Orbit speeds are in radians; a zoom step is one notch of a mouse wheel. */
export const inputConfig = {
  repeat: {
    /** Seconds a direction is held before it starts repeating. */
    delay: 0.4,
    /** Seconds between repeats after that. */
    interval: 0.12,
  },
  keyboard: {
    /** Radians per second while a key is held. */
    orbitSpeed: 1.8,
    /** Zoom steps per second while a key is held. */
    zoomSpeed: 6,
  },
  mouse: {
    /** Radians per pixel dragged. */
    orbitPerPixel: 0.006,
    /** Wheel travel that makes one zoom step. Chrome reports 100 pixels for one notch. */
    wheelPixelsPerStep: 100,
    /** Some browsers report the wheel in lines, three to a notch. */
    wheelPixelsPerLine: 33,
    /** Pixels moved in one frame before the mouse counts as in use, so a bumped desk doesn't. */
    moveThreshold: 3,
  },
  gamepad: {
    /** Share of stick travel ignored around center, because worn sticks don't rest at zero. */
    stickDeadZone: 0.15,
    /** Share of trigger travel ignored at the top. */
    triggerDeadZone: 0.05,
    /** Stick travel that counts as pressing a direction. */
    navigatePress: 0.55,
    /** Travel the stick must drop below to let go. Lower than the press, so it can't flicker. */
    navigateRelease: 0.35,
    /** Radians per second at full stick. */
    orbitSpeed: 2.6,
    /** Zoom steps per second at full trigger. */
    zoomSpeed: 8,
  },
} as const
