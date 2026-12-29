import { inputConfig } from '../../../config/input'
import type { DriverInput } from '../../core'
import { applyDeadZone, type Pad } from './gamepadInput'
import type { RaceCommand } from './raceKeys'

// Button and axis numbers from the W3C "standard" gamepad layout.
const COMMAND_BUTTONS: readonly (readonly [button: number, command: RaceCommand])[] = [
  [9, 'pause'],
  [3, 'camera'],
  [2, 'reset'],
  [4, 'tearOff'],
  [0, 'enterTrailer'],
  [8, 'stagePush'],
]
const LEFT_TRIGGER = 6
const RIGHT_TRIGGER = 7
const LEFT_STICK_X = 0

/** The controller while driving: left stick steers, right trigger is gas, left trigger is brake. */
export class RacePad {
  private readonly held = new Set<RaceCommand>()

  constructor(private readonly readPads: () => readonly (Pad | null)[]) {}

  /** Fills in the analog controls and adds new button presses to `commands`. Reads every pad as if they were one. */
  read(input: DriverInput, commands: RaceCommand[]): void {
    const { stickDeadZone, triggerDeadZone } = inputConfig.gamepad
    let right = 0
    input.gas = 0
    input.brake = 0
    const heldNow = new Set<RaceCommand>()
    for (const pad of this.readPads()) {
      if (!pad?.connected || pad.mapping !== 'standard') continue
      right += applyDeadZone(pad.axes[LEFT_STICK_X] ?? 0, stickDeadZone)
      input.gas = Math.max(input.gas, applyDeadZone(pad.buttons[RIGHT_TRIGGER]?.value ?? 0, triggerDeadZone))
      input.brake = Math.max(input.brake, applyDeadZone(pad.buttons[LEFT_TRIGGER]?.value ?? 0, triggerDeadZone))
      for (const [button, command] of COMMAND_BUTTONS) if (pad.buttons[button]?.pressed) heldNow.add(command)
    }
    // The stick is positive to the right, and the simulation steers positive to the left.
    input.steer = right === 0 ? 0 : -Math.min(1, Math.max(-1, right))
    for (const command of heldNow) if (!this.held.has(command)) commands.push(command)
    this.held.clear()
    for (const command of heldNow) this.held.add(command)
  }
}
