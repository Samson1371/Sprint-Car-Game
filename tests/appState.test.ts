import { describe, expect, it } from 'vitest'
import { applyIntent, createAppState, hasDrive } from '../src/app/appState'
import type { ScreenId } from '../src/shared/view'

const start = createAppState({ quality: 'low', volume: 0.5, steeringHelp: 0.7, pushVehicle: 'truck' }, 'abc1234')

describe('app state', () => {
  it('starts on the menu with the saved settings and build id', () => {
    expect(start).toEqual({
      screen: 'menu',
      camera: 'grandstand',
      raceCamera: 'chase',
      scheme: 0,
      settings: { quality: 'low', volume: 0.5, steeringHelp: 0.7, pushVehicle: 'truck' },
      settingsBack: 'menu',
      buildId: 'abc1234',
    })
  })

  it('changes only what the intent names', () => {
    expect(applyIntent(start, { type: 'goto', screen: 'garage' })).toEqual({ ...start, screen: 'garage' })
    expect(applyIntent(start, { type: 'camera', camera: 'helmet' })).toEqual({ ...start, camera: 'helmet' })
    expect(applyIntent(start, { type: 'raceCamera', raceCamera: 'helmet' })).toEqual({ ...start, raceCamera: 'helmet' })
    expect(applyIntent(start, { type: 'scheme', scheme: 3 })).toEqual({ ...start, scheme: 3 })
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
      steeringHelp: 0.7,
      pushVehicle: 'truck',
    })
  })

  it('keeps the drive through the pause screen and its Settings, and ends it at the menu', () => {
    const go = (from: typeof start, ...screens: ScreenId[]) => screens.reduce((state, screen) => applyIntent(state, { type: 'goto', screen }), from)
    const paused = go(start, 'race', 'pause')
    expect(hasDrive(paused)).toBe(true)
    const settings = go(paused, 'settings')
    expect(settings.settingsBack).toBe('pause')
    expect(hasDrive(settings)).toBe(true)
    expect(hasDrive(go(settings, 'pause', 'race'))).toBe(true)
    expect(hasDrive(go(settings, 'menu'))).toBe(false)
    expect(go(settings, 'menu', 'settings').settingsBack).toBe('menu')
  })

  it('keeps a drive in the trailer and through its settings, but not after quitting', () => {
    const go = (from: typeof start, ...screens: ScreenId[]) => screens.reduce((state, screen) => applyIntent(state, { type: 'goto', screen }), from)
    const trailer = go(start, 'race', 'garage')
    expect(trailer.trailerBack).toBe('race')
    expect(hasDrive(trailer)).toBe(true)
    expect(hasDrive(go(trailer, 'garage'))).toBe(true)
    expect(hasDrive(go(trailer, 'race'))).toBe(true)
    const settings = go(trailer, 'settings')
    expect(settings.settingsBack).toBe('pause')
    expect(hasDrive(go(settings, 'pause', 'race'))).toBe(true)
    for (const quit of [go(trailer, 'menu'), go(settings, 'menu')]) {
      expect(hasDrive(quit)).toBe(false)
      expect(quit.trailerBack).toBeUndefined()
      expect(hasDrive(go(quit, 'garage'))).toBe(false)
      expect(go(quit, 'garage').trailerBack).toBeUndefined()
    }
    expect(hasDrive(go(start, 'garage'))).toBe(false)
  })

  it("won't pause when there is no drive", () => {
    expect(applyIntent(start, { type: 'goto', screen: 'pause' }).screen).toBe('menu')
  })

  it.each([
    [1.1, 1],
    [-0.1, 0],
    [Number.NaN, 0.5],
  ])('turns a volume of %s into %s', (asked, expected) => {
    expect(applyIntent(start, { type: 'settings', settings: { volume: asked } }).settings.volume).toBe(expected)
  })

  it('keeps steering help between 0 and 1', () => {
    expect(applyIntent(start, { type: 'settings', settings: { steeringHelp: 1.1 } }).settings.steeringHelp).toBe(1)
    expect(applyIntent(start, { type: 'settings', settings: { steeringHelp: Number.NaN } }).settings.steeringHelp).toBe(0.7)
  })

  it('keeps a heat race through a pause and drops it with the drive', () => {
    const racing = applyIntent(start, { type: 'goto', screen: 'race', heat: true })
    expect(racing.heat).toBe(true)
    const back = applyIntent(applyIntent(racing, { type: 'goto', screen: 'pause' }), { type: 'goto', screen: 'race' })
    expect(back.heat).toBe(true)
    const menu = applyIntent(racing, { type: 'goto', screen: 'menu' })
    expect(menu).not.toHaveProperty('heat')
    expect(applyIntent(menu, { type: 'goto', screen: 'race' })).not.toHaveProperty('heat')
  })
})
