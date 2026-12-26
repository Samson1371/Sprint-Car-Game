import type { AppState, CameraId, Intent, SchemeId, ScreenId, Settings, ViewStats } from '../shared/view'
import type { FrameReport } from './frameTimer'
import { isQuality, isVolume } from './settings'

const SCREENS: readonly ScreenId[] = ['menu', 'garage', 'track', 'settings']
const CAMERAS: readonly CameraId[] = ['grandstand', 'turn', 'helmet']
const SCHEMES: readonly SchemeId[] = [0, 1, 2]

/** `window.__game`: lets a test script read the game and jump anywhere in it. */
export interface TestHook {
  /** True once the first picture is on screen. */
  readonly ready: boolean
  readonly state: Readonly<AppState>
  readonly buildId: string
  goto(screen: ScreenId): void
  setCamera(camera: CameraId): void
  setScheme(scheme: SchemeId): void
  setSettings(settings: Partial<Settings>): void
  stats(): ViewStats
  measure(seconds: number): Promise<FrameReport>
}

declare global {
  interface Window {
    __game: TestHook
  }
}

interface TestHookSources {
  isReady: () => boolean
  getState: () => Readonly<AppState>
  send: (intent: Intent) => void
  getStats: () => ViewStats
  measure: (seconds: number) => Promise<FrameReport>
}

/** Test scripts have no type checking, so a typo should fail loudly instead of breaking the game. */
function requireOneOf<T>(allowed: readonly T[], value: T, name: string): T {
  if (!allowed.includes(value)) throw new RangeError(`${name} must be one of ${allowed.join(', ')}; got ${String(value)}`)
  return value
}

function requireSettings(settings: Partial<Settings>): Partial<Settings> {
  const { quality, volume } = settings
  if (quality !== undefined && !isQuality(quality)) throw new RangeError(`quality must be low or high; got ${String(quality)}`)
  if (volume !== undefined && !isVolume(volume)) throw new RangeError(`volume must be 0 to 1; got ${String(volume)}`)
  return settings
}

export function createTestHook({ isReady, getState, send, getStats, measure }: TestHookSources): TestHook {
  return {
    get ready() {
      return isReady()
    },
    get state() {
      return getState()
    },
    get buildId() {
      return getState().buildId
    },
    goto: (screen) => send({ type: 'goto', screen: requireOneOf(SCREENS, screen, 'screen') }),
    setCamera: (camera) => send({ type: 'camera', camera: requireOneOf(CAMERAS, camera, 'camera') }),
    setScheme: (scheme) => send({ type: 'scheme', scheme: requireOneOf(SCHEMES, scheme, 'scheme') }),
    setSettings: (settings) => send({ type: 'settings', settings: requireSettings(settings) }),
    stats: getStats,
    measure,
  }
}
