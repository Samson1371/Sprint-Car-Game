import { carConfig } from '../../../config/car'
import { clamp, readCurve } from '../math'

const { ratio, torque, engineBrake, idleRpm, throttleLag, pedalCurve } = carConfig.driveline
const RPM_PER_RADIAN = 30 / Math.PI

/** The engine, bolted straight to the rear axle through one fixed ratio. No clutch, no gears. */
export class Engine {
  /** Gas that has reached the engine, 0 to 1. */
  gas = 0

  reset(): void {
    this.gas = 0
  }

  /** Follows the pedal. `bite` above 1 makes the first touch of gas count for more. */
  followPedal(pedal: number, bite: number, dt: number): void {
    const wanted = pedal ** (pedalCurve / bite)
    this.gas += (wanted - this.gas) * Math.min(1, dt / throttleLag)
    if (this.gas < 1e-4) this.gas = 0
  }

  /** Newton metres on the axle. `holdBack` multiplies how hard the closed engine slows it. */
  axleTorque(axleSpeed: number, holdBack: number): number {
    const rpm = Math.abs(axleSpeed) * ratio * RPM_PER_RADIAN
    const pull = readCurve(torque, rpm) * this.gas
    const drag = readCurve(engineBrake, rpm) * (1 - this.gas) * holdBack
    // Eased in from a standstill, or the drag would flip direction every step around zero.
    return (pull - drag * clamp(axleSpeed / 2, -1, 1)) * ratio
  }

  /** What the driver would hear. The real engine stops with the axle; ours idles, so it is running when you choose Drive. */
  rpm(axleSpeed: number): number {
    return Math.max(idleRpm + this.gas * 900, Math.abs(axleSpeed) * ratio * RPM_PER_RADIAN)
  }
}

/** Slows a turning axle with a brake that can stop it but never turn it the other way. */
export function brakeAxle(speed: number, torqueOnBrake: number, inertia: number, dt: number): number {
  const most = (torqueOnBrake / inertia) * dt
  return Math.abs(speed) <= most ? 0 : speed - Math.sign(speed) * most
}
