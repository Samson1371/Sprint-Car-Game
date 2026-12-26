import { describe, expect, it } from 'vitest'
import { applyIntent, createAppState } from '../src/app/appState'

const start = createAppState({ quality: 'low', volume: 0.5 }, 'abc1234')

describe('app state', () => {
  it('starts on the menu with the saved settings and build id', () => {
    expect(start).toEqual({
      screen: 'menu',
      camera: 'grandstand',
      scheme: 0,
      settings: { quality: 'low', volume: 0.5 },
      buildId: 'abc1234',
    })
  })

  it('changes only what the intent names', () => {
    expect(applyIntent(start, { type: 'goto', screen: 'garage' })).toEqual({ ...start, screen: 'garage' })
    expect(applyIntent(start, { type: 'camera', camera: 'helmet' })).toEqual({ ...start, camera: 'helmet' })
    expect(applyIntent(start, { type: 'scheme', scheme: 2 })).toEqual({ ...start, scheme: 2 })
  })

  it('leaves the old state untouched', () => {
    const before = structuredClone(start)
    applyIntent(start, { type: 'settings', settings: { quality: 'high', volume: 1 } })
    expect(start).toEqual(before)
  })

  it('changes one setting without losing the other', () => {
    expect(applyIntent(start, { type: 'settings', settings: { quality: 'high' } }).settings).toEqual({
      quality: 'high',
      volume: 0.5,
    })
  })

  it.each([
    [1.1, 1],
    [-0.1, 0],
    [Number.NaN, 0.5],
  ])('turns a volume of %s into %s', (asked, expected) => {
    expect(applyIntent(start, { type: 'settings', settings: { volume: asked } }).settings.volume).toBe(expected)
  })
})
