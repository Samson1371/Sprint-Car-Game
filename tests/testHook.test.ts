import { describe, expect, it } from 'vitest'
import { applyIntent, createAppState } from '../src/app/appState'
import { createTestHook } from '../src/app/testHook'
import type { CameraId, SchemeId, ScreenId } from '../src/shared/view'

function createHook() {
  let state = createAppState({ quality: 'low', volume: 0.5 }, 'abc1234')
  return createTestHook({
    isReady: () => true,
    getState: () => state,
    send: (intent) => {
      state = applyIntent(state, intent)
    },
    getStats: () => ({ drawCalls: 1, triangles: 2, gpu: 'test' }),
    measure: () => Promise.reject(new Error('not used here')),
  })
}

describe('test hook', () => {
  it('jumps to any screen, camera, scheme and setting', () => {
    const game = createHook()
    game.goto('track')
    game.setCamera('helmet')
    game.setScheme(2)
    game.setSettings({ quality: 'high' })
    expect(game.state).toEqual({
      screen: 'track',
      camera: 'helmet',
      scheme: 2,
      settings: { quality: 'high', volume: 0.5 },
      buildId: 'abc1234',
    })
    expect(game.buildId).toBe('abc1234')
  })

  it('refuses values that do not exist, and leaves the game alone', () => {
    const game = createHook()
    const before = game.state
    expect(() => game.goto('drive' as ScreenId)).toThrow(/menu, garage, track, settings/)
    expect(() => game.setCamera('roof' as CameraId)).toThrow(RangeError)
    expect(() => game.setScheme(3 as SchemeId)).toThrow(RangeError)
    expect(() => game.setSettings({ volume: 2 })).toThrow(RangeError)
    expect(game.state).toBe(before)
  })
})
