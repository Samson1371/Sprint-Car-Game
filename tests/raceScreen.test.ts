import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultSettings } from '../config/settings'
import { testLapConfig } from '../config/testLap'
import { defaultTuning, tuningIds, tuningSliders } from '../config/tuning'
import { applyIntent, createAppState, hasDrive } from '../src/app/appState'
import { FrameTimer } from '../src/app/frameTimer'
import { reportLines } from '../src/app/panels/testLapReport'
import { describeTuning } from '../src/app/panels/tuningPanel'
import { RaceScreen } from '../src/app/raceScreen'
import * as core from '../src/core'
import type { AppState, Intent, UiAction, ViewStats } from '../src/shared/view'
import { raceScreen } from '../src/view/ui/raceScreens'
import { type FakeElement, useFakePage } from './support/fakePage'

beforeAll(core.loadPhysics)

const FRAME = 1 / 30

/** The app around the race screen, with a stand-in page and keyboard. */
function openGame() {
  const page = useFakePage()
  let state: AppState = createAppState({ ...defaultSettings }, 'abc1234')
  const frameTimer = new FrameTimer()
  const stats: ViewStats = { drawCalls: 1, triangles: 1, gpu: 'Test card', quality: state.settings.quality }
  const heard = new Map<string, (event: object) => void>()
  const send = (intent: Intent): void => {
    state = applyIntent(state, intent)
    if (!hasDrive(state)) race.endDrive()
  }
  const race: RaceScreen = new RaceScreen({
    core,
    host: page as unknown as HTMLElement,
    getState: () => state,
    send,
    getStats: () => stats,
    frameTimer,
  })
  const target = { addEventListener: (type: string, listener: (event: object) => void) => heard.set(`${type}${heard.has(type) ? '2' : ''}`, listener), document: { addEventListener: () => {}, hidden: false } }
  race.listen(target as unknown as Window, new AbortController().signal)
  const event = (code: string) => ({ code, repeat: false, ctrlKey: false, altKey: false, metaKey: false, preventDefault: () => {} })
  const run = (seconds: number, actions: UiAction[] = []): void => {
    for (let time = 0; time < seconds - 1e-9; time += FRAME) {
      frameTimer.recordFrame(FRAME * 1000)
      race.update(FRAME, actions)
    }
  }
  return {
    page: page as FakeElement,
    race,
    stats,
    send,
    run,
    get state() {
      return state
    },
    down: (code: string) => heard.get('keydown')!(event(code)),
    up: (code: string) => heard.get('keyup')!(event(code)),
    press(code: string) {
      this.down(code)
      this.up(code)
      run(FRAME)
    },
    /** One picture that takes this many seconds. */
    freeze(seconds: number): void {
      frameTimer.recordFrame(seconds * 1000)
      race.update(seconds, [])
    },
    /** The window loses focus. Both the keys and the race screen listen for that. */
    blur() {
      heard.get('blur')!({})
      heard.get('blur2')?.({})
    },
    disconnectGamepad() {
      heard.get('gamepaddisconnected')!({})
    },
  }
}

let game: ReturnType<typeof openGame>
beforeEach(() => {
  game = openGame()
})
afterEach(() => {
  game.race.endDrive()
  vi.unstubAllGlobals()
})

const carX = (): number => game.race.frame!.car.position.x

