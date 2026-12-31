import { carConfig } from '../../../config/car'
import type { Surface } from '../track/surface'

const { relaxation, rub, ratedLoad, loadLoss, mostSlip } = carConfig.tires

/** How one tire holds, before the dirt it is on. */
export interface TireSpec {
  grip: number
  /** Slip where it holds best: metres rubbed for each metre rolled. */
  peakAlong: number
  peakAcross: number
  /** Share of peak grip left far past the peak. */
  slidingShare: number
}

/**
 * One tire's grip on the ground. The tread is treated as a spring that winds up as the tire rubs and lets go
 * as it rolls. That gives an ordinary slip curve at speed, holds a parked car on a slope, and never divides by zero.
 */
export class Tire {
  /** How far the tread is wound up, in metres. */
  private windAlong = 0
  private windAcross = 0
  /** Newtons on the car, along the wheel and to its left. */
  forceAlong = 0
  forceAcross = 0

  reset(): void {
    this.windAlong = 0
    this.windAcross = 0
    this.forceAlong = 0
    this.forceAcross = 0
  }

  /**
   * `rubAlong` and `rubAcross` are how fast the bottom of the tire moves over the ground, forward and to the left.
   * `roll` is how fast tread passes through the contact patch, metres a second.
   * `slidingShare` is the part of peak grip left far past the peak.
   */
  step(spec: Readonly<TireSpec>, surface: Readonly<Surface>, grip: number, slidingShare: number, load: number, rubAlong: number, rubAcross: number, roll: number, dt: number, groundSpeed = roll): void {
    if (load <= 0) {
      this.reset()
      return
    }
    // Solved for the end of the step, so a fast wheel can't overshoot.
    // Under heavy wheelspin, lateral slip still relaxes near ground speed rather than spinning-tread speed.
    const rollAcross = Math.min(roll, Math.max(groundSpeed * 2, groundSpeed + 8))
    const letGoAlong = 1 + (roll / relaxation) * dt
    const letGoAcross = 1 + (rollAcross / relaxation) * dt
    this.windAlong = (this.windAlong + rubAlong * dt) / letGoAlong
    this.windAcross = (this.windAcross + rubAcross * dt) / letGoAcross

    const bestAlong = spec.peakAlong * surface.slip * relaxation
    const bestAcross = spec.peakAcross * surface.slip * relaxation
    let along = this.windAlong / bestAlong
    let across = this.windAcross / bestAcross
    let slip = Math.hypot(along, across)
    if (slip > mostSlip) {
      const share = mostSlip / slip
      this.windAlong *= share
      this.windAcross *= share
      along *= share
      across *= share
      slip = mostSlip
    }

    // Tires hold a smaller share of the load as it climbs, which is what makes load transfer matter.
    const mostForce = load * spec.grip * surface.grip * grip * Math.max(0.5, 1 - loadLoss * (load / ratedLoad - 1))
    const shareAlong = slip > 1e-9 ? (mostForce * gripCurve(slip, slidingShare)) / slip : 0
    // On dirt, throttle wheelspin (along < 0) digs a groove rather than erasing side bite like ice,
    // while hard braking lockup (along > 0) still breaks the rear loose.
    const alongForLat = Math.max(-1.35, along)
    const slipLat = Math.hypot(alongForLat, across)
    const shareAcross = slipLat > 1e-9 ? (mostForce * gripCurve(slipLat, slidingShare)) / slipLat : 0
    const rubScale = rub * fadeOut(roll)
    let fx = -along * shareAlong - rubScale * rubAlong
    let fz = -across * shareAcross - rubScale * rubAcross
    const total = Math.hypot(fx, fz)
    if (total > mostForce) {
      const limit = mostForce / total
      fx *= limit
      fz *= limit
    }
    this.forceAlong = fx
    this.forceAcross = fz
  }
}

/** Only a nearly stopped tire needs the extra rub. A rolling one settles by itself. */
function fadeOut(roll: number): number {
  return Math.max(0, 1 - roll / 3)
}

/** Share of peak grip at a slip of 1 = the peak. Climbs quickly, then falls off gently toward `slidingShare`. */
export function gripCurve(slip: number, slidingShare: number): number {
  const curve = (2 * slip) / (1 + slip * slip)
  return slip <= 1 ? curve : slidingShare + (1 - slidingShare) * curve
}
