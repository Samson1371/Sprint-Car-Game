import type { UiAction } from '../../shared/view'

export interface Choice {
  element: HTMLElement
  /** Accept button, Enter, or a click. */
  accept?: () => void
  /** Left and right on this choice. Without it they move to the next choice instead. */
  adjust?: (direction: -1 | 1) => void
  /** Runs when a key or stick lands here, for choices that take effect straight away. */
  land?: () => void
}

/** A list of things on a screen, one of which is picked out. Works the same for mouse, keys and controller. */
export class Choices {
  private index = 0

  constructor(private readonly list: readonly Choice[], private readonly back: (() => void) | null) {
    list.forEach((choice, i) => {
      // Not pointerenter: that also fires when a screen opens under a mouse nobody is touching, and takes the choice off a controller.
      choice.element.addEventListener('pointermove', () => this.index !== i && this.pick(i))
      if (choice.accept) choice.element.addEventListener('click', choice.accept)
    })
    this.pick(0)
  }

  get elements(): readonly HTMLElement[] {
    return this.list.map((choice) => choice.element)
  }

  pick(index: number): void {
    this.index = index
    this.list.forEach((choice, i) => choice.element.classList.toggle('picked', i === index))
  }

  act(action: UiAction): void {
    const choice = this.list[this.index]
    if (action === 'back') this.back?.()
    else if (action === 'accept') choice?.accept?.()
    else if (choice?.adjust && (action === 'left' || action === 'right')) choice.adjust(action === 'left' ? -1 : 1)
    else if (this.list.length > 0) {
      const step = action === 'up' || action === 'left' ? -1 : 1
      const next = (this.index + step + this.list.length) % this.list.length
      this.pick(next)
      this.list[next]?.land?.()
    }
  }
}