describe('driving, pausing and leaving (AC-1.1, 1.15)', () => {
  it('has no drive on the menu, and a live one as soon as the race screen opens', () => {
    game.run(0.1)
    expect(game.race.frame).toBeNull()
    game.send({ type: 'goto', screen: 'race' })
    game.down('ArrowUp')
    game.run(1)
    expect(game.race.frame!.car.speed).toBeGreaterThan(1)
  })

  it('pauses on Esc, lost focus, and controller disconnect, freezes the car, and carries on from there', () => {
    game.send({ type: 'goto', screen: 'race' })
    game.down('ArrowUp')
    game.run(1)
    for (const pause of [() => game.press('Escape'), () => game.blur(), () => game.disconnectGamepad()]) {
      pause()
      expect(game.state.screen).toBe('pause')
      const x = carX()
      game.run(1)
      expect(carX()).toBe(x)
      game.send({ type: 'goto', screen: 'race' })
      game.run(0.5)
      expect(carX()).toBeGreaterThan(x)
    }
  })

  it('changes the camera on C and starts a new drive after leaving to the menu', () => {
    game.send({ type: 'goto', screen: 'race' })
    game.down('ArrowUp')
    game.run(2)
    game.press('KeyC')
    expect(game.state.raceCamera).toBe('helmet')
    game.up('ArrowUp')
    game.send({ type: 'goto', screen: 'menu' })
    expect(game.race.frame).toBeNull()
    game.send({ type: 'goto', screen: 'race' })
    game.run(FRAME)
    expect(carX()).toBeCloseTo(-8, 0)
  })

  it('keeps the same frozen drive when entering the trailer and disposes it on quit', () => {
    game.send({ type: 'goto', screen: 'race' })
    game.down('ArrowUp')
    game.run(2)
    game.up('ArrowUp')
    const frame = game.race.frame!
    const x = frame.car.position.x
    // Stand in for the pit controller detecting the trailer bay on the displayed frame.
    frame.pit.atTrailer = true
    game.press('KeyE')
    expect(game.state).toMatchObject({ screen: 'garage', trailerBack: 'race' })
    expect(game.race.frame).toBe(frame)
    game.run(2)
    expect(carX()).toBe(x)
    game.send({ type: 'goto', screen: 'race' })
    expect(game.race.frame).toBe(frame)
    game.run(FRAME)
    expect(carX()).toBeGreaterThan(x)
    game.send({ type: 'goto', screen: 'garage' })
    game.send({ type: 'goto', screen: 'menu' })
    expect(game.race.frame).toBeNull()
    game.send({ type: 'goto', screen: 'race' })
    game.run(FRAME)
    expect(carX()).toBeCloseTo(-8, 0)
  })

  it('enters the trailer with a controller only when the car is at the bay', () => {
    let pressed = false
    vi.stubGlobal('navigator', { getGamepads: () => [{
      connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && pressed, value: i === 0 && pressed ? 1 : 0 })),
    }] })
    game.send({ type: 'goto', screen: 'race' })
    game.run(FRAME)
    const frame = game.race.frame!
    pressed = true
    game.run(FRAME)
    expect(game.state.screen).toBe('race')
    frame.pit.atTrailer = true
    game.run(FRAME)
    expect(game.state.screen).toBe('race') // Holding the earlier press is not a new command.
    pressed = false
    game.run(FRAME)
    frame.pit.atTrailer = true
    pressed = true
    game.run(FRAME)
    expect(game.state).toMatchObject({ screen: 'garage', trailerBack: 'race' })
    expect(game.race.frame).toBe(frame)
  })
})

