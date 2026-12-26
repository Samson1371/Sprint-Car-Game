import type { Quat, Vec3 } from '../shared/race'

export function clamp(value: number, least: number, most: number): number {
  return value < least ? least : value > most ? most : value
}

export function mix(a: number, b: number, share: number): number {
  return a + (b - a) * share
}

/** 0 below `from`, 1 above `to`, with no corner at either end. */
export function smoothStep(from: number, to: number, value: number): number {
  const share = clamp((value - from) / (to - from), 0, 1)
  return share * share * (3 - 2 * share)
}

export function dot(a: Readonly<Vec3>, b: Readonly<Vec3>): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

/** a x b, written into `out`, which must not be a or b. */
export function cross(a: Readonly<Vec3>, b: Readonly<Vec3>, out: Vec3): Vec3 {
  out.x = a.y * b.z - a.z * b.y
  out.y = a.z * b.x - a.x * b.z
  out.z = a.x * b.y - a.y * b.x
  return out
}

export function normalize(vector: Vec3): Vec3 {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1
  vector.x /= length
  vector.y /= length
  vector.z /= length
  return vector
}

/** Which way the car's left, up and forward point in the world. */
export interface Axes {
  left: Vec3
  up: Vec3
  forward: Vec3
}

export function readAxes(q: Readonly<Quat>, out: Axes): Axes {
  const { x, y, z, w } = q
  out.left.x = 1 - 2 * (y * y + z * z)
  out.left.y = 2 * (x * y + w * z)
  out.left.z = 2 * (x * z - w * y)
  out.up.x = 2 * (x * y - w * z)
  out.up.y = 1 - 2 * (x * x + z * z)
  out.up.z = 2 * (y * z + w * x)
  out.forward.x = 2 * (x * z + w * y)
  out.forward.y = 2 * (y * z - w * x)
  out.forward.z = 1 - 2 * (x * x + y * y)
  return out
}

/** A direction in the car's own axes, turned into the world's. */
export function rotate({ x, y, z, w }: Readonly<Quat>, v: Readonly<Vec3>): Vec3 {
  const a = 2 * (y * v.z - z * v.y)
  const b = 2 * (z * v.x - x * v.z)
  const c = 2 * (x * v.y - y * v.x)
  return { x: v.x + w * a + y * c - z * b, y: v.y + w * b + z * a - x * c, z: v.z + w * c + x * b - y * a }
}

/** Angle about the world's up that a turned body points along, 0 = +Z. */
export function headingOf({ x, y, z, w }: Readonly<Quat>): number {
  return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y))
}

/** The pose of a car that points along `heading` on ground facing `normal`. */
export function standOn(normal: Readonly<Vec3>, heading: number): Quat {
  const turnY = Math.sin(heading / 2)
  const turnW = Math.cos(heading / 2)
  // Turn first, then tip from straight up to the way the ground faces.
  const size = Math.hypot(normal.z, normal.x, 1 + normal.y)
  const tipX = normal.z / size
  const tipZ = -normal.x / size
  const tipW = (1 + normal.y) / size
  return { x: tipX * turnW - tipZ * turnY, y: tipW * turnY, z: tipX * turnY + tipZ * turnW, w: tipW * turnW }
}

/** Reads a curve given as points in rising order, straight between them and flat past the ends. */
export function readCurve(points: readonly (readonly [at: number, value: number])[], at: number): number {
  const first = points[0]!
  if (at <= first[0]) return first[1]
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i]!
    if (at > x1) continue
    const [x0, y0] = points[i - 1]!
    return mix(y0, y1, (at - x0) / (x1 - x0))
  }
  return points[points.length - 1]![1]
}
