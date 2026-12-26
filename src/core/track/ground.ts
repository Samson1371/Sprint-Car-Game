import { trackConfig } from '../../../config/track'
import type { Vec3 } from '../../shared/race'
import heights from './heights.json'
import { locate, stationAt, type TrackSpot } from './shape'

const { straightStations, turnStations, halfStraight, insideRadius, lapLine, rounding, normalReach } = trackConfig
const { out: COLUMNS, rows: ROWS } = heights
const STATIONS = ROWS.length - 1
const LAST_COLUMN = COLUMNS.length - 1
const STRAIGHT_STEP = (2 * halfStraight) / straightStations
const TURN_STEP = (Math.PI * (insideRadius + lapLine)) / turnStations

const spot: TrackSpot = { along: 0, out: 0, heading: 0 }

/** Metres around the lap from this row to the next. */
function stepAfter(row: number): number {
  return row % (straightStations + turnStations) < straightStations ? STRAIGHT_STEP : TURN_STEP
}

function heightIn(row: number, column: number, share: number): number {
  const heightsInRow = ROWS[(row + STATIONS) % STATIONS]!
  const inner = heightsInRow[column]!
  return inner + (heightsInRow[column + 1]! - inner) * share
}

/** Height of the ground, by track position. */
export function heightOnTrack(along: number, out: number): number {
  let column = 0
  while (column < LAST_COLUMN - 1 && out > COLUMNS[column + 1]!) column++
  const inner = COLUMNS[column]!
  const share = Math.min(1, Math.max(0, (out - inner) / (COLUMNS[column + 1]! - inner)))

  const station = stationAt(along)
  const row = Math.min(STATIONS - 1, Math.floor(station))
  const u = station - row
  const here = heightIn(row, column, share)
  const next = heightIn(row + 1, column, share)
  const straight = here + (next - here) * u

  // The model is flat between its corner points, which are metres apart. At 40 m/s each corner would kick the
  // car like a curb, so most of the way is taken along a curve through the same points.
  const before = heightIn(row - 1, column, share)
  const after = heightIn(row + 2, column, share)
  const step = stepAfter(row)
  const slopeHere = ((next - before) / (step + stepAfter(row + STATIONS - 1))) * step
  const slopeNext = ((after - here) / (step + stepAfter(row + 1))) * step
  const u2 = u * u
  const u3 = u2 * u
  const curve = (2 * u3 - 3 * u2 + 1) * here + (u3 - 2 * u2 + u) * slopeHere + (3 * u2 - 2 * u3) * next + (u3 - u2) * slopeNext
  return straight + (curve - straight) * rounding
}

export function heightAt(x: number, z: number): number {
  locate(x, z, spot)
  return heightOnTrack(spot.along, spot.out)
}

/** The direction the ground faces, averaged over a patch about as wide as a tire. */
export function normalAt(x: number, z: number, normal: Vec3): Vec3 {
  const slopeX = (heightAt(x + normalReach, z) - heightAt(x - normalReach, z)) / (2 * normalReach)
  const slopeZ = (heightAt(x, z + normalReach) - heightAt(x, z - normalReach)) / (2 * normalReach)
  const length = Math.hypot(slopeX, 1, slopeZ)
  normal.x = -slopeX / length
  normal.y = 1 / length
  normal.z = -slopeZ / length
  return normal
}
