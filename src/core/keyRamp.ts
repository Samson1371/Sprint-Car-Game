import { controlsConfig } from '../../config/controls'
import type { HeldKeys } from './controls'
import { clamp, mix, smoothStep } from './math'

const { steerIn, pressStart, pressFull, steerOut, catching, gasOn, gasOff, brakeOn, brakeOff } = controlsConfig.keys

function approach(from: number, to: number, most: number): number {
  return Math.abs(to - from) <= most ? to : from + Math.sign(to - from) * most
}

/** What the car is doing while the keys are held. */
export interface KeyMotion {
  /** Metres a second. */
  speed: number
  /** Radians. Positive: nose to the left of where the car goes. */
  slide: number
}

const STANDING: Readonly<KeyMotion> = { speed: 0, slide: 0 }

/** Turns keys that are only up or down into steering and pedals that move at a human speed. */
export class KeyRamp {
  steer = 0
  gas = 0
  brake = 0
  /** The way the steering keys point, and for how many seconds they have. */
  private way = 0
  private heldFor = 0

  /** `steeringSpeed` is the F2 slider. A key's own ramp is slower than the wheels, so the slider has to move it too. */
  step(keys: Readonly<HeldKeys>, steeringSpeed: number, dt: number, motion: Readonly<KeyMotion> = STANDING): void {
    const wanted = Number(keys.left) - Number(keys.right)
    this.heldFor = wanted === this.way ? this.heldFor + dt : dt
    this.way = wanted
    this.steer = approach(this.steer, wanted, this.steeringRate(wanted, motion) * steeringSpeed * dt)
    this.gas = approach(this.gas, Number(keys.gas), (keys.gas ? gasOn : gasOff) * dt)
    this.brake = approach(this.brake, Number(keys.brake), (keys.brake ? brakeOn : brakeOff) * dt)
  }

  reset(): void {
    this.steer = 0
    this.gas = 0
    this.brake = 0
    this.way = 0
    this.heldFor = 0
  }

  /** Share of full steering a second. */
  private steeringRate(wanted: number, { speed, slide }: Readonly<KeyMotion>): number {
    const comingBack = wanted === 0 || wanted * this.steer < 0
    const fast = clamp((speed - steerIn.slowAt) / (steerIn.fastAt - steerIn.slowAt), 0, 1)
    const building = mix(steerIn.slow, steerIn.fast, fast)
    const press = mix(mix(pressStart.slow, pressStart.fast, fast), 1, clamp(this.heldFor / pressFull, 0, 1))
    const usual = comingBack ? steerOut : building * press
    // Measured by the way the steering moves, so back to center and on past it is one quick catch.
    const against = smoothStep(catching.slideFrom, catching.slideFull, -Math.sign(wanted - this.steer) * slide)
    const intoSlide = against * smoothStep(catching.speedFrom, catching.speedFull, speed)
    return mix(usual, comingBack ? catching.steerOut : catching.steerIn, intoSlide)
  }
}
