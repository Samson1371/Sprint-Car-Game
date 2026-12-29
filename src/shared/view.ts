import type { RaceFrame } from './race'

/**
 * The seam between the app and the view. The app owns the state and the input devices.
 * The view owns everything drawn or heard, including menu layout and which item has focus.
 */
export type ScreenId = 'menu' | 'garage' | 'track' | 'settings' | 'race' | 'pause'
export type CameraId = 'grandstand' | 'turn' | 'helmet'
/** Where the player watches from while driving. */
export type RaceCameraId = 'chase' | 'helmet'
export type SchemeId = 0 | 1 | 2 | 3
export type Quality = 'low' | 'high'
export type PushVehicle = 'truck' | 'atv'

export interface Settings {
  quality: Quality
  /** 0 (silent) to 1 (full). */
  volume: number
  /** 0 (the player steers alone) to 1 (the front wheels follow the slide by themselves). */
  steeringHelp: number
  /** Vehicle that pushes the sprint car out of the pits onto the track. */
  pushVehicle: PushVehicle
}

export interface AppState {
  screen: ScreenId
  camera: CameraId
  raceCamera: RaceCameraId
  scheme: SchemeId
  settings: Settings
  /** Where Back goes from the Settings screen. */
  settingsBack: 'menu' | 'pause'
  /** Where Back goes from the Trailer screen: menu normally, or race when entered from the pit stall. */
  trailerBack?: 'menu' | 'race'
  buildId: string
  /** Set when the drive is a heat race. */
  heat?: boolean
}

export type UiAction = 'up' | 'down' | 'left' | 'right' | 'accept' | 'back'

/** Input since the last frame. The app reuses this object, so read it during draw() and don't keep it. */
export interface InputFrame {
  /** One entry per press. The app adds the repeats for a held direction. */
  actions: UiAction[]
  /** Radians this frame. Positive is a drag to the right, D, or right stick right. */
  orbitX: number
  /** Radians this frame. Positive is a drag down, S, or right stick down. */
  orbitY: number
  /** Zoom steps this frame. Positive zooms in: wheel up, E, or right trigger. */
  zoom: number
  /** The device used most recently. */
  device: 'mouse' | 'keyboard' | 'gamepad'
}

export type Intent =
  /** 'race' starts a drive, or carries on with a paused one. 'pause' does nothing without a drive. 'menu' ends the drive. */
  | { type: 'goto'; screen: ScreenId; heat?: boolean }
  | { type: 'camera'; camera: CameraId }
  | { type: 'raceCamera'; raceCamera: RaceCameraId }
  | { type: 'scheme'; scheme: SchemeId }
  | { type: 'settings'; settings: Partial<Settings> }

export interface ViewStats {
  drawCalls: number
  triangles: number
  /** Graphics card name as the browser reports it. */
  gpu: string
  /** What the last frame was really drawn at. Not the same as the setting while the other quality is still loading. */
  quality: Quality
}

export interface View {
  /**
   * dt is seconds since the last draw. `race` is already blended between two simulation steps, so draw it as it is.
   * It is null when there is no drive, and stands still on the pause screen and in Settings opened from there.
   */
  draw(state: Readonly<AppState>, input: Readonly<InputFrame>, dt: number, race: Readonly<RaceFrame> | null): void
  /** Size in CSS pixels. */
  resize(width: number, height: number): void
  /** Called on a press. Safe to call more than once: the browser may refuse the first one. */
  unlockAudio(): void
  tearOff?(): void
  stats(): ViewStats
  dispose(): void
}
