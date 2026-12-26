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
  /** Rows of corner points along each straight and each turn of the model. After a change, run npm run track-data. */
  straightStations: 34,
  turnStations: 44,
  /** Metres out from the inside edge to the outer edge of the clay. */
  clayWidth: 17,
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
  /**
   * How each kind of dirt holds. `grip` multiplies tire grip, `slip` stretches how far a tire slides before it
   * grips best, `drag` is the share of the load that holds the car back.
   */
  dirt: {
    tacky: { grip: 1.38, slip: 0.9, drag: 0.012 },
    slick: { grip: 1.16, slip: 1, drag: 0.012 },
    loose: { grip: 1.12, slip: 1.45, drag: 0.05 },
    infield: { grip: 0.75, slip: 1.3, drag: 0.07 },
  },
  /** Small bumps and patches that differ by seed. Bumps are in metres; patches are a share of grip. */
  roughness: { bumps: 0.004, patches: 0.02 },
  wall: {
    /** Metres out from the inside edge to the face of the wall. */
    out: 17.3,
    /** Straight pieces that make up each straight and each turn of the wall. */
    straightPieces: 14,
    turnPieces: 60,
    thickness: 2,
    /** Metres above and below the place the car touches. Tall enough that nothing gets over it. */
    halfHeight: 4,
    /** Metres above the clay where the face stands exactly at `out`: the middle of a tire. */
    touchHeight: 0.42,
    /** The slope of the banking is taken between these two places, metres in from the face. */
    leanOver: [0.2, 1.8],
  },
  infield: {
    markerTires: { count: 9, firstDegrees: 18, stepDegrees: 18, out: -1.7, width: 1.56, thickness: 0.52 },
    /** x, z and heading. */
    trucks: [
      [22, 19, 1.25],
      [-28, 20.5, 1.9],
      [52, 7, 0.4],
      [-48, -9, -2.6],
    ],
    /** The push bumper sticks out past the truck's 5.3 metres. */
    truckSize: { width: 1.95, back: 2.65, front: 3.1 },
    barrels: [
      [14, 21.5],
      [15.1, 21.8],
      [-20, -20],
      [-6, 21],
    ],
    barrelRadius: 0.29,
    /** Rounded corners, so a car slides off. */
    rounding: 0.1,
  },
  /** Metres a car may gain with its middle on the infield before the lap stops counting. */
  shortcut: 10,
  /** Where Drive puts the car: metres before the finish line, and out from the inside edge. */
  start: { beforeLine: 8, out: 8.5 },
} as const
