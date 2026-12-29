import { defaultSettings } from '../../config/settings'
import type { PushVehicle, Quality, Settings } from '../shared/view'

const STORAGE_KEY = 'sprint-car-game.settings'

type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>

export function isQuality(value: unknown): value is Quality {
  return value === 'low' || value === 'high'
}

export function isPushVehicle(value: unknown): value is PushVehicle {
  return value === 'truck' || value === 'atv'
}

/** Volume and steering help both run from 0 to 1. */
export function isShare(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 1
}

/** Checks each setting on its own, so one bad value doesn't throw away the good one. */
function readSettings(saved: unknown): Settings {
  const fields: Partial<Record<keyof Settings, unknown>> = typeof saved === 'object' && saved !== null ? saved : {}
  return {
    quality: isQuality(fields.quality) ? fields.quality : defaultSettings.quality,
    volume: isShare(fields.volume) ? fields.volume : defaultSettings.volume,
    steeringHelp: isShare(fields.steeringHelp) ? fields.steeringHelp : defaultSettings.steeringHelp,
    pushVehicle: isPushVehicle(fields.pushVehicle) ? fields.pushVehicle : defaultSettings.pushVehicle,
  }
}

/** Browsers can block storage completely, and then even reading the property throws. */
export function browserStorage(): SettingsStorage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function loadSettings(storage: SettingsStorage | null): Settings {
  try {
    return readSettings(JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    // Damaged or blocked storage must not stop the game from starting.
    return { ...defaultSettings }
  }
}

export function saveSettings(storage: SettingsStorage | null, settings: Readonly<Settings>): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Full or blocked storage: the choice still holds until the page closes.
  }
}
