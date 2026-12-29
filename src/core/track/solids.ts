import RAPIER, { type World } from '@dimforge/rapier3d-compat'
import { trackConfig } from '../../../config/track'

const { halfStraight, insideRadius, infield } = trackConfig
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

/** The things standing on the infield. Nothing here moves. */
export function addInfield(world: World): void {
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

/** Solid boundaries and obstacles in the backstretch pit yard when the pit gates are open. */
export function addPitSolids(world: World): void {
  const { bounds, exitGate, entryGate } = trackConfig.pits
  const r = infield.rounding
  const wallT = 0.6
  const height = 4

  // Outer perimeter of the pit yard: back (behind haulers), left, and right.
  const spanX = bounds.xMax - bounds.xMin + 2
  const spanZ = bounds.zMax - bounds.zMin + 2
  stand(world, box(spanX, wallT, height, r), (bounds.xMin + bounds.xMax) / 2, bounds.zMin - wallT / 2, 0, height)
  stand(world, box(wallT, spanZ, height, r), bounds.xMin - wallT / 2, (bounds.zMin + bounds.zMax) / 2, 0, height)
  stand(world, box(wallT, spanZ, height, r), bounds.xMax + wallT / 2, (bounds.zMin + bounds.zMax) / 2, 0, height)

  // Back face of the backstretch concrete wall (z = -43.65), leaving open gaps at entryGate and exitGate.
  const wallZ = bounds.zMax - 0.35
  const segments: readonly [number, number][] = [
    [bounds.xMin, entryGate.xMin - 0.15],
    [entryGate.xMax + 0.15, exitGate.xMin - 0.15],
    [exitGate.xMax + 0.15, bounds.xMax],
  ]
  for (const [x0, x1] of segments) {
    if (x1 - x0 <= 0.4) continue
    stand(world, box(x1 - x0, 0.5, height, r), (x0 + x1) / 2, wallZ, 0, height)
  }

  // Backstretch light poles at x = -30, 0, 30, z = -49.
  for (const x of [-30, 0, 30]) {
    stand(world, RAPIER.ColliderDesc.cylinder((height - BOTTOM) / 2, 0.32), x, -49, 0, height)
  }
  // Scoreboard & billboard supports along z = -51.5.
  for (const [cx, w, z] of [
    [0, 12.6, -51.2],
    [-21, 9.0, -52.1],
    [18, 9.0, -52.1],
  ] as const) {
    stand(world, box(w, 0.6, height, r), cx, z, 0, height)
  }
}
