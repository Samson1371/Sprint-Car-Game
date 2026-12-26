import { Color, type Group, Vector3 } from 'three'

/** The light banks, read from the model so the picture, the baked light and the reflections always agree. */
export interface Pole {
  position: Vector3
  direction: Vector3
  /** Strength at one metre, in the same units as the baked light. */
  power: number
  cosInner: number
  cosOuter: number
}

export const LAMP_COLOUR = new Color(1, 0.86, 0.68)
/** Baked light is stored as the square root of light / LIGHT_SCALE. Matches build_track.py. */
export const LIGHT_SCALE = 6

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
export function poleStrength(pole: Pole, point: Vector3): number {
  const toPoint = point.clone().sub(pole.position)
  const distance = toPoint.length()
  const spread = toPoint.divideScalar(distance).dot(pole.direction)
  const edge = Math.min(1, Math.max(0, (spread - pole.cosOuter) / (pole.cosInner - pole.cosOuter)))
  return (pole.power * edge * edge * (3 - 2 * edge)) / (distance * distance)
}

/** The poles that matter most at a point, strongest first. */
export function strongestPoles(poles: readonly Pole[], point: Vector3, count: number): Pole[] {
  return [...poles].sort((a, b) => poleStrength(b, point) - poleStrength(a, point)).slice(0, count)
}
