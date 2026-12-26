import type { BufferGeometry, Mesh } from 'three'

/** The shape of the oval, from docs/CAR-CONTRACT.md. Metres. */
const HALF_STRAIGHT = 42
const INSIDE_RADIUS = 26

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
