import { controlsConfig } from '../../config/controls'
import type { HeldKeys } from './controls'
import { clamp, mix, smoothStep } from './math'

const { steerIn, pressStart, pressFull, rawSteerIn, rawPressStart, rawPressFull, rawSteerOut, steerOut, catching, gasOn, gasOff, brakeOn, brakeOff } = controlsConfig.keys

function approach(from: number, to: number, most: number): number {
  return Math.abs(to - from) <= most ? to : from + Math.sign(to - from) * most
}

/** What the car is doing while the keys are held. */
export interface KeyMotion {
  /** Metres a second. */
  speed: number
  /** Radians. Positive: nose to the left of where the car goes. */
  slide: number
  /** Steering help, 0 to 1. Defaults to assisted (0.8) when omitted. */
  help?: number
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
  private steeringRate(wanted: number, { speed, slide, help = 0.8 }: Readonly<KeyMotion>): number {
    const releasing = wanted === 0
    const comingBack = releasing || wanted * this.steer < 0
    const assistedShare = smoothStep(0, 0.4, help)
    const fast = clamp((speed - steerIn.slowAt) / (steerIn.fastAt - steerIn.slowAt), 0, 1)
    const assistedBuild = mix(steerIn.slow, steerIn.fast, fast) * mix(mix(pressStart.slow, pressStart.fast, fast), 1, clamp(this.heldFor / pressFull, 0, 1))
    const rawFast = clamp((speed - rawSteerIn.slowAt) / (rawSteerIn.fastAt - rawSteerIn.slowAt), 0, 1)
    const rawBuild = mix(rawSteerIn.slow, rawSteerIn.fast, rawFast) * mix(mix(rawPressStart.slow, rawPressStart.fast, rawFast), 1, clamp(this.heldFor / rawPressFull, 0, 1))
    const returnRate = releasing ? mix(rawSteerOut, steerOut, assistedShare) : steerOut
    const usual = comingBack ? returnRate : mix(rawBuild, assistedBuild, assistedShare)
    // Measured by the way the steering moves, so back to center and on past it is one quick catch.
    // At low help, simply letting go of a turn unwinds smoothly instead of slamming straight at catching.steerOut.
    const against = smoothStep(catching.slideFrom, catching.slideFull, -Math.sign(wanted - this.steer) * slide)
    const catchShare = releasing ? assistedShare : 1
    const intoSlide = against * smoothStep(catching.speedFrom, catching.speedFull, speed) * catchShare
    return mix(usual, comingBack ? catching.steerOut : catching.steerIn, intoSlide)
  }
}
