import type { HeldKeys } from '../../core'
import { el } from '../panels/elements'
import type { RaceCommand } from './raceKeys'
import './touchControls.css'

type DriveKey = keyof HeldKeys

/** Where the choice of sides is kept. */
const SIDES_KEY = 'sprint-car-touch-sides'
/** How far a finger may stray from its button and still hold it, as a share of the button's width. */
const SLIP = 0.6
/** The gas is a pedal, not a switch. A thumb starts it here, 0 to 1, wherever it lands on the button. */
const FIRST_GAS = 0.25
/** The least a thumb can hold it at. */
const LEAST_GAS = 0.08
/** Pixels a thumb slides up from where it landed to floor it. Sliding back down eases off. */
const PEDAL_TRAVEL = 100

const DRIVE_BUTTONS: Readonly<Record<DriveKey, string>> = { left: '◀', right: '▶', brake: 'Brake', gas: 'Gas' }
const COMMAND_BUTTONS: readonly (readonly [command: RaceCommand, label: string])[] = [
  ['pause', 'Pause'],
  ['camera', 'Camera'],
  ['reset', 'Reset'],
  ['stagePush', 'Push'],
]

/** On-screen buttons for driving on a phone or tablet. They act like the driving keys, so steering ramps the same way. */
export class TouchControls {
  readonly element: HTMLElement
  /** True once this looks like a device that is played by touch. */
  enabled = false
  /** 0 to 1, how far the gas is pressed, and where on the screen the thumb started it. */
  gas = 0
  private gasFrom: { finger: number; y: number } | null = null
  /** Which driving button each finger is on. */
  private readonly fingers = new Map<number, DriveKey>()
  private readonly pressed: RaceCommand[] = []
  private readonly drive = new Map<DriveKey, HTMLElement>()
  /** Gas and brake under the left thumb and steering under the right, or the other way around. */
  private pedalsLeft = true

  constructor() {
    const driveButton = (key: DriveKey): HTMLElement => {
      const button = el('div', `touch-button touch-${key}`, DRIVE_BUTTONS[key])
      button.setAttribute('data-drive', key)
      this.drive.set(key, button)
      return button
    }
    const commands = COMMAND_BUTTONS.map(([command, label]) => {
      const button = el('div', 'touch-button touch-command', label)
      button.setAttribute('data-command', command)
      return button
    })
    const swap = el('div', 'touch-button touch-command', 'Swap')
    swap.setAttribute('data-swap', 'sides')
    this.element = el(
      'div',
      'touch-controls',
      el('div', 'touch-steer', driveButton('left'), driveButton('right')),
      el('div', 'touch-commands', ...commands, swap),
      el('div', 'touch-pedals', driveButton('brake'), driveButton('gas')),
      el('p', 'touch-turn', 'Turn your phone sideways for a wider view'),
    )
    this.arrange()
  }

  listen(target: Window, signal: AbortSignal): void {
    const options = { capture: true, signal }
    if (target.matchMedia?.('(pointer: coarse)').matches) this.enabled = true
    // A browser that blocks storage still swaps, it just forgets.
    try {
      this.pedalsLeft = target.localStorage.getItem(SIDES_KEY) !== 'steering-left'
    } catch {}
    this.arrange()
    const under = (event: PointerEvent, attribute: string): string | null =>
      target.document.elementFromPoint(event.clientX, event.clientY)?.closest(`[${attribute}]`)?.getAttribute(attribute) ?? null
    // A finger can slide from one button to the next, so look at what is under it, not where it started.
    const follow = (event: PointerEvent): void => {
      const key = under(event, 'data-drive') as DriveKey | null
      const held = this.fingers.get(event.pointerId)
      if (key) this.fingers.set(event.pointerId, key)
      // A thumb that rolls just off its button is still on it. It lets go well clear of it.
      // A thumb pushing the pedal slides far past it, so the gas holds until the thumb lifts or rolls onto another button.
      else if (held && held !== 'gas' && !this.near(held, event)) this.fingers.delete(event.pointerId)
      this.pedal(event)
      this.light()
    }
    const lift = (event: PointerEvent): void => {
      this.fingers.delete(event.pointerId)
      this.pedal(event)
      this.light()
    }
    target.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch') this.enabled = true
      const command = under(event, 'data-command') as RaceCommand | null
      if (command) this.pressed.push(command)
      if (under(event, 'data-swap')) this.swap(target)
      else follow(event)
    }, options)
    target.addEventListener('pointermove', (event) => {
      if (event.buttons !== 0) follow(event)
    }, options)
    target.addEventListener('pointerup', lift, options)
    target.addEventListener('pointercancel', lift, options)
    target.addEventListener('blur', () => this.release(), { signal })
    this.element.addEventListener('contextmenu', (event) => event.preventDefault(), { signal })
  }

  /** Adds the buttons held now to `held`. The gas is not one: how far it is pressed is in `gas`. */
  addHeld(held: HeldKeys): void {
    for (const key of this.fingers.values()) if (key !== 'gas') held[key] = true
  }

  /** Moves the presses since the last call into `out`. */
  drain(out: RaceCommand[]): void {
    out.push(...this.pressed)
    this.pressed.length = 0
  }

  release(): void {
    this.fingers.clear()
    this.gasFrom = null
    this.gas = 0
    this.button('gas').setAttribute('style', '--gas: 0')
    this.light()
  }

  private pedal({ pointerId, clientY }: PointerEvent): void {
    if (this.fingers.get(pointerId) === 'gas') {
      if (this.gasFrom?.finger !== pointerId) this.gasFrom = { finger: pointerId, y: clientY }
      const slid = (this.gasFrom.y - clientY) / PEDAL_TRAVEL
      // Past the floor the start comes along, so sliding back eases off at once.
      if (slid > 1 - FIRST_GAS) this.gasFrom.y = clientY + (1 - FIRST_GAS) * PEDAL_TRAVEL
      this.gas = Math.min(1, Math.max(LEAST_GAS, FIRST_GAS + slid))
    } else if (this.gasFrom?.finger === pointerId) {
      this.gasFrom = null
      this.gas = 0
    } else return
    this.button('gas').setAttribute('style', `--gas: ${this.gas.toFixed(2)}`)
  }

  private button(key: DriveKey): HTMLElement {
    return this.drive.get(key)!
  }

  private near(key: DriveKey, { clientX, clientY }: PointerEvent): boolean {
    const box = this.drive.get(key)!.getBoundingClientRect()
    const slack = box.width * SLIP
    return clientX >= box.left - slack && clientX <= box.right + slack && clientY >= box.top - slack && clientY <= box.bottom + slack
  }

  private swap(target: Window): void {
    this.release()
    this.pedalsLeft = !this.pedalsLeft
    this.arrange()
    try {
      target.localStorage.setItem(SIDES_KEY, this.pedalsLeft ? 'pedals-left' : 'steering-left')
    } catch {}
  }

  private arrange(): void {
    this.element.setAttribute('data-pedals', this.pedalsLeft ? 'left' : 'right')
  }

  private light(): void {
    const down = new Set(this.fingers.values())
    for (const [key, button] of this.drive) button.setAttribute('data-down', String(down.has(key)))
  }
}
