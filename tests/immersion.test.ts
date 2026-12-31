import { describe, expect, it } from 'vitest'
import { createDriverInput, createRaceFrame } from '../src/core'
import { RaceKeys, type RaceCommand } from '../src/app/input/raceKeys'
import { RacePad } from '../src/app/input/racePad'
import { RaceFlag } from '../src/view/ui/raceFlag'
import { splatterRate } from '../src/view/ui/visorMud'

describe('dirt-track immersion', () => {
  it('tracks green, yellow caution, checkered new best, and white hot-pace flags', () => {
    const flag = new RaceFlag()
    const frame = createRaceFrame()

    // Starts on flashing green flag
    const start = flag.update(frame, 0.1)
    expect(start.flag).toBe('green')
    expect(start.flash).toBe(true)

    // Hard wall hit triggers yellow caution
    frame.events.push({ type: 'hit', speed: 6, at: { x: 0, y: 0, z: 0 } })
    const caution = flag.update(frame, 0.1)
    expect(caution.flag).toBe('yellow')
    expect(caution.label).toBe('Caution')
    expect(caution.flash).toBe(true)

    // New best lap triggers checkered flag
    frame.events.length = 0
    frame.lap.best = 16.5
    const checkered = flag.update(frame, 0.1)
    expect(checkered.flag).toBe('checkered')
    expect(checkered.label).toBe('New best!')

    // After hold expires on a hot-pace lap, shows white flag
    frame.lap.current = 12.0
    const white = flag.update(frame, 5.0)
    expect(white.flag).toBe('white')
    expect(white.label).toBe('Hot pace')

    // Reset returns to green
    flag.reset()
    expect(flag.update(createRaceFrame(), 0.1).flag).toBe('green')
  })

  it('splatters helmet visor mud faster on loose cushion dirt and wall scrapes than on slick', () => {
    const standing = createRaceFrame()
    expect(splatterRate(standing)).toBe(0)

    const slick = createRaceFrame()
    slick.car.speed = 24
    slick.car.slideAngle = 0.35
    for (const w of slick.car.wheels) {
      w.onGround = true
      w.surface = 'slick'
      w.slip = 6
    }

    const loose = createRaceFrame()
    loose.car.speed = 24
    loose.car.slideAngle = 0.35
    for (const w of loose.car.wheels) {
      w.onGround = true
      w.surface = 'loose'
      w.slip = 6
    }

    expect(splatterRate(loose)).toBeGreaterThan(splatterRate(slick) * 4)

    loose.car.scrape = 0.5
    expect(splatterRate(loose)).toBeGreaterThan(8)
  })

  it('maps KeyT and controller LB (button 4) to the tearOff race command', () => {
    const keys = new RaceKeys()
    const keyCommands: RaceCommand[] = []
    expect(keys.keyDown({ code: 'KeyT', repeat: false, ctrlKey: false, altKey: false, metaKey: false })).toBe(true)
    keys.drain(keyCommands)
    expect(keyCommands).toEqual(['tearOff'])

    const buttons = Array.from({ length: 10 }, (_, i) => ({ pressed: i === 4, value: i === 4 ? 1 : 0 }))
    const pad = new RacePad(() => [{ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons }])
    const padCommands: RaceCommand[] = []
    pad.read(createDriverInput(), padCommands)
    expect(padCommands).toEqual(['tearOff'])
  })

  it('shows Grid, Green flag, final-lap White flag, and Checkered flag during a heat race', () => {
    const flag = new RaceFlag()
    const frame = createRaceFrame()
    frame.heat = { countdown: 2.5, lap: 1, laps: 5, place: 4, field: 4, finished: null, bots: [] }

    // Steady yellow on the grid during countdown
    const grid = flag.update(frame, 0.1)
    expect(grid).toEqual({ flag: 'yellow', label: 'Grid', flash: false })

    // Green flag drops when countdown hits 0
    frame.heat.countdown = 0
    const green = flag.update(frame, 0.1)
    expect(green).toEqual({ flag: 'green', label: 'Green flag', flash: true })

    // Final lap shows white flag
    frame.heat.lap = 5
    const white = flag.update(frame, 3.0)
    expect(white).toEqual({ flag: 'white', label: 'White flag', flash: true })

    // Crossing the finish line shows checkered flag
    frame.heat.finished = { place: 1, seconds: 84.2 }
    const checkered = flag.update(frame, 0.1)
    expect(checkered).toEqual({ flag: 'checkered', label: 'Checkered', flash: true })
  })
})
