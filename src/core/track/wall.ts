import { trackConfig } from '../../../config/track'
import type { Vec3 } from '../../shared/race'
import { cross, dot, normalize } from '../math'
import { heightOnTrack } from './ground'
import { locate, placeAt, type TrackSpot } from './shape'

const { wall, halfStraight, insideRadius, lapLine } = trackConfig
/** Metres each way along the lap that decide how steeply the wall climbs. */
const CLIMB_REACH = 1

const spot: TrackSpot = { along: 0, out: 0, heading: 0 }
const face: Vec3 = { x: 0, y: 0, z: 0 }

/**
 * How far a point is from the face of the outside wall, in metres. Under zero it is behind the face. `normal` gets the
 * way the face looks: in toward the track.
 *
 * The face follows the exact line of the wall, so there are no joints for a car to catch on. It leans in until it
 * stands square to the banking in front of it. A car that runs up the banking has upward speed, and an upright wall
 * would stop everything but that and throw the car into the air.
 */
export function wallGap(point: Readonly<Vec3>, normal: Vec3): number {
  const { along, heading } = locate(point.x, point.z, spot)
  const [near, far] = wall.leanOver
  const lean = Math.atan2(heightOnTrack(along, wall.out - near) - heightOnTrack(along, wall.out - far), far - near)
  // Around a turn the wall is longer than the line a lap is measured on.
  const stretch = Math.abs(point.x) > halfStraight ? (insideRadius + wall.out) / (insideRadius + lapLine) : 1
  const climb = (heightOnTrack(along + CLIMB_REACH, wall.out) - heightOnTrack(along - CLIMB_REACH, wall.out)) / (2 * CLIMB_REACH * stretch)

  const onward = normalize({ x: Math.sin(heading), y: climb, z: Math.cos(heading) })
  const inward = { x: Math.cos(heading) * Math.cos(lean), y: -Math.sin(lean), z: -Math.sin(heading) * Math.cos(lean) }
  // Square to the banking and to the climb.
  normalize(cross(cross(onward, inward, { x: 0, y: 0, z: 0 }), onward, normal))

  const { x, z } = placeAt(along, wall.out)
  face.x = point.x - x
  face.y = point.y - (heightOnTrack(along, wall.out) + wall.touchHeight)
  face.z = point.z - z
  return dot(face, normal)
}

/** Metres a point is from the line of the wall on a map. Cheap, to skip a car that is nowhere near. */
export function levelGap(x: number, z: number): number {
  return wall.out - locate(x, z, spot).out
}

/** True when (x, z) lies in either open backstretch pit gate corridor. */
export function inPitGate(x: number, z: number): boolean {
  if (z >= 0) return false
  const { exitGate, entryGate } = trackConfig.pits
  return (x >= exitGate.xMin && x <= exitGate.xMax) || (x >= entryGate.xMin && x <= entryGate.xMax)
}

/** True when (x, z) is outside the backstretch wall in the pit yard. */
export function inPitYard(x: number, z: number): boolean {
  const { bounds } = trackConfig.pits
  return z < bounds.zMax && x >= bounds.xMin - 2 && x <= bounds.xMax + 2 && z >= bounds.zMin - 2
}
