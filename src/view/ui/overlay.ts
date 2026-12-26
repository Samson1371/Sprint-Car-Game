import type { RaceFrame } from '../../shared/race'
import type { AppState, InputFrame, Intent, ScreenId } from '../../shared/view'
import { type CardId, createCard } from './card'
import { el } from './dom'
import { pauseScreen, raceScreen } from './raceScreens'
import { garageScreen, menuScreen, type Screen, trackScreen } from './screens'
import { type SettingsNotes, settingsScreen } from './settingsScreen'
import './overlay.css'

/** Everything drawn over the 3D picture: menu, garage plates, camera plates, settings, race numbers, pause, and the cards that cover it all. */
export class Overlay {
  private readonly root = el('div', 'overlay')
  private readonly visor = el('div', 'visor')
  private readonly cover = el('div', 'cover')
  private readonly screens: Readonly<Record<ScreenId, Screen>>
  private readonly showRace: (race: Readonly<RaceFrame>) => void
  private readonly setSettingsNotes: (notes: Readonly<SettingsNotes>) => void
  private shown: ScreenId | null = null
  private lastState: Readonly<AppState> | null = null
  private lastDevice: InputFrame['device'] | null = null
  private card: CardId | null = null

  constructor(host: HTMLElement, buildId: string, send: (intent: Intent) => void) {
    const settings = settingsScreen(send)
    this.setSettingsNotes = settings.setNotes
    const race = raceScreen()
    this.showRace = race.showRace
    this.screens = { race, pause: pauseScreen(send), menu: menuScreen(send, buildId), garage: garageScreen(send), track: trackScreen(send), settings }
    this.root.append(this.visor, this.cover, ...Object.values(this.screens).map((screen) => screen.element))
    host.append(this.root)
  }

  /** Waits for the lettering, so the menu never flashes up in the wrong type. */
  async ready(): Promise<void> {
    await Promise.all(['64px "League Gothic"', '600 20px "Barlow Condensed"', '700 20px "Barlow Condensed"', '24px "Covered By Your Grace"'].map((font) => document.fonts.load(font)))
  }

  /** A card over everything while there is no picture to show, or null to take it away. */
  setCard(card: CardId | null): void {
    this.card = card
    this.root.classList.toggle('covered', card !== null)
    this.cover.replaceChildren(...(card ? [createCard(card)] : []))
  }

  setNotes(notes: Readonly<SettingsNotes>): void {
    this.setSettingsNotes(notes)
  }

  update(state: Readonly<AppState>, input: Readonly<InputFrame>, race: Readonly<RaceFrame> | null): void {
    if (state.screen !== this.shown) {
      for (const [id, screen] of Object.entries(this.screens)) screen.element.classList.toggle('open', id === state.screen)
      this.screens[state.screen].open(state)
      this.shown = state.screen
      this.lastState = null
    }
    const screen = this.screens[state.screen]
    if (state !== this.lastState || input.device !== this.lastDevice) {
      screen.show(state, input.device)
      this.visor.classList.toggle('down', race ? state.raceCamera === 'helmet' : state.screen === 'track' && state.camera === 'helmet')
      this.lastState = state
      this.lastDevice = input.device
    }
    if (race && state.screen === 'race') this.showRace(race)
    if (this.card === null) for (const action of input.actions) screen.choices.act(action)
    else if (this.card === 'lost' && input.actions.includes('accept')) this.reload()
  }

  /** The one button on the card. The page takes a moment to go, so a second press in that time does nothing. */
  private reload(): void {
    this.card = 'loading'
    window.location.reload()
  }

  dispose(): void {
    this.root.remove()
  }
}
