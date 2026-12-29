import { describe, expect, it } from 'vitest'
import { defaultSettings } from '../config/settings'
import { loadSettings, saveSettings } from '../src/app/settings'

/** Stands in for the browser's storage, holding whatever text we put in it. */
function storageHolding(text: string | null) {
  let saved = text
  return {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  }
}

describe('saved settings', () => {
  it('come back the same after a reload', () => {
    const storage = storageHolding(null)
    saveSettings(storage, { quality: 'high', volume: 0.25, steeringHelp: 0.4, pushVehicle: 'atv' })
    expect(loadSettings(storage)).toEqual({ quality: 'high', volume: 0.25, steeringHelp: 0.4, pushVehicle: 'atv' })
  })

  it.each([
    ['nothing saved', null],
    ['empty text', ''],
    ['broken JSON', '{"quality":'],
    ['null', 'null'],
    ['a bare number', '7'],
    ['a list', '[1,2]'],
    ['wrong types', '{"quality":3,"volume":"loud"}'],
    ['out of range', '{"quality":"ultra","volume":1.5}'],
    ['negative volume', '{"volume":-0.1}'],
    ['too much steering help', '{"steeringHelp":70}'],
    ['unknown push vehicle', '{"pushVehicle":"tractor"}'],
  ])('fall back to the defaults for %s', (_name, text) => {
    expect(loadSettings(storageHolding(text))).toEqual(defaultSettings)
  })

  it('keep the good value when the other is bad', () => {
    expect(loadSettings(storageHolding('{"quality":"high","volume":9}'))).toEqual({
      quality: 'high',
      volume: defaultSettings.volume,
      steeringHelp: defaultSettings.steeringHelp,
      pushVehicle: defaultSettings.pushVehicle,
    })
  })

  it('survive a browser that blocks storage', () => {
    const blocked = {
      getItem: (): string => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(loadSettings(null)).toEqual(defaultSettings)
    expect(loadSettings(blocked)).toEqual(defaultSettings)
    expect(() => saveSettings(blocked, defaultSettings)).not.toThrow()
  })
})
