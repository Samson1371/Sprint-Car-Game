import { trackConfig } from '../../../config/track'
import type { SurfaceId } from '../../shared/race'
import { mix, smoothStep } from '../math'
import { createRandom } from '../random'
import { LAP_LENGTH } from './shape'

const { surfaces, dirt, roughness } = trackConfig

export interface Surface {
  id: SurfaceId
  /** Multiplies tire grip. */
  grip: number
  /** Stretches how far a tire slides before it grips best. */
  slip: number
  /** Share of the load that holds the car back. */
  drag: number
}

/** The dirt under a point this far out from the inside edge. Neighboring kinds blend over about a metre. */
export function surfaceAt(out: number, surface: Surface): Surface {
  if (out < surfaces.infieldBelow) return Object.assign(surface, dirt.infield, { id: 'infield' })
  const half = surfaces.blend / 2
  const slick = smoothStep(surfaces.slickFrom - half, surfaces.slickFrom + half, out)
  const loose = smoothStep(surfaces.looseFrom - half, surfaces.looseFrom + half, out)
  surface.id = loose > 0.5 ? 'loose' : slick > 0.5 ? 'slick' : 'tacky'
  surface.grip = mix(mix(dirt.tacky.grip, dirt.slick.grip, slick), dirt.loose.grip, loose)
  surface.slip = mix(mix(dirt.tacky.slip, dirt.slick.slip, slick), dirt.loose.slip, loose)
  surface.drag = mix(mix(dirt.tacky.drag, dirt.slick.drag, slick), dirt.loose.drag, loose)
  return surface
}

const WAVES = 4
/** Shortest wave along the track, in metres. Shorter than a tire's footprint would only be noise. */
const SHORTEST = 1.7

/** Small bumps and grippier patches, laid out by the seed. No two seeds feel quite the same under the car. */
export class Roughness {
  private readonly waves: { along: number; out: number; phase: number }[]

  constructor(seed: number) {
    const random = createRandom(seed)
    this.waves = Array.from({ length: WAVES }, (_, i) => ({
      // A whole number of waves fits the lap, so there is no step where it closes.
      along: (Math.round(LAP_LENGTH / (SHORTEST * (1 + i * 0.9 + random()))) * 2 * Math.PI) / LAP_LENGTH,
      out: 0.6 + random() * 1.6,
      phase: random() * 2 * Math.PI,
    }))
  }

  /** Metres above or below the clay, at most `roughness.bumps`. */
  bumpAt(along: number, out: number): number {
    let sum = 0
    for (const wave of this.waves) sum += Math.sin(along * wave.along + out * wave.out + wave.phase)
    return (sum / WAVES) * roughness.bumps
  }

  /** Multiplies grip. Patches are several car lengths long, so a driver can feel one. */
  gripAt(along: number, out: number): number {
    const lap = (2 * Math.PI) / LAP_LENGTH
    const short = Math.sin(along * lap * 23 + out * 0.3 + this.waves[0]!.phase)
    const long = Math.sin(along * lap * 9 + this.waves[1]!.phase)
    return 1 + roughness.patches * short * long
  }
}
