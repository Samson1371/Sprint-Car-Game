import type { RaceFrame } from '../shared/race'
import type { AppState, CameraId, Intent, RaceCameraId, SchemeId, ScreenId, Settings, ViewStats } from '../shared/view'
import type { FrameReport } from './frameTimer'
import { isPushVehicle, isQuality, isShare } from './settings'

const SCREENS: readonly ScreenId[] = ['menu', 'garage', 'track', 'settings', 'race', 'pause']
const CAMERAS: readonly CameraId[] = ['grandstand', 'turn', 'helmet']
const RACE_CAMERAS: readonly RaceCameraId[] = ['chase', 'helmet']
const SCHEMES: readonly SchemeId[] = [0, 1, 2, 3]

/** `window.__game`: lets a test script read the game and jump anywhere in it. */
export interface TestHook {
  /** True once the first picture is on screen. */
  readonly ready: boolean
  readonly state: Readonly<AppState>
  readonly buildId: string
  /** A copy of what the view draws, or null when there is no drive. */
  readonly race: RaceFrame | null
  /** 'race' starts a drive, or carries on with a paused one. */
  goto(screen: ScreenId): void
  setCamera(camera: CameraId): void
  setRaceCamera(raceCamera: RaceCameraId): void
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
  getRace: () => Readonly<RaceFrame> | null
}

/** Test scripts have no type checking, so a typo should fail loudly instead of breaking the game. */
function requireOneOf<T>(allowed: readonly T[], value: T, name: string): T {
  if (!allowed.includes(value)) throw new RangeError(`${name} must be one of ${allowed.join(', ')}; got ${String(value)}`)
  return value
}

function requireSettings(settings: Partial<Settings>): Partial<Settings> {
  const { quality, volume, steeringHelp, pushVehicle } = settings
  if (quality !== undefined && !isQuality(quality)) throw new RangeError(`quality must be low or high; got ${String(quality)}`)
  if (volume !== undefined && !isShare(volume)) throw new RangeError(`volume must be 0 to 1; got ${String(volume)}`)
  if (steeringHelp !== undefined && !isShare(steeringHelp)) throw new RangeError(`steeringHelp must be 0 to 1; got ${String(steeringHelp)}`)
  if (pushVehicle !== undefined && !isPushVehicle(pushVehicle)) throw new RangeError(`pushVehicle must be truck or atv; got ${String(pushVehicle)}`)
  return settings
}

export function createTestHook({ isReady, getState, send, getStats, measure, getRace }: TestHookSources): TestHook {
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
    get race() {
      const race = getRace()
      // A copy, so a script can't change the drive by writing to it.
      return race && structuredClone(race)
    },
    goto: (screen) => send({ type: 'goto', screen: requireOneOf(SCREENS, screen, 'screen') }),
    setCamera: (camera) => send({ type: 'camera', camera: requireOneOf(CAMERAS, camera, 'camera') }),
    setRaceCamera: (raceCamera) => send({ type: 'raceCamera', raceCamera: requireOneOf(RACE_CAMERAS, raceCamera, 'raceCamera') }),
    setScheme: (scheme) => send({ type: 'scheme', scheme: requireOneOf(SCHEMES, scheme, 'scheme') }),
    setSettings: (settings) => send({ type: 'settings', settings: requireSettings(settings) }),
    stats: getStats,
    measure,
  }
}
