import { helpConfig } from '../../../config/help'
import { smoothStep } from '../math'

const { followFrom, spinBelow, letGo, heldSteer, heldGas, otherWay } = helpConfig

/**
 * How much of the slide-catching help applies. Normally all of it. A real sprint car spins if you boot it with the
 * wheel turned while it is slow, so a driver who does that and keeps doing it gets their spin, however fast the car
 * is going by then. Letting go of either one brings the help straight back.
 */
export class SlideCatch {
  private held = false
  private share = 1

  reset(): void {
    this.held = false
    this.share = 1
  }

  /** Returns the share for this step, 0 to 1. `steer` is -1 to 1, `slide` in radians, `forward` in metres a second. */
  step({ steer, gas }: { steer: number; gas: number }, slide: number, forward: number, dt: number): number {
    const steeringOut = slide * Math.sign(steer) < -otherWay
    const booting = Math.abs(steer) > heldSteer && gas > heldGas && !steeringOut
    this.held = booting && (this.held || forward < spinBelow)
    this.share = this.held ? Math.max(0, this.share - letGo * dt) : 1
    return this.share * smoothStep(0, followFrom, forward)
  }
}
