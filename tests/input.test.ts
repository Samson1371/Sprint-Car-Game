import { describe, expect, it } from 'vitest'
import { inputConfig } from '../config/input'
import { GamepadInput, applyDeadZone, stickDirection, type Pad } from '../src/app/input/gamepadInput'
import { KeyboardInput } from '../src/app/input/keyboardInput'
import { MouseInput } from '../src/app/input/mouseInput'
import type { InputFrame, UiAction } from '../src/shared/view'

const FRAME = 1 / 60
const { repeat } = inputConfig

const emptyFrame = (): InputFrame => ({ actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'mouse' })

const key = (code: string, extra = {}) => ({
  code,
  repeat: false,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...extra,
})

/** Runs a device for a while and returns every action it gave. */
function actionsOver(seconds: number, device: { collect(frame: InputFrame, dt: number): boolean }): UiAction[] {
  const frame = emptyFrame()
  for (let time = 0; time < seconds; time += FRAME) device.collect(frame, FRAME)
  return frame.actions
}

function pad(change: { pressed?: number[]; axes?: number[]; triggers?: [left: number, right: number] } = {}): Pad {
  const buttons = Array.from({ length: 17 }, (_, index) => {
    const pressed = change.pressed?.includes(index) ?? false
    return { pressed, value: pressed ? 1 : 0 }
  })
  const [left, right] = change.triggers ?? [0, 0]
  buttons[6] = { pressed: left > 0, value: left }
  buttons[7] = { pressed: right > 0, value: right }
  return { connected: true, mapping: 'standard', axes: change.axes ?? [0, 0, 0, 0], buttons }
}

describe('keyboard', () => {
  it.each([
    ['ArrowUp', 'up'],
    ['ArrowDown', 'down'],
    ['ArrowLeft', 'left'],
    ['ArrowRight', 'right'],
    ['Tab', 'down'],
    ['Enter', 'accept'],
    ['Space', 'accept'],
    ['Escape', 'back'],
    ['Backspace', 'back'],
  ])('%s gives %s', (code, action) => {
    const keyboard = new KeyboardInput()
    expect(keyboard.keyDown(key(code))).toBe(true)
    expect(actionsOver(FRAME, keyboard)).toEqual([action])
  })

  it('goes back up the list with Shift+Tab', () => {
    const keyboard = new KeyboardInput()
    keyboard.keyDown(key('Tab', { shiftKey: true }))
    expect(actionsOver(FRAME, keyboard)).toEqual(['up'])
  })

  it('counts a tap that starts and ends between two frames', () => {
    const keyboard = new KeyboardInput()
    keyboard.keyDown(key('Enter'))
    keyboard.keyUp(key('Enter'))
    expect(actionsOver(FRAME, keyboard)).toEqual(['accept'])
  })

  it('waits, then repeats a held direction until it is let go', () => {
    const keyboard = new KeyboardInput()
    keyboard.keyDown(key('ArrowDown'))
    expect(actionsOver(repeat.delay * 0.8, keyboard)).toEqual(['down'])
    expect(actionsOver(1, keyboard).length).toBeGreaterThan(4)
    keyboard.keyUp(key('ArrowDown'))
    expect(actionsOver(1, keyboard)).toEqual([])
  })

  it('never repeats accept or back, even when the keyboard itself repeats', () => {
    const keyboard = new KeyboardInput()
    keyboard.keyDown(key('Enter'))
    keyboard.keyDown(key('Escape'))
    keyboard.keyDown(key('Enter', { repeat: true }))
    expect(actionsOver(3, keyboard)).toEqual(['accept', 'back'])
  })

  it('gives one repeat, not a burst, after a long stall', () => {
    const keyboard = new KeyboardInput()
    keyboard.keyDown(key('ArrowDown'))
    actionsOver(FRAME, keyboard)
    const frame = emptyFrame()
    keyboard.collect(frame, 5)
    expect(frame.actions).toEqual(['down'])
  })

  it('leaves browser shortcuts and unused keys alone', () => {
    const keyboard = new KeyboardInput()
    expect(keyboard.keyDown(key('Minus', { ctrlKey: true }))).toBe(false)
    expect(keyboard.keyDown(key('F5'))).toBe(false)
    const frame = emptyFrame()
    expect(keyboard.collect(frame, FRAME)).toBe(false)
    expect(frame).toEqual(emptyFrame())
  })

  it('lets go of everything when the window loses focus', () => {
    const keyboard = new KeyboardInput()
    keyboard.keyDown(key('KeyD'))
    keyboard.keyDown(key('ArrowDown'))
    actionsOver(FRAME, keyboard)
    keyboard.releaseAll()
    expect(keyboard.collect(emptyFrame(), 1)).toBe(false)
  })

  it('orbits and zooms by time held, not by frame count', () => {
    const turnFor = (steps: number): InputFrame => {
      const keyboard = new KeyboardInput()
      keyboard.keyDown(key('KeyD'))
      keyboard.keyDown(key('KeyW'))
      keyboard.keyDown(key('KeyE'))
      const frame = emptyFrame()
      for (let step = 0; step < steps; step++) keyboard.collect(frame, 1 / steps)
      return frame
    }
    const slow = turnFor(30)
    const fast = turnFor(144)
    expect(slow.orbitX).toBeCloseTo(inputConfig.keyboard.orbitSpeed)
    expect(slow.orbitY).toBeCloseTo(-inputConfig.keyboard.orbitSpeed)
    expect(slow.zoom).toBeCloseTo(inputConfig.keyboard.zoomSpeed)
    expect(fast.orbitX).toBeCloseTo(slow.orbitX)
  })
})

