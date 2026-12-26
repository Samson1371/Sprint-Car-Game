/**
 * The seam between the app and the view. The app owns the state and the input devices.
 * The view owns everything drawn or heard, including menu layout and which item has focus.
 */
export type ScreenId = 'menu' | 'garage' | 'track' | 'settings'
export type CameraId = 'grandstand' | 'turn' | 'helmet'
export type SchemeId = 0 | 1 | 2
export type Quality = 'low' | 'high'

export interface Settings {
  quality: Quality
  /** 0 (silent) to 1 (full). */
  volume: number
}

export interface AppState {
  screen: ScreenId
  camera: CameraId
  scheme: SchemeId
  settings: Settings
  buildId: string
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
  | { type: 'goto'; screen: ScreenId }
  | { type: 'camera'; camera: CameraId }
  | { type: 'scheme'; scheme: SchemeId }
  | { type: 'settings'; settings: Partial<Settings> }

export interface ViewStats {
  drawCalls: number
  triangles: number
  /** Graphics card name as the browser reports it. */
  gpu: string
}

export interface View {
  /** dt is seconds since the last draw. */
  draw(state: Readonly<AppState>, input: Readonly<InputFrame>, dt: number): void
  /** Size in CSS pixels. */
  resize(width: number, height: number): void
  /** Called on a press. Safe to call more than once: the browser may refuse the first one. */
  unlockAudio(): void
  stats(): ViewStats
  dispose(): void
}
