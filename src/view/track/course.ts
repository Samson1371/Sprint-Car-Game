import type { BufferGeometry, Mesh } from 'three'

/** The shape of the oval, from docs/CAR-CONTRACT.md. Metres. */
const HALF_STRAIGHT = 42
const INSIDE_RADIUS = 26
/** Where a lap is measured, out from the inside edge. */
const LAP_LINE = 8.5
const TURN = Math.PI * (INSIDE_RADIUS + LAP_LINE)
const LAP = 4 * HALF_STRAIGHT + 2 * TURN

/** Metres out from the inside edge of the clay. Negative on the infield, 17.3 at the wall. */
export function outAt(x: number, z: number): number {
  return Math.hypot(Math.max(0, Math.abs(x) - HALF_STRAIGHT), z) - INSIDE_RADIUS
}

/** Share of a lap, 0 to 1, in the racing direction from the start of the front straight. */
export function lapShareAt(x: number, z: number): number {
  if (Math.abs(x) <= HALF_STRAIGHT) return (z >= 0 ? x + HALF_STRAIGHT : 3 * HALF_STRAIGHT + TURN - x) / LAP
  const side = x > 0 ? 1 : -1
  const turned = Math.atan2(side * (x - side * HALF_STRAIGHT), side * z) / Math.PI
  return ((side > 0 ? 2 * HALF_STRAIGHT : 4 * HALF_STRAIGHT + TURN) + turned * TURN) / LAP
}

/** The other way round: a place on the lap line. */
export function placeOnLap(share: number): { x: number; z: number } {
  const along = (share - Math.floor(share)) * LAP, radius = INSIDE_RADIUS + LAP_LINE
  if (along < 2 * HALF_STRAIGHT) return { x: along - HALF_STRAIGHT, z: radius }
  if (along < 2 * HALF_STRAIGHT + TURN) {
    const turned = ((along - 2 * HALF_STRAIGHT) / TURN) * Math.PI
    return { x: HALF_STRAIGHT + Math.sin(turned) * radius, z: Math.cos(turned) * radius }
  }
  if (along < 4 * HALF_STRAIGHT + TURN) return { x: 3 * HALF_STRAIGHT + TURN - along, z: -radius }
  const turned = ((along - 4 * HALF_STRAIGHT - TURN) / TURN) * Math.PI
  return { x: -HALF_STRAIGHT - Math.sin(turned) * radius, z: -Math.cos(turned) * radius }
}

/** Moves a point straight in toward the infield until it is no further out than `most`. */
export function keepInside(point: { x: number; z: number }, most: number): void {
  const middle = Math.min(HALF_STRAIGHT, Math.max(-HALF_STRAIGHT, point.x))
  const dx = point.x - middle, radius = Math.hypot(dx, point.z)
  if (radius <= INSIDE_RADIUS + most) return
  const share = (INSIDE_RADIUS + most) / radius
  point.x = middle + dx * share
  point.z *= share
}

const CELL = 0.5
const REACH_X = 90, REACH_Z = 64
const COLUMNS = Math.ceil((2 * REACH_X) / CELL) + 1
const ROWS = Math.ceil((2 * REACH_Z) / CELL) + 1

/** How high the ground is, taken from the model once at the start. Good to a few centimetres, which is all a camera needs. */
export class GroundHeight {
  private readonly heights = new Float32Array(COLUMNS * ROWS)

  constructor(meshes: readonly Mesh<BufferGeometry>[]) {
    for (const mesh of meshes) this.lay(mesh)
  }

  at(x: number, z: number): number {
    const u = Math.min(COLUMNS - 1.001, Math.max(0, (x + REACH_X) / CELL)), v = Math.min(ROWS - 1.001, Math.max(0, (z + REACH_Z) / CELL))
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j
    const h = (a: number, b: number): number => this.heights[b * COLUMNS + a]!
    return (h(i, j) * (1 - fu) + h(i + 1, j) * fu) * (1 - fv) + (h(i, j + 1) * (1 - fu) + h(i + 1, j + 1) * fu) * fv
  }

  /** Fills every cell corner that lies under one of the mesh's triangles. */
  private lay(mesh: Mesh<BufferGeometry>): void {
    mesh.updateMatrixWorld(true)
    const position = mesh.geometry.getAttribute('position').clone().applyMatrix4(mesh.matrixWorld), index = mesh.geometry.index
    const count = index ? index.count : position.count
    const at = (k: number): number => (index ? index.getX(k) : k)
    for (let k = 0; k < count; k += 3) {
      const a = at(k), b = at(k + 1), c = at(k + 2)
      const ax = position.getX(a), az = position.getZ(a), bx = position.getX(b), bz = position.getZ(b), cx = position.getX(c), cz = position.getZ(c)
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
      if (Math.abs(area) < 1e-9) continue
      const fromI = Math.max(0, Math.ceil((Math.min(ax, bx, cx) + REACH_X) / CELL)), toI = Math.min(COLUMNS - 1, Math.floor((Math.max(ax, bx, cx) + REACH_X) / CELL))
      const fromJ = Math.max(0, Math.ceil((Math.min(az, bz, cz) + REACH_Z) / CELL)), toJ = Math.min(ROWS - 1, Math.floor((Math.max(az, bz, cz) + REACH_Z) / CELL))
      for (let j = fromJ; j <= toJ; j++) {
        for (let i = fromI; i <= toI; i++) {
          const x = i * CELL - REACH_X, z = j * CELL - REACH_Z
          const wb = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area, wc = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area
          if (wb < -1e-4 || wc < -1e-4 || wb + wc > 1.0001) continue
          this.heights[j * COLUMNS + i] = position.getY(a) * (1 - wb - wc) + position.getY(b) * wb + position.getY(c) * wc
        }
      }
    }
  }
}
