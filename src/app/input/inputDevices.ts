import type { InputFrame } from '../../shared/view'
import { GamepadInput } from './gamepadInput'
import { KeyboardInput } from './keyboardInput'
import { MouseInput } from './mouseInput'

/** Merges mouse, keyboard and controller, so the player can swap between them at any moment. */
export class InputDevices {
  private readonly keyboard = new KeyboardInput()
  private readonly mouse = new MouseInput()
  private readonly gamepad: GamepadInput
  // One object for the whole session, so reading input makes no garbage each frame.
  private readonly frame: InputFrame = { actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'mouse' }

  /** With `skipHeldPads`, a controller button already down at the start counts only after it is let go. */
  constructor(options: { skipHeldPads?: boolean } = {}) {
    this.gamepad = new GamepadInput(() => navigator.getGamepads(), options.skipHeldPads)
  }

  listen(target: Window, signal: AbortSignal): void {
    this.keyboard.listen(target, signal)
    this.mouse.listen(target, signal)
  }

  /** Forgets held directions, so they stop repeating until pressed again. */
  releaseHeld(): void {
    this.keyboard.releaseAll()
    this.gamepad.releaseHeld()
  }

  /** Everything the player did since the last call. */
  read(dt: number): Readonly<InputFrame> {
    const { frame } = this
    frame.actions.length = 0
    frame.orbitX = 0
    frame.orbitY = 0
    frame.zoom = 0
    if (this.mouse.collect(frame)) frame.device = 'mouse'
    if (this.keyboard.collect(frame, dt)) frame.device = 'keyboard'
    if (this.gamepad.collect(frame, dt)) frame.device = 'gamepad'
    return frame
  }
}
