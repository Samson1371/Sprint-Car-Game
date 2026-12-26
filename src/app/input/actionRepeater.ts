import { inputConfig } from '../../../config/input'
import type { UiAction } from '../../shared/view'

const REPEATING: ReadonlySet<UiAction> = new Set(['up', 'down', 'left', 'right'])

/** Turns presses into one-shot actions, and repeats a direction while it is held. */
export class ActionRepeater {
  private readonly pending: UiAction[] = []
  private readonly secondsToRepeat = new Map<UiAction, number>()

  /** Queued right away, so a tap shorter than one frame still counts. */
  press(action: UiAction): void {
    this.pending.push(action)
    if (REPEATING.has(action)) this.secondsToRepeat.set(action, inputConfig.repeat.delay)
  }

  release(action: UiAction): void {
    this.secondsToRepeat.delete(action)
  }

  releaseAll(): void {
    this.secondsToRepeat.clear()
  }

  /** Moves everything due this frame into `out`. Returns true if there was anything. */
  drain(dt: number, out: UiAction[]): boolean {
    const countBefore = out.length
    for (const [action, seconds] of this.secondsToRepeat) {
      const left = seconds - dt
      if (left > 0) {
        this.secondsToRepeat.set(action, left)
      } else {
        out.push(action)
        // Restarting the full wait means a slow frame gives one repeat, not a burst.
        this.secondsToRepeat.set(action, inputConfig.repeat.interval)
      }
    }
    out.push(...this.pending)
    this.pending.length = 0
    return out.length > countBefore
  }
}
