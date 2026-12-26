import { helpConfig } from '../../../config/help'
import { smoothStep } from '../math'

const { followFrom, spinBelow, jab, letGo, heldSteer, heldGas, otherWay } = helpConfig

/**
 * How much of the slide-catching help applies. Normally all of it. A real sprint car spins if you boot it with the
 * wheel turned while it is slow, so a driver who does that and keeps doing it gets their spin, however fast the car
 * is going by then. Letting go of either one brings the help straight back.
 */
export class SlideCatch {
  /** Seconds since the driver booted it. 0 when they are not. */
  private heldFor = 0

  reset(): void {
    this.heldFor = 0
  }

  /** Returns the share for this step, 0 to 1. `steer` is -1 to 1, `slide` in radians, `forward` in metres a second. */
  step({ steer, gas }: { steer: number; gas: number }, slide: number, forward: number, dt: number): number {
    const steeringOut = slide * Math.sign(steer) < -otherWay
    const booting = Math.abs(steer) > heldSteer && gas > heldGas && !steeringOut
    this.heldFor = booting && (this.heldFor > 0 || forward < spinBelow) ? this.heldFor + dt : 0
    return (1 - smoothStep(jab, jab + letGo, this.heldFor)) * smoothStep(0, followFrom, forward)
  }
}
