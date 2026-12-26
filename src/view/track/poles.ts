import { type Group, Vector3 } from 'three'

/** The light banks, read from the model so the picture, the baked light and the reflections always agree. */
export interface Pole {
  position: Vector3
  direction: Vector3
  /** Strength at one metre, in the same units as the baked light. */
  power: number
  cosInner: number
  cosOuter: number
}

export function readPoles(track: Group): Pole[] {
  const poles: Pole[] = []
  for (let i = 0; ; i++) {
    const head = track.getObjectByName(`pole_${i}`)
    const aim = track.getObjectByName(`aim_${i}`)
    if (!head || !aim) break
    const position = head.position.clone()
    const tall = position.y > 20
    poles.push({
      position,
      direction: aim.position.clone().sub(position).normalize(),
      power: (tall ? 1.55 : 1) * (position.y / 15.5) ** 2 * 1256,
      cosInner: Math.cos(((tall ? 74 : 94) / 2) * 0.35 * (Math.PI / 180)),
      cosOuter: Math.cos(((tall ? 74 : 94) / 2) * (Math.PI / 180)),
    })
  }
  if (poles.length === 0) throw new Error('The track model has no light poles')
  return poles
}

/** Light falling straight onto a surface at this point from one pole. */
export function poleStrength({ position, direction, power, cosInner, cosOuter }: Pole, point: Vector3): number {
  const x = point.x - position.x, y = point.y - position.y, z = point.z - position.z
  const squared = x * x + y * y + z * z
  const spread = (x * direction.x + y * direction.y + z * direction.z) / Math.sqrt(squared)
  const edge = Math.min(1, Math.max(0, (spread - cosOuter) / (cosInner - cosOuter)))
  return (power * edge * edge * (3 - 2 * edge)) / squared
}
