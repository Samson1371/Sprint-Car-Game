import type { HeldKeys } from '../../core'
import { inTuningPanel } from './keyboardInput'

/** What the app itself does with a press while the player drives. */
export type RaceCommand = 'pause' | 'camera' | 'reset' | 'tuning' | 'testLap' | 'tearOff' | 'enterTrailer' | 'stagePush'

type DriveKey = keyof HeldKeys

// Keyed by position on the keyboard, so WASD stays in place on other layouts.
const DRIVE_KEYS: Readonly<Record<string, DriveKey>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'gas',
  KeyW: 'gas',
  ArrowDown: 'brake',
  KeyS: 'brake',
  Space: 'brake',
}

const COMMAND_KEYS: Readonly<Record<string, RaceCommand>> = {
  Escape: 'pause',
  KeyC: 'camera',
  KeyR: 'reset',
  KeyT: 'tearOff',
  KeyE: 'enterTrailer',
  KeyP: 'stagePush',
  F2: 'tuning',
  F8: 'testLap',
}

type Key = Pick<KeyboardEvent, 'code' | 'repeat' | 'ctrlKey' | 'altKey' | 'metaKey'>

/** The keyboard while driving. It listens on every screen, so a key already down when Drive is chosen works at once. */
export class RaceKeys {
  private readonly down = new Set<string>()
  private readonly pressed: RaceCommand[] = []

  listen(target: Window, signal: AbortSignal): void {
    const options = { capture: true, signal }
    target.addEventListener('keydown', (event) => {
      // F2 closes the panel and Escape still pauses. All other keys belong to its controls.
      if (inTuningPanel(event.target) && event.code !== 'F2' && event.code !== 'Escape') return
      if (this.keyDown(event)) event.preventDefault()
    }, options)
    target.addEventListener('keyup', (event) => this.keyUp(event), options)
    target.addEventListener('focusin', (event) => {
      if (inTuningPanel(event.target)) {
        this.down.clear()
        this.pressed.length = 0
      }
    }, options)
    // Keys let go in another window or while the tab is hidden never send a keyup here.
    target.addEventListener('blur', () => this.down.clear(), { signal })
    target.document?.addEventListener?.('visibilitychange', () => { if (target.document.hidden) this.down.clear() }, { signal })
  }

  /** Returns true if the game uses this key. */
  keyDown(key: Key): boolean {
    // Leave browser shortcuts such as Ctrl+R and Ctrl+C alone.
    if (key.ctrlKey || key.altKey || key.metaKey) return false
    if (DRIVE_KEYS[key.code]) {
      this.down.add(key.code)
      return true
    }
    const command = COMMAND_KEYS[key.code]
    if (!command) return false
    if (!key.repeat) this.pressed.push(command)
    return true
  }

  keyUp(key: Pick<KeyboardEvent, 'code'>): void {
    this.down.delete(key.code)
  }

  readHeld(held: HeldKeys): void {
    held.left = held.right = held.gas = held.brake = false
    for (const code of this.down) held[DRIVE_KEYS[code]!] = true
  }

  /** Moves the presses since the last call into `out`. */
  drain(out: RaceCommand[]): void {
    out.push(...this.pressed)
    this.pressed.length = 0
  }
}
