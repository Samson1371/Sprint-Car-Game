import { helpConfig } from '../../../config/help'
import { clamp, mix, smoothStep } from '../math'

const { spinBase, spinShare, strength, slideFrom, slideFull, slideLeast } = helpConfig

/**
 * Gas that reaches the engine, 0 to 1. `treadSpeed` is how fast the rear tires turn, `speed` how fast the car goes,
 * and `rolling` how much of the help applies while the car gets going, 0 to 1.
 */
export function helpWithGas(pedal: number, treadSpeed: number, speed: number, slideAngle: number, rolling: number, help: number): number {
  const allowed = spinBase + spinShare * speed
  const spinning = clamp((treadSpeed - speed - allowed) / allowed, 0, 1)
  const sideways = smoothStep(slideFrom, slideFull, Math.abs(slideAngle))
  const eased = Math.min(1 - spinning, mix(1, slideLeast, sideways))
  return pedal * mix(1, eased, Math.min(1, help * strength) * rolling)
}
