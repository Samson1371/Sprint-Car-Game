import { type PerspectiveCamera, Vector3 } from 'three'
import type { InputFrame } from '../../shared/view'

/** The middle of the car. The camera circles this. */
const CENTRE = new Vector3(0, 0.98, -0.12)
/** Closer than this could touch a wing corner, further could touch a wall. */
const NEAREST = 2.75
const FURTHEST = 4.3
/** The lamps hang just above this. */
const CEILING = 3.1
/** Radians above and below level. The low end keeps the camera clear of the floor. */
const LOWEST = -0.17
const HIGHEST = 0.72
const LONG_LENS = 15
const WIDE_LENS = 54
const WIDEST_LENS = 68
const DEGREE = Math.PI / 180
const START = { turn: 0.72, rise: 0.13, zoom: 0.12 }
const ZOOM_STEP = 0.09
const EASE = 9

/** Spins and zooms round the car. Zooming in moves up to a safe distance, then narrows the lens onto the nearest part of the car. */
export class Orbit {
  private turn = START.turn
  private rise = START.rise
  private zoom = START.zoom
  private readonly shown = { ...START }
  private readonly target = new Vector3()

  reset(): void {
    Object.assign(this, START)
    Object.assign(this.shown, START)
  }

  update(input: Readonly<InputFrame>, dt: number): void {
    // Dragging right pulls the near side of the car to the right.
    this.turn -= input.orbitX
    this.rise = Math.min(HIGHEST, Math.max(LOWEST, this.rise + input.orbitY))
    this.zoom = Math.min(1, Math.max(0, this.zoom + input.zoom * ZOOM_STEP))
    const ease = 1 - Math.exp(-EASE * dt)
    this.shown.turn += (this.turn - this.shown.turn) * ease
    this.shown.rise += (this.rise - this.shown.rise) * ease
    this.shown.zoom += (this.zoom - this.shown.zoom) * ease
  }

  place(camera: PerspectiveCamera): void {
    const { turn, rise, zoom } = this.shown
    const walk = Math.min(1, zoom / 0.5)
    const wanted = FURTHEST + (NEAREST - FURTHEST) * walk
    const distance = Math.min(wanted, (CEILING - CENTRE.y) / Math.max(Math.sin(rise), 0.01))
    const flat = Math.cos(rise) * distance
    camera.position.set(CENTRE.x + Math.sin(turn) * flat, CENTRE.y + Math.sin(rise) * distance, CENTRE.z + Math.cos(turn) * flat)
    const close = Math.max(0, (zoom - 0.45) / 0.55)
    const near = Math.min(1, Math.max(0, (zoom - 0.3) / 0.45))
    const aside = near * near * (3 - 2 * near)
    // The nearest corner of the car, or the wing from above.
    this.target.set(Math.sin(turn) * 0.78, 0.46 + Math.max(0, rise) * 1.7, Math.cos(turn) * 1.45 - 0.05).sub(CENTRE).multiplyScalar(aside).add(CENTRE)
    // Further out, aim a little low so the paint plates don't cover the car.
    this.target.y -= 0.25 * (1 - walk)
    camera.up.set(0, 1, 0)
    camera.lookAt(this.target)
    // Looking down, the ceiling holds the camera closer than it wants to be. A wider lens keeps the whole wing in the picture.
    const half = Math.tan((WIDE_LENS / 2) * DEGREE) * (1 + (wanted / distance - 1) * (1 - walk))
    const widest = Math.min(WIDEST_LENS, (2 * Math.atan(half)) / DEGREE)
    camera.fov = widest + (LONG_LENS - widest) * close ** 0.8
    camera.near = 0.1
    camera.far = 40
  }
}
