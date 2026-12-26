import type { Settings } from '../src/shared/view'

/** Used on a first visit, or when the saved settings can't be read. */
export const defaultSettings: Readonly<Settings> = {
  // Low, so the first visit runs smoothly on a laptop with basic graphics.
  quality: 'low',
  // 0 to 1.
  volume: 0.7,
}
