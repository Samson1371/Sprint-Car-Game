import type { DriverInput } from '../core'
import type { RaceFrame } from '../shared/race'
import type { AppState, Intent } from '../shared/view'
import { Drive } from './drive'
import { type RaceCommand, RaceKeys } from './input/raceKeys'
import { RacePad } from './input/racePad'

type Core = typeof import('../core')

/** Every drive gets the same bumps, so the track can be learned. */
const DRIVE_SEED = 1

/** Starts, runs, pauses and ends the drive, following the screen the player is on. */
export class RaceScreen {
  private readonly keys = new RaceKeys()
  private readonly pad = new RacePad(() => navigator.getGamepads())
  private readonly input: DriverInput
  private readonly keyCommands: RaceCommand[] = []
  private readonly padCommands: RaceCommand[] = []
  private drive: Drive | null = null

  constructor(
    private readonly core: Core,
    private readonly getState: () => Readonly<AppState>,
    private readonly send: (intent: Intent) => void,
  ) {
    this.input = core.createDriverInput()
  }

  get frame(): Readonly<RaceFrame> | null {
    return this.drive?.frame ?? null
  }

  listen(target: Window, signal: AbortSignal): void {
    this.keys.listen(target, signal)
    target.addEventListener('blur', () => this.pause(), { signal })
    target.document.addEventListener('visibilitychange', () => target.document.hidden && this.pause(), { signal })
  }

  /** The next time the race screen opens, it starts a new drive. */
  endDrive(): void {
    this.drive?.dispose()
    this.drive = null
  }

  /** Call once a picture, before drawing. */
  update(dt: number): void {
    // Read on every screen, so a press meant for a menu is never left waiting for the next drive.
    this.keyCommands.length = 0
    this.padCommands.length = 0
    this.keys.drain(this.keyCommands)
    this.keys.readHeld(this.input.keys)
    this.pad.read(this.input, this.padCommands)

    const { screen } = this.getState()
    // The view handles Esc on the pause screen as Back. It never hears about Start, so that is handled here.
    if (screen === 'pause' && this.padCommands.includes('pause')) {
      this.send({ type: 'goto', screen: 'race' })
    } else if (screen === 'race') {
      this.drive ??= new Drive(this.core, new this.core.Simulation({ seed: DRIVE_SEED, steeringHelp: this.getState().settings.steeringHelp }))
      for (const command of this.keyCommands) this.obey(command, this.drive)
      for (const command of this.padCommands) this.obey(command, this.drive)
    }
    this.drive?.setSteeringHelp(this.getState().settings.steeringHelp)
    if (this.getState().screen === 'race') this.drive?.run(this.input, dt)
    else this.drive?.hold()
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
      case 'testLap':
        // Both come later in this stage.
        return
    }
  }

  private pause(): void {
    if (this.getState().screen === 'race') this.send({ type: 'goto', screen: 'pause' })
  }
}
