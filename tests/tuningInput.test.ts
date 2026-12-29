import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultTuning, tuningIds, tuningSliders } from '../config/tuning'
import { KeyboardInput } from '../src/app/input/keyboardInput'
import { RaceKeys, type RaceCommand } from '../src/app/input/raceKeys'
import { TuningPanel } from '../src/app/panels/tuningPanel'
import { createDriverInput } from '../src/core'
import type { InputFrame } from '../src/shared/view'
import { type FakeElement, useFakePage } from './support/fakePage'

/** Dispatch to both capture listeners, as the browser does, without emulating native widget behavior. */
function listeners() {
  const callbacks = new Map<string, ((event: any) => void)[]>()
  const capture = new Map<string, boolean[]>()
  let panelOpen = false
  const window = {
    document: { querySelector: () => panelOpen ? {} : null },
    addEventListener(type: string, callback: (event: any) => void, options?: { capture?: boolean }) {
      callbacks.set(type, [...callbacks.get(type) ?? [], callback])
      capture.set(type, [...capture.get(type) ?? [], options?.capture === true])
    },
  }
  const menu = { closest: () => null }
  const panel = { closest: (selector: string) => selector === '.tuning' ? {} : null }
  const dispatch = (type: string, code = '', inside = false, extra = {}) => {
    let prevented = false
    const event = { code, target: inside ? panel : menu, repeat: false, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false,
      preventDefault: () => { prevented = true }, ...extra }
    for (const callback of callbacks.get(type) ?? []) callback(event)
    return prevented
  }
  return { window: window as unknown as Window, dispatch, capture, open: (open: boolean) => { panelOpen = open } }
}

const frame = (): InputFrame => ({ actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'keyboard' })

afterEach(() => vi.unstubAllGlobals())

describe('tuning keyboard input', () => {
  it('lets Tab reach the panel and native controls use navigation and activation keys', () => {
    const page = listeners()
    const keyboard = new KeyboardInput()
    const race = new RaceKeys()
    const signal = new AbortController().signal
    keyboard.listen(page.window, signal)
    race.listen(page.window, signal)

    expect(page.capture.get('keydown')).toEqual([true, true])
    expect(page.capture.get('keyup')).toEqual([true, true])
    page.open(true)
    expect(page.dispatch('keydown', 'Tab')).toBe(false)
    expect(page.dispatch('keyup', 'Tab', true)).toBe(false)
    page.dispatch('focusin', '', true)
    for (const code of ['Tab', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Space', 'Enter', 'KeyW', 'KeyR', 'KeyP', 'F8']) {
      expect(page.dispatch('keydown', code, true), code).toBe(false)
      expect(page.dispatch('keyup', code, true), code).toBe(false)
    }
    expect(page.dispatch('keydown', 'Tab', true, { shiftKey: true })).toBe(false)
    const input = createDriverInput()
    race.readHeld(input.keys)
    expect(input.keys).toEqual({ left: false, right: false, gas: false, brake: false })
    const commands: RaceCommand[] = []
    race.drain(commands)
    expect(commands).toEqual([])
    const menuInput = frame()
    keyboard.collect(menuInput, 1)
    expect(menuInput).toEqual(frame())

    expect(page.dispatch('keydown', 'F2', true)).toBe(true)
    expect(page.dispatch('keydown', 'Escape', true)).toBe(true)
    race.drain(commands)
    expect(commands).toEqual(['tuning', 'pause'])
  })

  it('clears previously held and queued inputs on panel focus, and preserves menu handling outside', () => {
    const page = listeners()
    const keyboard = new KeyboardInput()
    const race = new RaceKeys()
    const signal = new AbortController().signal
    keyboard.listen(page.window, signal)
    race.listen(page.window, signal)
    expect(page.dispatch('keydown', 'ArrowUp')).toBe(true)
    page.dispatch('keydown', 'KeyR')
    page.open(true)
    page.dispatch('focusin', '', true)
    const input = createDriverInput()
    race.readHeld(input.keys)
    expect(input.keys.gas).toBe(false)
    const commands: RaceCommand[] = []
    race.drain(commands)
    expect(commands).toEqual([])
    const menuInput = frame()
    keyboard.collect(menuInput, 1)
    expect(menuInput.actions).toEqual([])
    page.dispatch('keyup', 'ArrowUp', true)
    page.open(false)
    expect(page.dispatch('keydown', 'Tab')).toBe(true)
    const after = frame()
    keyboard.collect(after, 0)
    expect(after.actions).toEqual(['down'])
  })

  it('resumes driving only after focus leaves the controls and a new key is pressed', () => {
    const page = listeners()
    const race = new RaceKeys()
    race.listen(page.window, new AbortController().signal)
    page.dispatch('keydown', 'KeyW')
    page.open(true)
    page.dispatch('focusin', '', true)
    page.dispatch('keydown', 'ArrowLeft', true)
    const input = createDriverInput()
    race.readHeld(input.keys)
    expect(input.keys).toEqual({ left: false, right: false, gas: false, brake: false })
    page.dispatch('keyup', 'KeyW', true)
    page.dispatch('keyup', 'ArrowLeft', true)
    page.dispatch('focusin')
    page.dispatch('keydown', 'ArrowLeft')
    race.readHeld(input.keys)
    expect(input.keys).toEqual({ left: true, right: false, gas: false, brake: false })
  })

  it('makes sliders and buttons tabbable and shows descriptions on focus', () => {
    const page = useFakePage()
    const tuning = defaultTuning()
    const panel = new TuningPanel(tuning, () => 'settings')
    page.append(panel.element as unknown as FakeElement)
    const row = page.find('.tuning-row')!
    const slider = row.find('.fader')! as FakeElement & { tabIndex: number }
    const reset = page.find('Reset')! as FakeElement & { tabIndex: number }
    const copy = page.find('Copy settings')! as FakeElement & { tabIndex: number }
    expect(slider.tabIndex).toBe(0)
    expect(reset.tabIndex).toBe(0)
    expect(copy.tabIndex).toBe(0)
    slider.fire('focus')
    expect(page.find('.tuning-about')!.textContent).toBe(tuningSliders[tuningIds[0]!].about)
    slider.value = '1.2'
    slider.fire('input')
    expect(tuning[tuningIds[0]!]).toBe(1.2)
    reset.fire('click')
    expect(tuning).toEqual(defaultTuning())
  })
})