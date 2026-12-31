import type { RaceFrame, SurfaceId } from '../../shared/race'
import { el } from './dom'

export const MAX_TEAROFFS = 7

const SURFACE_MUD: Readonly<Record<SurfaceId, number>> = {
  tacky: 1.4,
  slick: 0.45,
  loose: 2.8,
  infield: 1.2,
}

/** How fast clay hits the helmet visor, in splats per second, from car speed, slide, surface, and wall hits. */
export function splatterRate(race: Readonly<RaceFrame>): number {
  const { car } = race
  if (car.speed < 4) return 0
  let surfaceWeight = 0
  let slipWeight = 0
  for (const wheel of car.wheels) {
    if (!wheel.onGround) continue
    surfaceWeight += SURFACE_MUD[wheel.surface]
    slipWeight += Math.min(1, Math.abs(wheel.slip) / 10)
  }
  const avgSurface = surfaceWeight / Math.max(1, car.wheels.length)
  const avgSlip = slipWeight / Math.max(1, car.wheels.length)
  const speedShare = Math.min(1, (car.speed - 4) / 26)
  const slideShare = Math.min(1, Math.abs(car.slideAngle) / 0.55)
  const scrapeBurst = car.scrape > 0 ? 4.5 : 0
  return speedShare * avgSurface * (0.25 + 1.4 * avgSlip + 1.1 * slideShare) + scrapeBurst
}

/** Mud splatters on the helmet visor and pullable tear-off strips. */
export class VisorMud {
  readonly canvas: HTMLCanvasElement
  readonly strip = el('div', 'visor-strip')
  readonly hint = el('button', 'tearoff-hint')
  private readonly ctx: CanvasRenderingContext2D | null
  private remaining = MAX_TEAROFFS
  private mud = 0
  private owed = 0
  private active = false
  private swipeTimer: number | null = null

  constructor(onTearOff?: () => void) {
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'visor-mud'
    this.canvas.width = 960
    this.canvas.height = 540
    this.ctx = this.canvas.getContext('2d')
    this.hint.type = 'button'
    this.hint.addEventListener('click', () => {
      if (this.tearOff()) onTearOff?.()
    })
    this.refreshHint()
  }

  get tearOffsLeft(): number {
    return this.remaining
  }

  get coverage(): number {
    return this.mud
  }

  setHelmetVisible(visible: boolean): void {
    this.active = visible
    this.refreshHint()
  }

  reset(): void {
    if (this.swipeTimer !== null) {
      window.clearTimeout(this.swipeTimer)
      this.swipeTimer = null
    }
    this.strip.classList.remove('peel')
    this.remaining = MAX_TEAROFFS
    this.mud = 0
    this.owed = 0
    this.clearCanvas()
    this.refreshHint()
  }

  /** Pulls one tear-off strip, clearing the visor with a quick peel animation. Returns true if a strip was pulled. */
  tearOff(): boolean {
    if (!this.active || this.remaining <= 0 || this.mud < 0.02) return false
    this.remaining--
    this.mud = 0
    this.owed = 0
    this.clearCanvas()
    this.strip.classList.remove('peel')
    void this.strip.offsetWidth
    this.strip.classList.add('peel')
    if (this.swipeTimer !== null) window.clearTimeout(this.swipeTimer)
    this.swipeTimer = window.setTimeout(() => {
      this.strip.classList.remove('peel')
      this.swipeTimer = null
    }, 260)
    this.refreshHint()
    return true
  }

  update(race: Readonly<RaceFrame>, dt: number): void {
    if (!this.active || dt <= 0) return
    if (race.events.some((event) => event.type === 'hit')) this.owed += 3
    this.owed += splatterRate(race) * dt
    while (this.owed >= 1 && this.mud < 1) {
      this.owed -= 1
      this.addSplat()
    }
    this.refreshHint()
  }

  private addSplat(): void {
    const ctx = this.ctx
    if (!ctx) return
    const { width: w, height: h } = this.canvas
    // Bias splats across the open visor area with organic clay lobes and fine flecks
    const cx = w * (0.12 + Math.random() * 0.76)
    const cy = h * (0.12 + Math.random() * 0.74)
    const r = 8 + Math.random() * 24
    const dark = Math.random() < 0.45
    ctx.save()
    ctx.fillStyle = dark ? 'rgba(46, 31, 18, 0.86)' : 'rgba(78, 52, 29, 0.80)'
    ctx.beginPath()
    const lobes = 7 + Math.floor(Math.random() * 5)
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2
      const rad = r * (0.65 + Math.random() * 0.55)
      const x = cx + Math.cos(a) * rad * (1 + (Math.random() - 0.5) * 0.35)
      const y = cy + Math.sin(a) * rad
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
    // Tiny wet clay droplets radiating out from the impact
    const drops = 3 + Math.floor(Math.random() * 6)
    for (let i = 0; i < drops; i++) {
      const a = Math.random() * Math.PI * 2
      const dist = r * (1.1 + Math.random() * 1.4)
      const dr = 1.5 + Math.random() * 4.2
      ctx.beginPath()
      ctx.ellipse(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, dr * 1.3, dr, a, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    this.mud = Math.min(1, this.mud + 0.028)
  }

  private clearCanvas(): void {
    this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  private refreshHint(): void {
    const show = this.active && this.mud >= 0.14 && this.remaining > 0
    this.hint.classList.toggle('show', show)
    if (show) this.hint.textContent = `Tear-off${typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? '' : ' [T]'} · ${this.remaining}`
  }

  dispose(): void {
    if (this.swipeTimer !== null) window.clearTimeout(this.swipeTimer)
  }
}
