/**
 * Red Hollow Speedway as the simulation knows it. Sizes come from docs/CAR-CONTRACT.md and have to match
 * public/models/track.glb, so change them only when the model changes.
 */
export const trackConfig = {
  /** Metres from the middle of the infield to where each turn begins. */
  halfStraight: 42,
  /** Metres from the center line of the oval to the inside edge of the clay. */
  insideRadius: 26,
  /** Metres out from the inside edge where a lap is measured. */
  lapLine: 8.5,
  /** Rows of corner points along each straight and each turn of the model. */
  straightStations: 16,
  turnStations: 44,
  /** Metres out from the inside edge to the outer edge of the clay. */
  clayWidth: 17,
  /** 0 follows the flat faces of the model, 1 a smooth curve through their corners. More would leave the clay you see by over 3 cm. */
  rounding: 0.5,
  /** Metres to each side that decide which way the ground faces. About half a tire's width. */
  normalReach: 0.2,
  /** Metres out from the inside edge where one kind of dirt gives way to the next, and how wide the change is. */
  surfaces: {
    slickFrom: 5.5,
    looseFrom: 13,
    blend: 1,
    /** The infield begins at the inside berm. */
    infieldBelow: -1.6,
  },
  /** Where Drive puts the car: metres before the finish line, and out from the inside edge. */
  start: { beforeLine: 8, out: 8.5 },
} as const
