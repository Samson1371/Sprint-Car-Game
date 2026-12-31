import type { RaceFrame } from '../../shared/race'
import type { AppState, InputFrame, Intent, ScreenId } from '../../shared/view'
import { type CardId, createCard } from './card'
import { el } from './dom'
import { type FlagStatus, RaceFlag } from './raceFlag'
import { pauseScreen, raceScreen } from './raceScreens'
import { garageScreen, menuScreen, type Screen, trackScreen } from './screens'
import { type SettingsNotes, settingsScreen } from './settingsScreen'
import { VisorMud } from './visorMud'
import './overlay.css'

const IDLE_FLAG: Readonly<FlagStatus> = { flag: 'green', label: 'Green', flash: false }

/** Everything drawn over the 3D picture: menu, garage plates, camera plates, settings, race numbers, visor tear-offs, flags, pause, and cards. */
export class Overlay {
  private readonly root = el('div', 'overlay')
  private readonly visor = el('div', 'visor')
  private readonly visorMud = new VisorMud()
  private readonly raceFlag = new RaceFlag()
  private readonly cover = el('div', 'cover')
  private readonly screens: Readonly<Record<ScreenId, Screen>>
  private readonly showRace: (race: Readonly<RaceFrame>, flag?: Readonly<FlagStatus>, pushVehicle?: AppState['settings']['pushVehicle'], dt?: number) => void
  private readonly setSettingsNotes: (notes: Readonly<SettingsNotes>) => void
  private shown: ScreenId | null = null
  private lastState: Readonly<AppState> | null = null
  private lastDevice: InputFrame['device'] | null = null
  private card: CardId | null = null
  private driving = false

  constructor(host: HTMLElement, buildId: string, send: (intent: Intent) => void) {
    const settings = settingsScreen(send)
    this.setSettingsNotes = settings.setNotes
    const race = raceScreen(send)
    this.showRace = race.showRace
    this.screens = { race, pause: pauseScreen(send), menu: menuScreen(send, buildId), garage: garageScreen(send), track: trackScreen(send), settings }
    this.visor.append(this.visorMud.canvas, this.visorMud.strip)
    this.root.append(this.visor, this.visorMud.hint, this.cover, ...Object.values(this.screens).map((screen) => screen.element))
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

  /** Pulls one helmet visor tear-off strip if mud is on the visor. */
  tearOff(): void {
    this.visorMud.tearOff()
  }

  update(state: Readonly<AppState>, input: Readonly<InputFrame>, race: Readonly<RaceFrame> | null, dt = 0): Readonly<FlagStatus> {
    if (state.screen !== this.shown) {
      for (const [id, screen] of Object.entries(this.screens)) screen.element.classList.toggle('open', id === state.screen)
      this.screens[state.screen].open(state)
      this.shown = state.screen
      this.lastState = null
    }
    const helmetDown = race ? state.raceCamera === 'helmet' : state.screen === 'track' && state.camera === 'helmet'
    const screen = this.screens[state.screen]
    if (state !== this.lastState || input.device !== this.lastDevice) {
      screen.show(state, input.device)
      this.visor.classList.toggle('down', helmetDown)
      this.visorMud.setHelmetVisible(Boolean(race) && state.screen === 'race' && state.raceCamera === 'helmet')
      this.lastState = state
      this.lastDevice = input.device
    }
    let flag: Readonly<FlagStatus> = IDLE_FLAG
    if (race) {
      const reset = !this.driving || race.events.some((event) => event.type === 'reset')
      if (reset) {
        this.visorMud.reset()
        this.raceFlag.reset()
      }
      this.driving = true
      const step = state.screen === 'race' ? dt : 0
      flag = this.raceFlag.update(race, step)
      if (state.screen === 'race') {
        this.visorMud.update(race, step)
        this.showRace(race, flag, state.settings.pushVehicle, step)
      }
    } else if (this.driving) {
      this.driving = false
      this.visorMud.reset()
      this.raceFlag.reset()
    }
    const allowChoices = state.screen !== 'race' || Boolean(race?.heat?.finished)
    if (this.card === null && allowChoices) for (const action of input.actions) screen.choices.act(action)
    else if (this.card === 'lost' && input.actions.includes('accept')) this.reload()
    return flag
  }

  /** The one button on the card. The page takes a moment to go, so a second press in that time does nothing. */
  private reload(): void {
    this.card = 'loading'
    window.location.reload()
  }

  dispose(): void {
    this.visorMud.dispose()
    this.root.remove()
  }
}