describe('the F2 tuning panel (AC-1.17)', () => {
  it('has 8 to 10 sliders with the shipped car inside every range', () => {
    expect(tuningIds.length).toBeGreaterThanOrEqual(8)
    expect(tuningIds.length).toBeLessThanOrEqual(10)
    for (const id of tuningIds) {
      expect(tuningSliders[id].least).toBeLessThan(defaultTuning()[id])
      expect(tuningSliders[id].most).toBeGreaterThan(defaultTuning()[id])
    }
  })

  it('opens and closes on F2 while driving goes on, and hides on the pause screen', () => {
    game.send({ type: 'goto', screen: 'race' })
    game.run(FRAME)
    expect(game.page.find('.tuning')).toBeNull()
    game.press('F2')
    expect(game.page.find('.tuning')).not.toBeNull()
    game.down('ArrowUp')
    game.run(1)
    expect(game.race.frame!.car.speed).toBeGreaterThan(1)
    game.press('Escape')
    expect(game.page.find('.tuning')).toBeNull()
    game.send({ type: 'goto', screen: 'race' })
    game.run(FRAME)
    expect(game.page.find('.tuning')).not.toBeNull()
    game.press('F2')
    expect(game.page.find('.tuning')).toBeNull()
  })

  it('changes the car at once, and Reset brings the shipped car back', () => {
    const speedWithBite = (bite: string | null): number => {
      game.send({ type: 'goto', screen: 'race' })
      game.press('F2')
      const panel = game.page.find('.tuning')!
      const slider = panel.children.find((row) => row.textContent.includes('Throttle bite'))!.find('.fader')!
      if (bite) {
        slider.value = bite
        slider.fire('input')
      } else game.page.find('Reset')!.fire('click')
      // Part gas, where the bite matters most.
      game.down('ArrowUp')
      game.run(0.3)
      game.up('ArrowUp')
      const { speed } = game.race.frame!.car
      game.press('F2')
      game.send({ type: 'goto', screen: 'menu' })
      game.run(0.5)
      return speed
    }
    const shipped = speedWithBite(null)
    expect(speedWithBite('1.5')).not.toBeCloseTo(shipped, 3)
    expect(speedWithBite(null)).toBeCloseTo(shipped, 9)
  })

  it('copies every slider, the steering help and the build as text', () => {
    const text = describeTuning({ ...defaultTuning(), rearGrip: 1.07 }, 'abc1234', 0.8)
    expect(text.split('\n')).toHaveLength(tuningIds.length + 2)
    expect(text).toContain('build abc1234')
    expect(text).toContain('Rear grip: 107%')
    expect(text).toContain('Steering help: 80%')
  })
})

