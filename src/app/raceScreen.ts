import { defaultTuning } from '../../config/tuning'
import type { DriverInput } from '../core'
import type { RaceFrame } from '../shared/race'
import type { AppState, Intent, RaceCameraId, ScreenId, UiAction, ViewStats } from '../shared/view'
import { Drive } from './drive'
import type { FrameReport, FrameTimer } from './frameTimer'
import { type RaceCommand, RaceKeys } from './input/raceKeys'
import { RacePad } from './input/racePad'
import { TouchControls } from './input/touchControls'
import { el } from './panels/elements'
import './panels/panels.css'
import { testLapReport } from './panels/testLapReport'
import { describeTuning, TuningPanel } from './panels/tuningPanel'
import { TestLap } from './testLap'

type Core = typeof import('../core')

/** Every drive gets the same bumps, so the track can be learned. */
const DRIVE_SEED = 1

/** Screens F8 works on. It goes back to the same one afterward. */
const TEST_LAP_SCREENS: readonly ScreenId[] = ['race', 'pause', 'menu']

interface RunningTestLap {
  lap: TestLap
  note: HTMLElement
  /** What the player had before, to put back. */
  screen: ScreenId
  raceCamera: RaceCameraId
}

interface RaceScreenSources {
  core: Core
  host: HTMLElement
  getState: () => Readonly<AppState>
  send: (intent: Intent) => void
  getStats: () => ViewStats
  frameTimer: FrameTimer
  onTearOff?: () => void
  /** When true, new player drives begin in the pit staging lane with a push-start onto the back straight. */
  startInPits?: boolean
}

/** Starts, runs, pauses and ends the drive, following the screen the player is on. Also runs F2 and F8. */
export class RaceScreen {
  private readonly core: Core
  private readonly getState: () => Readonly<AppState>
  private readonly send: (intent: Intent) => void
  private readonly getStats: () => ViewStats
  private readonly frameTimer: FrameTimer
  private readonly onTearOff?: () => void
  private readonly startInPits: boolean
  private readonly keys = new RaceKeys()
  private readonly pad = new RacePad(() => navigator.getGamepads())
  private readonly touch = new TouchControls()
  private readonly input: DriverInput
  private readonly commands: RaceCommand[] = []
  private readonly padCommands: RaceCommand[] = []
  /** Kept from one drive to the next, until the page closes. */
  private readonly tuning = defaultTuning()
  private readonly panels = el('div', 'overlay')
  private readonly tuningPanel: TuningPanel
  private tuningOpen = false
  private drive: Drive | null = null
  private testLap: RunningTestLap | null = null
  private report: HTMLElement | null = null

  constructor({ core, host, getState, send, getStats, frameTimer, onTearOff, startInPits = false }: RaceScreenSources) {
    this.core = core
    this.getState = getState
    this.send = send
    this.getStats = getStats
    this.frameTimer = frameTimer
    this.onTearOff = onTearOff
    this.startInPits = startInPits
    this.input = core.createDriverInput()
    this.tuningPanel = new TuningPanel(this.tuning, () => describeTuning(this.tuning, getState().buildId, getState().settings.steeringHelp))
    host.append(this.panels)
  }

  get frame(): Readonly<RaceFrame> | null {
    return this.testLap?.lap.frame ?? this.drive?.frame ?? null
  }

  /** True while the test lap's report is up, when no key or button belongs to the screen behind it. */
  get covered(): boolean {
    return this.report !== null
  }

  listen(target: Window, signal: AbortSignal): void {
    this.keys.listen(target, signal)
    this.touch.listen(target, signal)
    target.addEventListener('blur', () => this.pause(), { signal })
    target.addEventListener('gamepaddisconnected', () => this.pause(), { signal })
    target.document.addEventListener('visibilitychange', () => target.document.hidden && this.pause(), { signal })
  }

  /** The next time the race screen opens, it starts a new drive. */
  endDrive(): void {
    this.dropTestLap()
    this.tuningOpen = false
    this.drive?.dispose()
    this.drive = null
  }

  /** Call once a picture, before drawing. `actions` are the menu presses since the last one. */
  update(dt: number, actions: readonly UiAction[]): void {
    this.readControls()
    // On the grid it waits at a light touch, so nobody leaves the line flat out and sideways.
    const { heat } = this.drive?.frame ?? {}
    const finishedHeat = Boolean(heat?.finished)
    if (this.getState().screen === 'race' && !heat?.countdown && !finishedHeat) this.touch.step(dt)
    if (this.report) {
      this.drive?.hold()
      if (actions.includes('back') || actions.includes('accept')) this.closeReport()
    } else if (this.testLap) {
      this.runTestLap(this.testLap, dt)
    } else {
      this.runPlayer(dt)
    }
    const afterFinished = Boolean(this.drive?.frame.heat?.finished)
    const driving = !this.testLap && !this.report && this.getState().screen === 'race' && !afterFinished
    this.showTuning(this.tuningOpen && driving)
    this.showTouch(this.touch.enabled && driving)
  }

  private readControls(): void {
    // Read on every screen, so a press meant for a menu is never left waiting for the next drive.
    this.commands.length = 0
    this.padCommands.length = 0
    this.keys.drain(this.commands)
    this.keys.readHeld(this.input.keys)
    this.touch.drain(this.commands)
    this.touch.addHeld(this.input.keys)
    this.pad.read(this.input, this.padCommands)
    this.input.gas = Math.max(this.input.gas, this.touch.gas)
  }

