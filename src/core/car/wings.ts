import { carConfig } from '../../../config/car'

const { airDensity, top, front, bodyDrag } = carConfig.wings

/** Newtons in car directions: how hard a wing pushes left, down and back. */
export interface WingForce {
  left: number
  down: number
  back: number
}

/** `forward` and `left` are the car's speed through the air in its own directions. */
export function wingForce(wing: typeof top | typeof front, forward: number, left: number, grip: number, out: WingForce): WingForce {
  const pressure = 0.5 * airDensity
  const speed = Math.hypot(forward, left)
  // Only air that meets the front edge makes downforce, so a sideways car loses some and a backward one all of it.
  const headOn = Math.max(0, forward)
  const cross = speed > 1e-4 ? left / speed : 0
  // Tall left board + low right board: left slides (cross < 0) get clean air over the foil and full side bite;
  // right slides (cross > 0) blanket the top skin behind the tall left board, cutting downforce and side bite.
  const blanketing = cross > 0 ? Math.min(1, cross * 2) : 0
  const downScale = 1 - wing.asymmetry.rightDownLoss * blanketing
  const sideScale = 1 - wing.asymmetry.rightSideLoss * blanketing
  out.down = pressure * wing.down * grip * downScale * headOn * headOn
  out.back = pressure * wing.drag * forward * speed
  out.left = -pressure * wing.side * grip * sideScale * left * speed
  return out
}

/** Newtons of drag on the rest of the car, for each metre a second it moves. */
export function dragPerSpeed(speed: number): number {
  return 0.5 * airDensity * bodyDrag * speed
}

export const topWing = top
export const frontWing = front
