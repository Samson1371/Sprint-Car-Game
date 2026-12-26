import type { AppState, InputFrame, Intent, ScreenId } from '../../shared/view'
import { el } from './dom'
import { garageScreen, menuScreen, type Screen, settingsScreen, trackScreen } from './screens'
import './overlay.css'

/** Everything drawn over the 3D picture: menu, garage plates, camera plates, settings, and the loading card. */
export class Overlay {
  private readonly root = el('div', 'overlay')
  private readonly visor = el('div', 'visor')
  private readonly busy = el('div', 'busy', 'Loading')
  private readonly screens: Readonly<Record<ScreenId, Screen>>
  private shown: ScreenId | null = null
  private lastState: Readonly<AppState> | null = null
  private lastDevice: InputFrame['device'] | null = null

  constructor(host: HTMLElement, buildId: string, send: (intent: Intent) => void) {
    this.screens = { menu: menuScreen(send, buildId), garage: garageScreen(send), track: trackScreen(send), settings: settingsScreen(send) }
    this.root.append(this.visor, this.busy, ...Object.values(this.screens).map((screen) => screen.element))
    host.append(this.root)
  }

  /** Waits for the lettering, so the menu never flashes up in the wrong type. */
  async ready(): Promise<void> {
    await Promise.all(['64px "League Gothic"', '600 20px "Barlow Condensed"', '700 20px "Barlow Condensed"', '24px "Covered By Your Grace"'].map((font) => document.fonts.load(font)))
  }

  setBusy(busy: boolean): void {
    this.root.classList.toggle('loading', busy)
  }

  update(state: Readonly<AppState>, input: Readonly<InputFrame>): void {
    if (state.screen !== this.shown) {
      for (const [id, screen] of Object.entries(this.screens)) screen.element.classList.toggle('open', id === state.screen)
      this.screens[state.screen].open(state)
      this.shown = state.screen
      this.lastState = null
    }
    const screen = this.screens[state.screen]
    if (state !== this.lastState || input.device !== this.lastDevice) {
      screen.show(state, input.device)
      this.visor.classList.toggle('down', state.screen === 'track' && state.camera === 'helmet')
      this.lastState = state
      this.lastDevice = input.device
    }
    for (const action of input.actions) screen.choices.act(action)
  }

  dispose(): void {
    this.root.remove()
  }
}
