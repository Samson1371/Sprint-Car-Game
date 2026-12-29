import { describe, expect, it, vi } from 'vitest'
import { GamepadInput, type Pad } from '../src/app/input/gamepadInput'
import { KeyboardInput } from '../src/app/input/keyboardInput'
import { reloadOnAccept, showStartFailure, startResources } from '../src/app/startFailure'
import type { InputFrame } from '../src/shared/view'

/** Stands in for the page element the game draws into. */
function hostHolding(text: string) {
  return {
    textContent: text,
    style: { color: '' },
    hasChildNodes: () => text !== '',
  }
}

describe('when the view fails to load', () => {
  it("leaves the view's own card alone", () => {
    const host = hostHolding('The car model did not load.')
    showStartFailure(host)
    expect(host.textContent).toBe('The car model did not load.')
    expect(host.style.color).toBe('')
  })

  it('writes a plain message on an empty page', () => {
    const host = hostHolding('')
    showStartFailure(host)
    expect(host.textContent).toMatch(/could not start/)
    expect(host.style.color).toBe('#fff')
  })

  it('can replace a loading screen with actionable failure text', () => {
    const host = hostHolding('Loading')
    showStartFailure(host, true)
    expect(host.textContent).toMatch(/could not start.*reload/i)
  })
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

describe('concurrent startup', () => {
  it('reports a physics failure immediately and disposes a late view', async () => {
    const core = deferred<void>(), view = deferred<{ dispose(): void }>()
    const report = vi.fn(), dispose = vi.fn(), error = new Error('physics')
    const start = startResources(core.promise, view.promise, report)
    core.reject(error)
    await expect(start).rejects.toBe(error)
    expect(report).toHaveBeenCalledOnce()
    view.resolve({ dispose })
    await view.promise
    await Promise.resolve()
    expect(dispose).toHaveBeenCalledOnce()
  })

  it('disposes an already loaded view on physics failure', async () => {
    const core = deferred<void>(), dispose = vi.fn(), report = vi.fn()
    const start = startResources(core.promise, Promise.resolve({ dispose }), report)
    await Promise.resolve()
    core.reject(new Error('physics'))
    await expect(start).rejects.toThrow('physics')
    expect(dispose).toHaveBeenCalledOnce()
    expect(report).toHaveBeenCalledOnce()
  })

  it('does not replace an earlier specific view error when physics later fails', async () => {
    const core = deferred<void>(), view = deferred<{ dispose(): void }>(), report = vi.fn()
    const start = startResources(core.promise, view.promise, report)
    view.reject(new Error('view'))
    await expect(start).rejects.toThrow('view')
    core.reject(new Error('physics'))
    await Promise.resolve()
    expect(report).not.toHaveBeenCalled()
  })
})

describe('reloading from a failure card', () => {
  const A = 0
  const B = 1
  const DPAD_DOWN = 13

  /** A failure page with a keyboard and a controller, counting how often it asks to reload. */
  function openCard(heldButtons: number[] = []) {
    const keyboard = new KeyboardInput()
    let pads: (Pad | null)[] = []
    const gamepad = new GamepadInput(() => pads, true)
    let reloads = 0
    const checkInput = reloadOnAccept(
      () => {
        const frame: InputFrame = { actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'keyboard' }
        keyboard.collect(frame, 0)
        gamepad.collect(frame, 0)
        return frame
      },
      () => reloads++,
    )
    const card = {
      hold(...pressed: number[]) {
        const buttons = Array.from({ length: 17 }, (_, index) => ({ pressed: pressed.includes(index), value: pressed.includes(index) ? 1 : 0 }))
        pads = [{ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons }]
        for (let frame = 0; frame < 30; frame++) checkInput()
      },
      key(code: string, repeat = false) {
        keyboard.keyDown({ code, repeat, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false })
        checkInput()
      },
      letGo(code: string) {
        keyboard.keyUp({ code })
        checkInput()
      },
      reloads: () => reloads,
    }
    card.hold(...heldButtons)
    return card
  }

  it.each(['Enter', 'NumpadEnter', 'Space'])('%s reloads once, however often it is pressed', (code) => {
    const card = openCard()
    card.key(code)
    expect(card.reloads()).toBe(1)
    card.letGo(code)
    card.key(code)
    expect(card.reloads()).toBe(1)
  })

  it('controller A reloads once, even while it stays down', () => {
    const card = openCard()
    card.hold(A)
    expect(card.reloads()).toBe(1)
  })

  it('still reloads after Tab', () => {
    const card = openCard()
    card.key('Tab')
    card.letGo('Tab')
    expect(card.reloads()).toBe(0)
    card.key('Enter')
    expect(card.reloads()).toBe(1)
  })

  it('does nothing for any other action', () => {
    const card = openCard()
    for (const code of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Escape', 'Backspace', 'KeyD', 'KeyE']) card.key(code)
    card.hold(B, DPAD_DOWN)
    expect(card.reloads()).toBe(0)
  })

  it('ignores Enter still held from before the reload, until it is pressed again', () => {
    const card = openCard()
    // A page that opens under a held key hears only the keyboard's own repeats.
    for (let repeats = 0; repeats < 30; repeats++) card.key('Enter', true)
    expect(card.reloads()).toBe(0)
    card.letGo('Enter')
    card.key('Enter')
    expect(card.reloads()).toBe(1)
  })

  it('ignores controller A still held from before the reload, until it is pressed again', () => {
    const card = openCard([A])
    expect(card.reloads()).toBe(0)
    card.hold()
    expect(card.reloads()).toBe(0)
    card.hold(A)
    expect(card.reloads()).toBe(1)
  })
})
