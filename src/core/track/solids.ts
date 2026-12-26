import RAPIER, { type World } from '@dimforge/rapier3d-compat'
import { trackConfig } from '../../../config/track'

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

/** The outside wall: one long slab down each straight and a ring of short ones around each turn. */
function addWall(world: World): void {
  const radius = insideRadius + wall.out
  const slab = (x: number, z: number, heading: number, length: number): void => {
    // Slabs run a little past each other. Inside a curve the extra length is always behind the next one.
    const shape = RAPIER.ColliderDesc.cuboid(wall.thickness / 2, (wall.top - BOTTOM) / 2, length / 2 + 0.3)
    stand(world, shape, x, z, heading, wall.top)
  }
  for (const side of [1, -1]) {
    slab(0, side * (radius + wall.thickness / 2), Math.PI / 2, 2 * halfStraight)
    const step = Math.PI / wall.turnPieces
    // Corners sit on the wall's circle, so the middle of each piece is a touch closer in.
    const middle = radius * Math.cos(step / 2) + wall.thickness / 2
    for (let i = 0; i < wall.turnPieces; i++) {
      const angle = (i + 0.5) * step
      slab(side * (halfStraight + Math.sin(angle) * middle), side * Math.cos(angle) * middle, angle + Math.PI / 2, 2 * radius * Math.sin(step / 2))
    }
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