describe('the F8 test lap (AC-1.18)', () => {
  it.each(['menu', 'race', 'pause'] as const)('drives by itself from the %s screen, reports, and puts everything back', (screen) => {
    if (screen !== 'menu') game.send({ type: 'goto', screen: 'race' })
    game.send({ type: 'raceCamera', raceCamera: 'helmet' })
    game.down('ArrowUp')
    game.run(1)
    game.up('ArrowUp')
    game.send({ type: 'goto', screen })
    game.run(0.5)
    const before = game.race.frame && carX()

    game.press('F8')
    expect(game.state).toMatchObject({ screen: 'race', raceCamera: 'chase' })
    game.run(5)
    expect(game.race.frame!.car.speed).toBeGreaterThan(8)
    expect(game.page.find('.report')).toBeNull()
    game.run(testLapConfig.seconds - 4)

    expect(game.page.find('.report')!.textContent).toContain('Test card')
    expect(game.race.covered).toBe(true)
    expect(game.state).toMatchObject({ screen, raceCamera: 'helmet' })
    if (before === null) expect(game.race.frame).toBeNull()
    else expect(Math.abs(carX() - before)).toBeLessThan(0.5)
    game.run(FRAME, ['accept'])
    expect(game.page.find('.report')).toBeNull()
    expect(game.race.covered).toBe(false)
  })

  it('stops without a report on Esc and on lost focus', () => {
    game.send({ type: 'goto', screen: 'race' })
    game.run(FRAME)
    for (const stop of [() => game.press('Escape'), () => game.blur()]) {
      game.press('F8')
      game.run(2)
      stop()
      game.run(FRAME)
      expect(game.state.screen).toBe('pause')
      expect(game.page.find('.report')).toBeNull()
      expect(game.page.find('.test-lap-note')).toBeNull()
      expect(carX()).toBeCloseTo(-8, 0)
      game.send({ type: 'goto', screen: 'race' })
      game.run(FRAME)
    }
  })

  it('stands still and counts no time until the quality the player picked is on screen', () => {
    game.send({ type: 'settings', settings: { quality: 'high' } })
    game.stats.quality = 'low'
    game.press('F8')
    const start = carX()
    game.run(testLapConfig.seconds + 2)
    expect(carX()).toBe(start)
    expect(game.page.find('.test-lap-note')!.textContent).toContain('waiting')
    expect(game.page.find('.report')).toBeNull()

    // The switch itself takes a long frame. It belongs to no lap.
    game.stats.quality = 'high'
    game.freeze(3)
    game.run(testLapConfig.seconds - 1)
    expect(game.page.find('.test-lap-note')!.textContent).not.toContain('waiting')
    expect(game.page.find('.report')).toBeNull()
    game.run(1 + FRAME)
    const report = game.page.find('.report')!.textContent
    expect(report).toContain('High')
    expect(report).toContain('30.0 fps')
    expect(report).not.toContain('29.')
  })

  it('can be stopped while it waits, and starts by itself when High fails and the setting goes back to Low', () => {
    game.send({ type: 'settings', settings: { quality: 'high' } })
    game.stats.quality = 'low'
    game.press('F8')
    game.press('Escape')
    expect(game.state.screen).toBe('menu')
    expect(game.page.find('.test-lap-note')).toBeNull()
    game.press('F8')
    const start = carX()
    game.send({ type: 'settings', settings: { quality: 'low' } })
    game.run(3)
    expect(carX()).toBeGreaterThan(start + 1)
  })

  it('ignores the player’s own tuning and steering help', () => {
    const endOf = (): number => {
      game.press('F8')
      game.run(6)
      const x = carX()
      game.press('Escape')
      game.send({ type: 'goto', screen: 'race' })
      game.run(FRAME)
      return x
    }
    game.send({ type: 'goto', screen: 'race' })
    const shipped = endOf()
    game.press('F2')
    const slider = game.page.find('.tuning')!.find('.fader')!
    slider.value = '0.7'
    slider.fire('input')
    game.send({ type: 'settings', settings: { steeringHelp: 0 } })
    expect(endOf()).toBe(shipped)
    expect(game.state.settings.steeringHelp).toBe(0)
  })

  it('names the build, quality, graphics card, average and slowest 1%', () => {
    expect(reportLines({ buildId: 'abc1234', quality: 'low', gpu: 'Some card', frames: { averageFps: 41.26, slowest1PercentFps: 30 } })).toEqual([
      ['Build', 'abc1234'],
      ['Quality', 'Low'],
      ['Graphics card', 'Some card'],
      ['Average', '41.3 fps'],
      ['Slowest 1%', '30.0 fps'],
    ])
  })
})

describe('heat race finish buttons', () => {
  it('supports keyboard and gamepad navigation between Race again and Menu once finished', () => {
    const sent: Intent[] = []
    const screen = raceScreen((intent) => sent.push(intent))
    const frame = core.createRaceFrame()
    frame.heat = { countdown: 0, lap: 5, laps: 5, place: 1, field: 4, finished: { place: 1, seconds: 82.5 }, bots: [] }
    screen.showRace(frame)

    // A press just after the flag, such as a habit tap of the brake, does nothing.
    screen.choices.act('accept')
    expect(sent).toEqual([])
    screen.showRace(frame, undefined, 'truck', 2)

    // Default highlight is Race again (index 0)
    screen.choices.act('accept')
    expect(sent).toEqual([
      { type: 'goto', screen: 'menu' },
      { type: 'goto', screen: 'race', heat: true },
    ])

    // Moving right highlights Menu (index 1)
    sent.length = 0
    screen.choices.act('right')
    screen.choices.act('accept')
    expect(sent).toEqual([{ type: 'goto', screen: 'menu' }])

    // Back returns to Menu
    sent.length = 0
    screen.choices.act('back')
    expect(sent).toEqual([{ type: 'goto', screen: 'menu' }])
  })
})