describe('mouse', () => {
  const read = (mouse: MouseInput) => {
    const frame = emptyFrame()
    return { used: mouse.collect(frame), frame }
  }

  it('orbits only during a drag that starts on the picture', () => {
    const mouse = new MouseInput()
    mouse.press(100, 100, true)
    mouse.move(150, 80)
    const { frame } = read(mouse)
    expect(frame.orbitX).toBeCloseTo(50 * inputConfig.mouse.orbitPerPixel)
    expect(frame.orbitY).toBeCloseTo(-20 * inputConfig.mouse.orbitPerPixel)

    mouse.release()
    mouse.move(300, 300)
    expect(read(mouse).frame.orbitX).toBe(0)

    mouse.press(10, 10, false)
    mouse.move(200, 10)
    expect(read(mouse).frame.orbitX).toBe(0)
  })

  it('gives each movement once', () => {
    const mouse = new MouseInput()
    mouse.press(0, 0, true)
    mouse.move(40, 0)
    read(mouse)
    expect(read(mouse)).toEqual({ used: false, frame: emptyFrame() })
  })

  it('zooms in one step for a wheel notch rolled away, in pixels or lines', () => {
    const mouse = new MouseInput()
    mouse.wheel(-100, 0)
    expect(read(mouse).frame.zoom).toBeCloseTo(1)
    mouse.wheel(-3, 1)
    expect(read(mouse).frame.zoom).toBeCloseTo(1, 1)
  })

  it('is not in use when the pointer only trembles', () => {
    const mouse = new MouseInput()
    mouse.move(100, 100)
    read(mouse)
    mouse.move(101, 100)
    expect(read(mouse).used).toBe(false)
    mouse.move(140, 100)
    expect(read(mouse).used).toBe(true)
  })
})

describe('controller', () => {
  it.each([
    [0, 'accept'],
    [1, 'back'],
    [12, 'up'],
    [13, 'down'],
    [14, 'left'],
    [15, 'right'],
  ])('button %i gives %s once', (button, action) => {
    const gamepad = new GamepadInput(() => [pad({ pressed: [button] })])
    expect(actionsOver(repeat.delay / 2, gamepad)).toEqual([action])
  })

  it('moves one step per push of the left stick, then repeats while held', () => {
    let axes = [0, 1, 0, 0]
    const gamepad = new GamepadInput(() => [pad({ axes })])
    expect(actionsOver(repeat.delay / 2, gamepad)).toEqual(['down'])
    expect(actionsOver(1, gamepad).length).toBeGreaterThan(3)
    axes = [0, 0, 0, 0]
    expect(actionsOver(1, gamepad)).toEqual([])
  })

  it('picks one direction for a diagonal push', () => {
    expect(stickDirection(0.9, 0.7, null)).toBe('right')
    expect(stickDirection(-0.6, -0.8, null)).toBe('up')
  })

  it('does not flicker when the stick hovers at the edge', () => {
    const { navigatePress, navigateRelease } = inputConfig.gamepad
    const between = (navigatePress + navigateRelease) / 2
    expect(stickDirection(between, 0, null)).toBeNull()
    expect(stickDirection(between, 0, 'right')).toBe('right')
    expect(stickDirection(navigateRelease / 2, 0, 'right')).toBeNull()
  })

  it('orbits with the right stick and zooms with the triggers', () => {
    const gamepad = new GamepadInput(() => [pad({ axes: [0, 0, 1, -1], triggers: [0, 1] })])
    const frame = emptyFrame()
    expect(gamepad.collect(frame, 1)).toBe(true)
    expect(frame.orbitX).toBeCloseTo(inputConfig.gamepad.orbitSpeed)
    expect(frame.orbitY).toBeCloseTo(-inputConfig.gamepad.orbitSpeed)
    expect(frame.zoom).toBeCloseTo(inputConfig.gamepad.zoomSpeed)

    const zoomOut = emptyFrame()
    new GamepadInput(() => [pad({ triggers: [1, 0] })]).collect(zoomOut, 1)
    expect(zoomOut.zoom).toBeCloseTo(-inputConfig.gamepad.zoomSpeed)
  })

  it('ignores a worn stick that rests off center', () => {
    const drift = inputConfig.gamepad.stickDeadZone * 0.9
    const gamepad = new GamepadInput(() => [pad({ axes: [drift, drift, drift, -drift] })])
    const frame = emptyFrame()
    expect(gamepad.collect(frame, 1)).toBe(false)
    expect(frame).toEqual(emptyFrame())
    expect(applyDeadZone(1, inputConfig.gamepad.stickDeadZone)).toBe(1)
  })

  it('works when a pad appears late, and lets go when it is unplugged', () => {
    let pads: (Pad | null)[] = [null, null]
    const gamepad = new GamepadInput(() => pads)
    expect(actionsOver(FRAME, gamepad)).toEqual([])
    pads = [null, pad({ pressed: [13] })]
    expect(actionsOver(FRAME, gamepad)).toEqual(['down'])
    pads = [null, null]
    expect(actionsOver(2, gamepad)).toEqual([])
  })

  it('skips devices that do not use the standard layout', () => {
    const gamepad = new GamepadInput(() => [{ ...pad({ pressed: [0] }), mapping: '' }])
    expect(actionsOver(FRAME, gamepad)).toEqual([])
  })
})