  private runPlayer(dt: number): void {
    const { screen, settings, heat } = this.getState()
    if (this.commands.includes('testLap') && TEST_LAP_SCREENS.includes(screen)) {
      this.startTestLap()
      return
    }
    // The view handles Esc on the pause screen as Back. It never hears about Start, so that is handled here.
    if (screen === 'pause' && this.padCommands.includes('pause')) {
      this.send({ type: 'goto', screen: 'race' })
    } else if (screen === 'race') {
      this.drive ??= new Drive(
        this.core,
        new this.core.Simulation({
          seed: DRIVE_SEED,
          steeringHelp: settings.steeringHelp,
          tuning: this.tuning,
          pitsOpen: !heat,
          startInPits: this.startInPits,
          heat,
          wrecks: true,
          pushVehicle: settings.pushVehicle,
        }),
      )
      if (!this.drive.frame.heat?.finished) {
        for (const command of [...this.commands, ...this.padCommands]) this.obey(command, this.drive)
      }
    }
    this.drive?.setSteeringHelp(settings.steeringHelp)
    if (this.getState().screen === 'race') {
      const coasting = Boolean(this.drive?.frame.heat?.finished)
      this.drive?.run(dt, () => (coasting ? this.core.createDriverInput() : this.input))
    } else this.drive?.hold()
  }

  private obey(command: RaceCommand, drive: Drive): void {
    switch (command) {
      case 'pause':
        return this.pause()
      case 'camera':
        return this.send({ type: 'raceCamera', raceCamera: this.getState().raceCamera === 'chase' ? 'helmet' : 'chase' })
      case 'reset':
        return drive.reset()
      case 'tuning':
        this.tuningOpen = !this.tuningOpen
        return
      case 'tearOff':
        this.onTearOff?.()
        return
      case 'enterTrailer':
        if (drive.frame.pit.atTrailer) this.send({ type: 'goto', screen: 'garage' })
        return
      case 'stagePush':
        drive.stagePush(this.getState().settings.pushVehicle)
        return
    }
  }

  /** Pauses the player's drive. A test lap can't wait, so it ends without a report. */
  private pause(): void {
    if (this.testLap) this.stopTestLap(this.testLap)
    if (!this.report && this.getState().screen === 'race') this.send({ type: 'goto', screen: 'pause' })
  }

  private startTestLap(): void {
    const { screen, raceCamera } = this.getState()
    // The race screen comes first: anything sent from the menu ends whatever drive there is.
    this.send({ type: 'goto', screen: 'race' })
    this.send({ type: 'raceCamera', raceCamera: 'chase' })
    const note = el('p', 'paper test-lap-note', 'Test lap: waiting for the picture to load. Esc stops it.')
    this.panels.append(note)
    this.testLap = { lap: new TestLap(this.core, DRIVE_SEED, this.frameTimer), note, screen, raceCamera }
    this.beginWhenLoaded(this.testLap)
  }

  /** A quality the player just picked can still be loading. Timing it then would measure the old one, and the switch. */
  private beginWhenLoaded({ lap, note }: RunningTestLap): void {
    if (this.getStats().quality !== this.getState().settings.quality) return
    lap.begin()
    note.textContent = 'Test lap. Esc stops it.'
  }

  private runTestLap(running: RunningTestLap, dt: number): void {
    if (this.getState().screen !== 'race') {
      this.dropTestLap()
      return
    }
    if (this.commands.includes('pause') || this.padCommands.includes('pause')) {
      this.pause()
      return
    }
    if (!running.lap.begun) {
      this.beginWhenLoaded(running)
      return
    }
    const frames = running.lap.run(dt)
    if (frames) this.finishTestLap(running, frames)
  }

  private finishTestLap(running: RunningTestLap, frames: FrameReport): void {
    this.stopTestLap(running)
    const { gpu, quality } = this.getStats()
    this.report = testLapReport({ buildId: this.getState().buildId, quality, gpu, frames }, () => this.closeReport())
    this.panels.append(this.report)
  }

  /** Puts back everything the player had. */
  private stopTestLap({ screen }: RunningTestLap): void {
    this.dropTestLap()
    this.send({ type: 'goto', screen })
  }

  private dropTestLap(): void {
    if (!this.testLap) return
    const { lap, note, raceCamera } = this.testLap
    this.testLap = null
    lap.dispose()
    note.remove()
    this.send({ type: 'raceCamera', raceCamera })
    this.drive?.cut()
  }

  private closeReport(): void {
    this.report?.remove()
    this.report = null
  }

  private showTouch(show: boolean): void {
    const { element } = this.touch
    if (show === element.isConnected) return
    if (show) {
      element.setAttribute('data-heat', String(this.getState().heat === true))
      return this.panels.append(element)
    }
    // A finger still down when the buttons go never gets to lift from them.
    this.touch.release()
    element.remove()
  }

  private showTuning(show: boolean): void {
    const { element } = this.tuningPanel
    if (show === element.isConnected) return
    if (show) this.panels.append(element)
    else element.remove()
  }
}
