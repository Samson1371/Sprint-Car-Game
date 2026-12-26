import RAPIER, { type World } from '@dimforge/rapier3d-compat'
import { trackConfig } from '../../../config/track'
import { heightAt, heightOnTrack } from './ground'
import { LAP_LENGTH, placeAt } from './shape'

const { halfStraight, insideRadius, wall, infield } = trackConfig
/** Bottom of everything solid. Below the lowest ground, so nothing slips under. */
const BOTTOM = -1

/** Adds an upright shape standing at x and z, turned to `heading`. Sides are vertical, so nothing can climb it. */
function stand(world: World, shape: RAPIER.ColliderDesc, x: number, z: number, heading: number, top: number): void {
  shape.setTranslation(x, (BOTTOM + top) / 2, z)
  shape.setRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) })
  world.createCollider(shape)
}

function box(width: number, length: number, top: number, rounding: number): RAPIER.ColliderDesc {
  return RAPIER.ColliderDesc.roundCuboid(width / 2 - rounding, (top - BOTTOM) / 2 - rounding, length / 2 - rounding, rounding)
}

/**
 * The outside wall, in short pieces. Each one leans in until it stands square to the banking in front of it. A car
 * that runs up the banking has upward speed, and an upright wall would stop everything but that and throw it into the air.
 */
function addWall(world: World): void {
  const straight = 2 * halfStraight
  const half = LAP_LENGTH / 2
  for (const start of [0, half]) {
    addWallPieces(world, start, straight, wall.straightPieces)
    addWallPieces(world, start + straight, half - straight, wall.turnPieces)
  }
}

function addWallPieces(world: World, start: number, length: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const from = placeAt(start + (i * length) / count, wall.out)
    const to = placeAt(start + ((i + 1) * length) / count, wall.out)
    const along = start + ((i + 0.5) * length) / count
    // The ends sit on the wall's line, so the middle of a piece in a turn is a touch closer in.
    const x = (from.x + to.x) / 2
    const z = (from.z + to.z) / 2
    const { heading } = placeAt(along, wall.out)
    const inward = { x: Math.cos(heading), z: -Math.sin(heading) }
    // The slope a car beside the wall stands on, from one of its tires to the other.
    const [near, far] = wall.leanOver
    const lean = Math.atan2(heightOnTrack(along, wall.out - near) - heightOnTrack(along, wall.out - far), far - near)
    // Turned to the heading, then leaned in about its own length.
    const turn = { sin: Math.sin(heading / 2), cos: Math.cos(heading / 2) }
    const tip = { sin: Math.sin(-lean / 2), cos: Math.cos(-lean / 2) }
    const shape = RAPIER.ColliderDesc.cuboid(wall.thickness / 2, wall.halfHeight, Math.hypot(to.x - from.x, to.z - from.z) / 2 + 0.3)
    const back = wall.thickness / 2
    shape.setTranslation(x - inward.x * back * Math.cos(lean), heightAt(x, z) + wall.touchHeight + back * Math.sin(lean), z - inward.z * back * Math.cos(lean))
    shape.setRotation({ x: turn.sin * tip.sin, y: turn.sin * tip.cos, z: turn.cos * tip.sin, w: turn.cos * tip.cos })
    world.createCollider(shape)
  }
}

function addInfield(world: World): void {
  const { markerTires, trucks, truckSize, barrels, barrelRadius, rounding } = infield
  for (const side of [1, -1]) {
    for (let i = 0; i < markerTires.count; i++) {
      const angle = ((markerTires.firstDegrees + i * markerTires.stepDegrees) * Math.PI) / 180
      const radius = insideRadius + markerTires.out
      const x = side * (halfStraight + Math.sin(angle) * radius)
      stand(world, box(markerTires.thickness, markerTires.width, 2, rounding), x, side * Math.cos(angle) * radius, angle + Math.PI / 2, 2)
    }
  }
  const middle = (truckSize.front - truckSize.back) / 2
  for (const [x, z, heading] of trucks) {
    const shape = box(truckSize.width, truckSize.front + truckSize.back, 3, rounding)
    stand(world, shape, x + Math.sin(heading) * middle, z + Math.cos(heading) * middle, heading, 3)
  }
  for (const [x, z] of barrels) stand(world, RAPIER.ColliderDesc.cylinder((2 - BOTTOM) / 2, barrelRadius), x, z, 0, 2)
}

/** Everything the car can hit. Nothing here moves. */
export function addSolids(world: World): void {
  addWall(world)
  addInfield(world)
}
