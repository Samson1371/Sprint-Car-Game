import { describe, expect, it } from 'vitest'
import { applyIntent, createAppState } from '../src/app/appState'
import { createTestHook } from '../src/app/testHook'
import { createRaceFrame } from '../src/core'
import type { RaceFrame } from '../src/shared/race'
import type { CameraId, SchemeId, ScreenId } from '../src/shared/view'

function createHook(race: RaceFrame | null = null) {
  let state = createAppState({ quality: 'low', volume: 0.5, steeringHelp: 0.7, pushVehicle: 'truck' }, 'abc1234')
  return createTestHook({
    isReady: () => true,
    getState: () => state,
    send: (intent) => {
      state = applyIntent(state, intent)
    },
    getStats: () => ({ drawCalls: 1, triangles: 2, gpu: 'test', quality: 'low' }),
    measure: () => Promise.reject(new Error('not used here')),
    getRace: () => race,
  })
}

describe('test hook', () => {
  it('jumps to any screen, camera, scheme and setting', () => {
    const game = createHook()
    game.goto('track')
    game.setCamera('helmet')
    game.setScheme(3)
    game.setSettings({ quality: 'high' })
    expect(game.state).toEqual({
      screen: 'track',
      camera: 'helmet',
      raceCamera: 'chase',
      scheme: 3,
      settings: { quality: 'high', volume: 0.5, steeringHelp: 0.7, pushVehicle: 'truck' },
      settingsBack: 'menu',
      buildId: 'abc1234',
    })
    expect(game.buildId).toBe('abc1234')
  })

  it('refuses values that do not exist, and leaves the game alone', () => {
    const game = createHook()
    const before = game.state
    expect(() => game.goto('drive' as ScreenId)).toThrow(/menu, garage, track, settings, race, pause/)
    expect(() => game.setCamera('roof' as CameraId)).toThrow(RangeError)
    expect(() => game.setScheme(4 as SchemeId)).toThrow(RangeError)
    expect(() => game.setSettings({ volume: 2 })).toThrow(RangeError)
    expect(() => game.setSettings({ steeringHelp: 70 })).toThrow(RangeError)
    expect(game.state).toBe(before)
  })

  it('gives a copy of the race, so writing to it changes nothing', () => {
    expect(createHook().race).toBeNull()
    const race = createRaceFrame()
    const game = createHook(race)
    game.race!.car.speed = 99
    expect(race.car.speed).toBe(0)
    expect(game.race!.car.speed).toBe(0)
  })
})
