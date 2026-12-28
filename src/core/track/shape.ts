import { trackConfig } from '../../../config/track'

const { halfStraight, insideRadius, lapLine } = trackConfig

const STRAIGHT = 2 * halfStraight
const TURN = Math.PI * (insideRadius + lapLine)

/** Metres around the track, measured where the racing groove runs. */
export const LAP_LENGTH = 2 * (STRAIGHT + TURN)

/** The four pieces of the oval, in the racing direction. */
const enum Piece {
  FrontStraight,
  TurnOne,
  BackStraight,
  TurnTwo,
}

export interface TrackSpot {
  /** Metres around the lap from where the front straight begins, 0 to LAP_LENGTH. */
  along: number
  /** Metres out from the inside edge of the clay. Negative on the infield. */
  out: number
  /** Direction of travel, radians about +Y from +Z. */
  heading: number
}

/** Where the finish line crosses, in the same measure as `TrackSpot.along`: x = 0 on the front straight. */
export const FINISH_LINE = halfStraight

export function wrapLap(along: number): number {
  const wrapped = along % LAP_LENGTH
  return wrapped < 0 ? wrapped + LAP_LENGTH : wrapped
}

/** Turns an angle into the same angle between -PI and PI. */
export function wrapAngle(angle: number): number {
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI))
}

/** World position to track position. Writes into `spot`, because this runs many times a step. */
export function locate(x: number, z: number, spot: TrackSpot): TrackSpot {
  if (Math.abs(x) <= halfStraight) {
    const front = z >= 0
    spot.along = front ? x + halfStraight : STRAIGHT + TURN + halfStraight - x
    spot.out = Math.abs(z) - insideRadius
    spot.heading = front ? Math.PI / 2 : -Math.PI / 2
    return spot
  }
  const side = x > 0 ? 1 : -1
  const dx = x - side * halfStraight
  // 0 where the turn begins, PI where it ends.
  const angle = Math.atan2(side * dx, side * z)
  spot.along = (side > 0 ? STRAIGHT : 2 * STRAIGHT + TURN) + (angle / Math.PI) * TURN
  spot.out = Math.hypot(dx, z) - insideRadius
  spot.heading = wrapAngle(angle + side * (Math.PI / 2))
  return spot
}

/** Track position to world x and z. */
export function placeAt(along: number, out: number): { x: number; z: number; heading: number } {
  const from = wrapLap(along)
  const radius = insideRadius + out
  const piece = from < STRAIGHT ? Piece.FrontStraight : from < STRAIGHT + TURN ? Piece.TurnOne : from < 2 * STRAIGHT + TURN ? Piece.BackStraight : Piece.TurnTwo
  switch (piece) {
    case Piece.FrontStraight:
      return { x: from - halfStraight, z: radius, heading: Math.PI / 2 }
    case Piece.BackStraight:
      return { x: halfStraight - (from - STRAIGHT - TURN), z: -radius, heading: -Math.PI / 2 }
    case Piece.TurnOne:
    case Piece.TurnTwo: {
      const side = piece === Piece.TurnOne ? 1 : -1
      const angle = ((from - (side > 0 ? STRAIGHT : 2 * STRAIGHT + TURN)) / TURN) * Math.PI
      return {
        x: side * (halfStraight + Math.sin(angle) * radius),
        z: side * Math.cos(angle) * radius,
        heading: wrapAngle(angle + side * (Math.PI / 2)),
      }
    }
  }
}

/** Row in the height data for a distance around the lap, with the part between rows as a fraction. */
export function stationAt(along: number): number {
  const { straightStations, turnStations } = trackConfig
  const wrapped = wrapLap(along)
  const half = LAP_LENGTH / 2
  const inHalf = wrapped >= half ? wrapped - half : wrapped
  const station = inHalf < STRAIGHT ? (inHalf / STRAIGHT) * straightStations : straightStations + ((inHalf - STRAIGHT) / TURN) * turnStations
  return wrapped >= half ? station + straightStations + turnStations : station
}
