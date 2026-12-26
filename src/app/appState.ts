import type { AppState, Intent, Settings } from '../shared/view'

export function createAppState(settings: Settings, buildId: string): AppState {
  return { screen: 'menu', camera: 'grandstand', scheme: 0, settings, buildId }
}

/** Returns a new state and leaves the old one alone, so the view can compare the two. */
export function applyIntent(state: Readonly<AppState>, intent: Intent): AppState {
  switch (intent.type) {
    case 'goto':
      return { ...state, screen: intent.screen }
    case 'camera':
      return { ...state, camera: intent.camera }
    case 'scheme':
      return { ...state, scheme: intent.scheme }
    case 'settings':
      return { ...state, settings: changeSettings(state.settings, intent.settings) }
  }
}

function changeSettings(current: Readonly<Settings>, change: Partial<Settings>): Settings {
  const volume = change.volume ?? current.volume
  return {
    quality: change.quality ?? current.quality,
    // Stepping a slider in tenths can land just past either end.
    volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : current.volume,
  }
}
