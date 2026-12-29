import { inputConfig } from '../../../config/input'
import type { InputFrame, UiAction } from '../../shared/view'
import { ActionRepeater } from './actionRepeater'

// Keyed by position on the keyboard, so WASD stays in place on other layouts.
const ACTION_KEYS: Readonly<Record<string, UiAction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'accept',
  NumpadEnter: 'accept',
  Space: 'accept',
  Escape: 'back',
  Backspace: 'back',
}

const MOTION_KEYS: Readonly<Record<string, { axis: 'orbitX' | 'orbitY' | 'zoom'; sign: 1 | -1 }>> = {
  KeyA: { axis: 'orbitX', sign: -1 },
  KeyD: { axis: 'orbitX', sign: 1 },
  KeyW: { axis: 'orbitY', sign: -1 },
  KeyS: { axis: 'orbitY', sign: 1 },
  KeyE: { axis: 'zoom', sign: 1 },
  Equal: { axis: 'zoom', sign: 1 },
  NumpadAdd: { axis: 'zoom', sign: 1 },
  KeyQ: { axis: 'zoom', sign: -1 },
  Minus: { axis: 'zoom', sign: -1 },
  NumpadSubtract: { axis: 'zoom', sign: -1 },
}

type Key = Pick<KeyboardEvent, 'code' | 'repeat' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>

function actionFor(key: Key): UiAction | undefined {
  // Tab would otherwise move the browser's own focus away from the item the view highlights.
  if (key.code === 'Tab') return key.shiftKey ? 'up' : 'down'
  return ACTION_KEYS[key.code]
}

export class KeyboardInput {
  private readonly repeater = new ActionRepeater()
  private readonly heldActions = new Map<string, UiAction>()
  private readonly heldMotion = new Set<string>()

  listen(target: Window, signal: AbortSignal): void {
    const options = { capture: true, signal }
    // Cancelling the browser's response stops a focused button from also being clicked.
    target.addEventListener('keydown', (event) => {
      // The tuning panel uses ordinary browser focus and controls, not the game's menu navigation.
      if (inTuningPanel(event.target) || (event.code === 'Tab' && target.document.querySelector?.('.tuning'))) return
      if (this.keyDown(event)) event.preventDefault()
    }, options)
    target.addEventListener('keyup', (event) => {
      const used = this.keyUp(event)
      if (used && !inTuningPanel(event.target) && !(event.code === 'Tab' && target.document.querySelector?.('.tuning'))) event.preventDefault()
    }, options)
    target.addEventListener('focusin', (event) => {
      if (inTuningPanel(event.target)) {
        this.releaseAll()
        this.repeater.drain(0, [])
      }
    }, options)
    // Keys let go in another window never send a keyup here. Not in capture mode: that
    // would also catch a button inside the page losing focus.
    target.addEventListener('blur', () => this.releaseAll(), { signal })
  }

  /** Returns true if the game uses this key. */
  keyDown(key: Key): boolean {
    // Leave browser shortcuts such as Ctrl+R and Ctrl+Minus alone.
    if (key.ctrlKey || key.altKey || key.metaKey) return false
    if (MOTION_KEYS[key.code]) {
      this.heldMotion.add(key.code)
      return true
    }
    const action = actionFor(key)
    if (!action) return false
    if (!key.repeat) {
      this.heldActions.set(key.code, action)
      this.repeater.press(action)
    }
    return true
  }

  /** Returns true if the game was using this key. */
  keyUp(key: Pick<KeyboardEvent, 'code'>): boolean {
    const action = this.heldActions.get(key.code)
    if (action) {
      this.heldActions.delete(key.code)
      this.repeater.release(action)
      return true
    }
    return this.heldMotion.delete(key.code)
  }

  releaseAll(): void {
    this.heldActions.clear()
    this.heldMotion.clear()
    this.repeater.releaseAll()
  }

  /** Adds this frame's input. Returns true if the keyboard was used. */
  collect(frame: InputFrame, dt: number): boolean {
    const acted = this.repeater.drain(dt, frame.actions)
    for (const code of this.heldMotion) {
      const motion = MOTION_KEYS[code]
      if (!motion) continue
      const speed = motion.axis === 'zoom' ? inputConfig.keyboard.zoomSpeed : inputConfig.keyboard.orbitSpeed
      frame[motion.axis] += motion.sign * speed * dt
    }
    return acted || this.heldMotion.size > 0
  }
}

/** Only the tuning panel opts into native keyboard interaction; the game menus keep their own controls. */
export function inTuningPanel(target: EventTarget | null): boolean {
  return typeof (target as Element | null)?.closest === 'function' && !!(target as Element).closest('.tuning')
}
