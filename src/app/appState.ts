import type { AppState, Intent, ScreenId, Settings } from '../shared/view'

export function createAppState(settings: Settings, buildId: string): AppState {
  return { screen: 'menu', camera: 'grandstand', raceCamera: 'chase', scheme: 0, settings, settingsBack: 'menu', buildId }
}

/** A drive is kept on the track, while paused, in its Settings, and in its trailer. */
export function hasDrive(state: Readonly<AppState>): boolean {
  return state.screen === 'race' || state.screen === 'pause' || (state.screen === 'settings' && state.settingsBack === 'pause') ||
    (state.screen === 'garage' && state.trailerBack === 'race')
}

/** Returns a new state and leaves the old one alone, so the view can compare the two. */
export function applyIntent(state: Readonly<AppState>, intent: Intent): AppState {
  switch (intent.type) {
    case 'goto': {
      const next = goTo(state, intent.screen)
      if (!hasDrive(next)) delete next.heat
      else if (!hasDrive(state) && intent.heat) next.heat = true
      return next
    }
    case 'camera':
      return { ...state, camera: intent.camera }
    case 'raceCamera':
      return { ...state, raceCamera: intent.raceCamera }
    case 'scheme':
      return { ...state, scheme: intent.scheme }
    case 'settings':
      return { ...state, settings: changeSettings(state.settings, intent.settings) }
  }
}

function goTo(state: Readonly<AppState>, screen: ScreenId): AppState {
  if (screen === 'pause' && !hasDrive(state)) return { ...state }
  const settingsBack = screen === 'settings' && hasDrive(state) ? 'pause' : 'menu'
  if (screen === 'garage') {
    const next: AppState = { ...state, screen, settingsBack }
    if (hasDrive(state)) next.trailerBack = 'race'
    else delete next.trailerBack
    return next
  }
  const next: AppState = { ...state, screen, settingsBack }
  if (next.trailerBack !== undefined) delete next.trailerBack
  return next
}

/** Stepping a slider in tenths can land just past either end. */
function share(asked: number | undefined, current: number): number {
  return asked !== undefined && Number.isFinite(asked) ? Math.min(1, Math.max(0, asked)) : current
}

function changeSettings(current: Readonly<Settings>, change: Partial<Settings>): Settings {
  return {
    quality: change.quality ?? current.quality,
    volume: share(change.volume, current.volume),
    steeringHelp: share(change.steeringHelp, current.steeringHelp),
    pushVehicle: change.pushVehicle ?? current.pushVehicle,
  }
}
