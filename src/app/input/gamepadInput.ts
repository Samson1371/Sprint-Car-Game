import { inputConfig } from '../../../config/input'
import type { InputFrame, UiAction } from '../../shared/view'
import { ActionRepeater } from './actionRepeater'

type Direction = 'up' | 'down' | 'left' | 'right'

/** The parts of the browser's Gamepad this file reads. */
export interface Pad {
  readonly connected: boolean
  readonly mapping: string
  readonly axes: readonly number[]
  readonly buttons: readonly Pick<GamepadButton, 'pressed' | 'value'>[]
}

// Button and axis numbers from the W3C "standard" gamepad layout.
const ACTION_BUTTONS: readonly (readonly [button: number, action: UiAction])[] = [
  [0, 'accept'],
  [1, 'back'],
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
]
const LEFT_TRIGGER = 6
const RIGHT_TRIGGER = 7
const LEFT_STICK_X = 0
const LEFT_STICK_Y = 1
const RIGHT_STICK_X = 2
const RIGHT_STICK_Y = 3
const ACTIONS: readonly UiAction[] = ['up', 'down', 'left', 'right', 'accept', 'back']

/** Ignores travel inside the dead zone, then ramps from 0 so there is no jump at its edge. */
export function applyDeadZone(value: number, deadZone: number): number {
  const travel = Math.min(1, Math.abs(value))
  if (travel <= deadZone) return 0
  return (Math.sign(value) * (travel - deadZone)) / (1 - deadZone)
}

/** The one direction a stick points in, so a diagonal push doesn't move two ways at once. */
export function stickDirection(x: number, y: number, current: Direction | null): Direction | null {
  const travel = { up: -y, down: y, left: -x, right: x }
  if (current && travel[current] > inputConfig.gamepad.navigateRelease) return current
  if (Math.max(Math.abs(x), Math.abs(y)) < inputConfig.gamepad.navigatePress) return null
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left'
  return y > 0 ? 'down' : 'up'
}

/** Reads every connected controller as if they were one. */
export class GamepadInput {
  private readonly repeater = new ActionRepeater()
  private readonly held = new Set<UiAction>()
  private readonly heldNow = new Set<UiAction>()
  private stick: Direction | null = null

  /** Which pads have been seen with no button down. Only used with `skipHeldPads`. */
  private readonly restedPads = new Set<number>()

  /**
   * Reads the pads fresh each frame: the browser's connect event can't be relied on.
   * With `skipHeldPads`, a pad that shows up with a button already down counts only once it is let go.
   */
  constructor(
    private readonly readPads: () => readonly (Pad | null)[],
    private readonly skipHeldPads = false,
  ) {}

  /** Adds this frame's input. Returns true if a controller was used. */
  collect(frame: InputFrame, dt: number): boolean {
    const { stickDeadZone, triggerDeadZone, orbitSpeed, zoomSpeed } = inputConfig.gamepad
    let navigateX = 0
    let navigateY = 0
    let orbitX = 0
    let orbitY = 0
    let zoom = 0
    this.heldNow.clear()

    const pads = this.readPads()
    for (let index = 0; index < pads.length; index++) {
      const pad = pads[index]
      // Other layouts number their buttons differently, so guessing would press the wrong thing.
      if (!pad?.connected || pad.mapping !== 'standard') {
        this.restedPads.delete(index)
        continue
      }
      if (this.skipHeldPads && !this.hasRested(index, pad)) continue
      for (const [button, action] of ACTION_BUTTONS) {
        if (pad.buttons[button]?.pressed) this.heldNow.add(action)
      }
      navigateX += pad.axes[LEFT_STICK_X] ?? 0
      navigateY += pad.axes[LEFT_STICK_Y] ?? 0
      orbitX += applyDeadZone(pad.axes[RIGHT_STICK_X] ?? 0, stickDeadZone)
      orbitY += applyDeadZone(pad.axes[RIGHT_STICK_Y] ?? 0, stickDeadZone)
      zoom += applyDeadZone(pad.buttons[RIGHT_TRIGGER]?.value ?? 0, triggerDeadZone)
      zoom -= applyDeadZone(pad.buttons[LEFT_TRIGGER]?.value ?? 0, triggerDeadZone)
    }

    this.stick = stickDirection(navigateX, navigateY, this.stick)
    if (this.stick) this.heldNow.add(this.stick)
    this.updateHeldActions()

    frame.orbitX += orbitX * orbitSpeed * dt
    frame.orbitY += orbitY * orbitSpeed * dt
    frame.zoom += zoom * zoomSpeed * dt
    const acted = this.repeater.drain(dt, frame.actions)
    return acted || orbitX !== 0 || orbitY !== 0 || zoom !== 0
  }

  /** Stops held directions repeating. Each has to be let go before it counts again. */
  releaseHeld(): void {
    this.repeater.releaseAll()
  }

  private hasRested(index: number, pad: Pad): boolean {
    if (!this.restedPads.has(index) && !ACTION_BUTTONS.some(([button]) => pad.buttons[button]?.pressed)) {
      this.restedPads.add(index)
    }
    return this.restedPads.has(index)
  }

  private updateHeldActions(): void {
    for (const action of ACTIONS) {
      const isHeld = this.heldNow.has(action)
      if (isHeld === this.held.has(action)) continue
      if (isHeld) {
        this.held.add(action)
        this.repeater.press(action)
      } else {
        this.held.delete(action)
        this.repeater.release(action)
      }
    }
  }
}
