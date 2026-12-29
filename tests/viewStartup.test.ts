import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppState } from '../src/shared/view'

const mocks = vi.hoisted(() => ({ stage: vi.fn(), ready: vi.fn(), cards: [] as (string | null)[], pictures: [] as any[] }))
vi.mock('../src/view/ui/overlay', () => ({ Overlay: class {
  setCard(card: string | null) { mocks.cards.push(card) }
  ready = mocks.ready
  update() { return {} }
  setNotes() {}
  dispose() {}
} }))
vi.mock('../src/view/render/picture', () => ({ Picture: class {
  lost = false
  renderer = {}
  onLost = () => {}
  onRestored = () => {}
  resize() {}
  dispose = vi.fn()
  constructor() { mocks.pictures.push(this) }
} }))
vi.mock('../src/view/stageSwitch', () => ({ StageSwitch: { start: mocks.stage } }))
vi.mock('../src/view/audio/sound', () => ({ Sound: class { failed = false; update() {}; dispose() {} } }))

import { createView } from '../src/view'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
const host = { clientWidth: 100, clientHeight: 100 } as HTMLElement
const state = { buildId: 'test', screen: 'menu', settings: { quality: 'low', volume: 1 } } as AppState
const stage = () => ({ stage: { quality: 'low', draw: vi.fn(), redraw: vi.fn() }, note: '', update: vi.fn(), dispose: vi.fn() })

beforeEach(() => { mocks.cards.length = 0; mocks.pictures.length = 0; vi.resetAllMocks() })

describe('view startup', () => {
  it('keeps the lost card visible if context is lost while assets load', async () => {
    const loading = deferred<ReturnType<typeof stage>>()
    mocks.stage.mockReturnValue(loading.promise)
    mocks.ready.mockResolvedValue(undefined)
    const send = vi.fn(), pending = createView(host, state, send)
    const picture = mocks.pictures[0]
    picture.lost = true
    picture.onLost()
    const loaded = stage()
    loading.resolve(loaded)
    const view = await pending
    expect(mocks.cards.at(-1)).toBe('lost')
    expect(loaded.stage.draw).not.toHaveBeenCalled()
    picture.lost = false
    picture.onRestored()
    expect(loaded.stage.redraw).toHaveBeenCalledOnce()
    expect(mocks.cards.at(-1)).toBeNull()
    view.dispose()
  })

  it('releases a stage that completes after font loading fails', async () => {
    const loading = deferred<ReturnType<typeof stage>>()
    mocks.stage.mockReturnValue(loading.promise)
    mocks.ready.mockRejectedValue(new Error('fonts'))
    await expect(createView(host, state, vi.fn())).rejects.toThrow('fonts')
    const picture = mocks.pictures[0], loaded = stage()
    expect(picture.dispose).not.toHaveBeenCalled()
    loading.resolve(loaded)
    await loading.promise
    await Promise.resolve()
    await Promise.resolve()
    expect(loaded.dispose).toHaveBeenCalledOnce()
    expect(picture.dispose).toHaveBeenCalledOnce()
    expect(mocks.cards.at(-1)).toBe('no-files')
  })

  it('redraws a loaded stage restored while fonts are still pending', async () => {
    const fonts = deferred<void>(), loaded = stage()
    mocks.stage.mockResolvedValue(loaded)
    mocks.ready.mockReturnValue(fonts.promise)
    const pending = createView(host, state, vi.fn())
    await Promise.resolve()
    const picture = mocks.pictures[0]
    picture.lost = true
    picture.onLost()
    picture.lost = false
    picture.onRestored()
    expect(loaded.stage.redraw).toHaveBeenCalledOnce()
    expect(mocks.cards.at(-1)).toBe('loading')
    fonts.resolve()
    const view = await pending
    expect(mocks.cards.at(-1)).toBeNull()
    view.dispose()
  })
})