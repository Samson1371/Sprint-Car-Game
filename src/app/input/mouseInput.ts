import { inputConfig } from '../../../config/input'
import type { InputFrame } from '../../shared/view'

const LEFT_BUTTON = 0

function isCanvas(target: EventTarget | null): boolean {
  return target instanceof HTMLCanvasElement
}

/** Drags and wheel over the 3D picture. Clicks on menu items are the view's own events. */
export class MouseInput {
  private dragging = false
  private lastX = 0
  private lastY = 0
  private dragX = 0
  private dragY = 0
  private wheelSteps = 0
  private distanceMoved = 0
  private pressed = false

  listen(target: Window, signal: AbortSignal): void {
    const options = { capture: true, signal }
    target.addEventListener(
      'pointerdown',
      (event) => this.press(event.clientX, event.clientY, event.button === LEFT_BUTTON && isCanvas(event.target)),
      options,
    )
    target.addEventListener('pointermove', (event) => this.move(event.clientX, event.clientY), options)
    target.addEventListener('pointerup', () => this.release(), options)
    target.addEventListener('pointercancel', () => this.release(), options)
    // Not in capture mode: that would also catch a button inside the page losing focus.
    target.addEventListener('blur', () => this.release(), { signal })
    target.addEventListener(
      'wheel',
      (event) => {
        if (!isCanvas(event.target)) return
        // Stops a trackpad pinch from zooming the whole page.
        event.preventDefault()
        this.wheel(event.deltaY, event.deltaMode)
      },
      { ...options, passive: false },
    )
  }

  press(x: number, y: number, startsDrag: boolean): void {
    this.pressed = true
    this.dragging = startsDrag
    this.lastX = x
    this.lastY = y
  }

  move(x: number, y: number): void {
    const dx = x - this.lastX
    const dy = y - this.lastY
    this.lastX = x
    this.lastY = y
    this.distanceMoved += Math.abs(dx) + Math.abs(dy)
    if (!this.dragging) return
    this.dragX += dx
    this.dragY += dy
  }

  release(): void {
    this.dragging = false
  }

  /** deltaMode is the browser's unit: 0 pixels, 1 lines, 2 pages. */
  wheel(delta: number, deltaMode: number): void {
    const { wheelPixelsPerLine, wheelPixelsPerStep } = inputConfig.mouse
    const pixelsPerUnit = deltaMode === 0 ? 1 : deltaMode === 1 ? wheelPixelsPerLine : wheelPixelsPerStep
    // Rolling the wheel away from you is negative in the browser, and means zoom in.
    this.wheelSteps -= (delta * pixelsPerUnit) / wheelPixelsPerStep
  }

  /** Adds this frame's input. Returns true if the mouse was used. */
  collect(frame: InputFrame): boolean {
    const used = this.pressed || this.wheelSteps !== 0 || this.distanceMoved >= inputConfig.mouse.moveThreshold
    frame.orbitX += this.dragX * inputConfig.mouse.orbitPerPixel
    frame.orbitY += this.dragY * inputConfig.mouse.orbitPerPixel
    frame.zoom += this.wheelSteps
    this.dragX = 0
    this.dragY = 0
    this.wheelSteps = 0
    this.distanceMoved = 0
    this.pressed = false
    return used
  }
}
