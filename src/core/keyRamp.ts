import { controlsConfig } from '../../config/controls'
import type { HeldKeys } from './controls'

const { steerIn, steerOut, gasOn, gasOff, brakeOn, brakeOff } = controlsConfig.keys

function approach(from: number, to: number, most: number): number {
  return Math.abs(to - from) <= most ? to : from + Math.sign(to - from) * most
}

/** Turns keys that are only up or down into steering and pedals that move at a human speed. */
export class KeyRamp {
  steer = 0
  gas = 0
  brake = 0

  /** `steeringSpeed` is the F2 slider. A key's own ramp is slower than the wheels, so the slider has to move it too. */
  step(keys: Readonly<HeldKeys>, steeringSpeed: number, dt: number): void {
    const wanted = Number(keys.left) - Number(keys.right)
    const comingBack = wanted === 0 || wanted * this.steer < 0
    this.steer = approach(this.steer, wanted, (comingBack ? steerOut : steerIn) * steeringSpeed * dt)
    this.gas = approach(this.gas, Number(keys.gas), (keys.gas ? gasOn : gasOff) * dt)
    this.brake = approach(this.brake, Number(keys.brake), (keys.brake ? brakeOn : brakeOff) * dt)
  }

  reset(): void {
    this.steer = 0
    this.gas = 0
    this.brake = 0
  }
}
