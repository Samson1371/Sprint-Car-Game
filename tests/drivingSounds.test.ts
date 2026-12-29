import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RaceFrame } from '../src/shared/race'

const mocks = vi.hoisted(() => ({ engine: vi.fn(), wall: vi.fn(), tiresUpdate: vi.fn() }))
vi.mock('../src/view/audio/engine', () => ({ Engine: { load: mocks.engine } }))
vi.mock('../src/view/audio/wall', () => ({ Wall: { load: mocks.wall } }))
vi.mock('../src/view/audio/tires', () => ({ Tires: class { update = mocks.tiresUpdate } }))

import { DrivingSounds } from '../src/view/audio/drivingSounds'

class Gain {
  gain = { setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn() }
  connect = vi.fn()
}

const context = { currentTime: 1 } as BaseAudioContext
const race = { pit: { engineLit: true }, car: {}, events: [{ type: 'hit', speed: 5 }] } as unknown as RaceFrame
const tick = async () => { await Promise.resolve(); await Promise.resolve() }

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

describe('partial driving audio', () => {
  it('keeps engine and tires working if wall recording fails', async () => {
    vi.stubGlobal('GainNode', Gain)
    const engine = { update: vi.fn(), loudness: 0.6 }, failed = vi.fn()
    mocks.engine.mockResolvedValue(engine)
    mocks.wall.mockRejectedValue(new Error('wall'))
    const sounds = new DrivingSounds(context, {} as AudioNode, failed)
    await tick()
    sounds.update(race)
    expect(failed).toHaveBeenCalledOnce()
    expect(engine.update).toHaveBeenCalledOnce()
    expect(mocks.tiresUpdate).toHaveBeenCalledOnce()
  })

  it('keeps tires and wall audible if engine recording fails', async () => {
    const gains: Gain[] = []
    vi.stubGlobal('GainNode', class extends Gain { constructor() { super(); gains.push(this) } })
    const wall = { update: vi.fn(), hit: vi.fn() }, failed = vi.fn()
    mocks.engine.mockRejectedValue(new Error('engine'))
    mocks.wall.mockResolvedValue(wall)
    const sounds = new DrivingSounds(context, {} as AudioNode, failed)
    await tick()
    sounds.update(race)
    expect(failed).toHaveBeenCalledOnce()
    expect(mocks.tiresUpdate).toHaveBeenCalledOnce()
    expect(wall.update).toHaveBeenCalledOnce()
    expect(wall.hit).toHaveBeenCalledWith(5)
    expect(gains[1]!.gain.setTargetAtTime).toHaveBeenCalledWith(1, 1, expect.any(Number))
  })

  it('uses the engine without waiting for the wall download', async () => {
    vi.stubGlobal('GainNode', Gain)
    const engine = { update: vi.fn(), loudness: 0.6 }
    mocks.engine.mockResolvedValue(engine)
    mocks.wall.mockReturnValue(new Promise(() => {}))
    const sounds = new DrivingSounds(context, {} as AudioNode, vi.fn())
    await tick()
    sounds.update(race)
    expect(engine.update).toHaveBeenCalledOnce()
    expect(mocks.tiresUpdate).toHaveBeenCalledOnce()
  })
})