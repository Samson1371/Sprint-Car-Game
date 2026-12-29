import { describe, expect, it } from 'vitest'
import type { Pad } from '../src/app/input/gamepadInput'
import { type RaceCommand, RaceKeys } from '../src/app/input/raceKeys'
import { RacePad } from '../src/app/input/racePad'
import { defaultTuning } from '../config/tuning'
import { createDriverInput, loadPhysics, Simulation, STEP } from '../src/core'
import { KeyRamp } from '../src/core/keyRamp'

const key = (code: string, extra = {}) => ({ code, repeat: false, ctrlKey: false, altKey: false, metaKey: false, ...extra })
const none = { left: false, right: false, gas: false, brake: false }

function held(keys: RaceKeys) {
  const { keys: now } = createDriverInput()
  keys.readHeld(now)
  return now
}
function pressed(keys: RaceKeys): RaceCommand[] {
  const commands: RaceCommand[] = []
  keys.drain(commands)
  return commands
}

describe('driving on keys (AC-1.14)', () => {
  it.each([
    ['ArrowLeft', 'left'],
    ['KeyA', 'left'],
    ['ArrowRight', 'right'],
    ['KeyD', 'right'],
    ['ArrowUp', 'gas'],
    ['KeyW', 'gas'],
    ['ArrowDown', 'brake'],
    ['KeyS', 'brake'],
    ['Space', 'brake'],
  ])('%s is %s until it is let go', (code, control) => {
    const keys = new RaceKeys()
    expect(keys.keyDown(key(code))).toBe(true)
    expect(held(keys)).toEqual({ ...none, [control]: true })
    keys.keyUp({ code })
    expect(held(keys)).toEqual(none)
  })

  it.each([
    ['Escape', 'pause'],
    ['KeyC', 'camera'],
    ['KeyR', 'reset'],
    ['F2', 'tuning'],
    ['F8', 'testLap'],
  ])('%s gives %s once, however long it is held', (code, command) => {
    const keys = new RaceKeys()
    keys.keyDown(key(code))
    keys.keyDown(key(code, { repeat: true }))
    expect(pressed(keys)).toEqual([command])
    expect(pressed(keys)).toEqual([])
  })

  it('keeps steering while one of two keys for it is still down', () => {
    const keys = new RaceKeys()
    keys.keyDown(key('KeyA'))
    keys.keyDown(key('ArrowLeft'))
    keys.keyUp({ code: 'KeyA' })
    expect(held(keys).left).toBe(true)
  })

  it('leaves browser shortcuts and other keys alone', () => {
    const keys = new RaceKeys()
    expect(keys.keyDown(key('KeyR', { ctrlKey: true }))).toBe(false)
    expect(keys.keyDown(key('KeyQ'))).toBe(false)
    expect(pressed(keys)).toEqual([])
  })

  it('ramps a held key up and lets go faster than it came', () => {
    const ramp = new KeyRamp()
    const left = { ...none, left: true }
    ramp.step(left, 1, 0.1)
    expect(ramp.steer).toBeGreaterThan(0.1)
    expect(ramp.steer).toBeLessThan(1)
    const { steer } = ramp
    ramp.step(none, 1, 0.1)
    expect(ramp.steer).toBe(0)
    for (let i = 0; i < 10; i++) ramp.step(left, 1, 0.1)
    expect(ramp.steer).toBe(1)
    expect(steer).toBeLessThan(0.5)
  })

  // AC-1.17. Seconds a key takes to turn the front wheels of a rolling car 90% of the way, and to straighten them.
  it('turns in and straightens faster or slower with the Steering speed slider', async () => {
    await loadPhysics()
    const times = [0.5, 1, 2].map((steeringSpeed) => {
      const simulation = new Simulation({ seed: 1, steeringHelp: 0, tuning: { ...defaultTuning(), steeringSpeed } })
      const input = createDriverInput()
      const stepsUntil = (done: (steer: number) => boolean): number => {
        let steps = 0
        do simulation.step(input)
        while (++steps < 600 && !done(simulation.frame.car.steer))
        return steps * STEP
      }
      input.keys = { ...none, left: true }
      stepsUntil(() => false)
      const full = simulation.frame.car.steer
      input.keys = none
      const straighten = stepsUntil((angle) => angle < 0.1 * full)
      stepsUntil(() => false)
      input.keys = { ...none, left: true }
      const turnIn = stepsUntil((angle) => angle > 0.9 * full)
      simulation.dispose()
      return { turnIn, straighten }
    })
    const [slow, normal, fast] = times as [(typeof times)[0], (typeof times)[0], (typeof times)[0]]
    for (const way of ['turnIn', 'straighten'] as const) {
      expect(slow[way]).toBeGreaterThan(1.5 * normal[way])
      expect(fast[way]).toBeLessThan(normal[way] / 1.5)
    }
  })
})

describe('driving on a controller (AC-1.14)', () => {
  function pad({ stick = 0, gas = 0, brake = 0, down = [] as number[] } = {}): Pad {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }))
    buttons[6] = { pressed: brake > 0, value: brake }
    buttons[7] = { pressed: gas > 0, value: gas }
    return { connected: true, mapping: 'standard', axes: [stick, 0, 0, 0], buttons }
  }
  /** Reads pads one picture after the other. Returns the last input and every command. */
  function readAll(...pictures: (Pad | null)[][]) {
    let now: (Pad | null)[] = []
    const racePad = new RacePad(() => now)
    const input = createDriverInput()
    const commands: RaceCommand[] = []
    for (now of pictures) racePad.read(input, commands)
    return { input, commands }
  }

  it('steers with the left stick, and left is positive', () => {
    expect(readAll([pad({ stick: -1 })]).input.steer).toBeCloseTo(1)
    expect(readAll([pad({ stick: 1 })]).input.steer).toBeCloseTo(-1)
    const half = readAll([pad({ stick: 0.5 })]).input.steer
    expect(half).toBeLessThan(-0.2)
    expect(half).toBeGreaterThan(-0.8)
  })

  it('has gas on the right trigger and brake on the left, by how far they are pulled', () => {
    const { input } = readAll([pad({ gas: 0.6, brake: 1 })])
    expect(input.gas).toBeGreaterThan(0.4)
    expect(input.gas).toBeLessThan(0.8)
    expect(input.brake).toBeCloseTo(1)
  })

  it('lets go of everything when it is unplugged', () => {
    expect(readAll([pad({ stick: 1, gas: 1 })], [null]).input).toMatchObject({ steer: 0, gas: 0, brake: 0 })
  })

  it('pauses, changes camera and resets once for each press', () => {
    const all = pad({ down: [9, 3, 2] })
    expect(readAll([all], [all], [all]).commands.toSorted()).toEqual(['camera', 'pause', 'reset'])
    expect(readAll([all], [pad()], [all]).commands).toHaveLength(6)
  })

  it('enters the trailer with A and stages a push with Select, once per press', () => {
    const pitButtons = pad({ down: [0, 8] })
    expect(readAll([pitButtons], [pitButtons], [pad()], [pitButtons]).commands).toEqual([
      'enterTrailer', 'stagePush', 'enterTrailer', 'stagePush',
    ])
    expect(readAll([{ ...pitButtons, mapping: '' }]).commands).toEqual([])
  })

  it('ignores the noise of a stick at rest', () => {
    expect(readAll([pad({ stick: 0.05, gas: 0.02 })]).input).toMatchObject({ steer: 0, gas: 0 })
  })
})
