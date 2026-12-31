import { raceConfig } from '../../../config/race'
import { trackConfig } from '../../../config/track'
import type { HeatFrame, RaceEvent, Vec3 } from '../../shared/race'
import type { Car } from '../car/car'
import { clamp, headingOf } from '../math'
import { LAP_LENGTH, placeAt } from '../track/shape'
import { aheadOf, Bot, type Runner } from './bot'

const { laps, grid, contact } = raceConfig
const { surfaces, shortcut, halfStraight } = trackConfig
const DISTANCE = laps * LAP_LENGTH
/** Keeps bumped bots on the clay, clear of the infield marker tires and outside concrete wall. */
const BOT_MIN_OUT = 1.0
const BOT_MAX_OUT = trackConfig.wall.out - 1.3

/** The two circles a car bumps with. */
const circles = (x: number, z: number, heading: number): [number, number][] =>
  [1, -1].map((end) => [x + Math.sin(heading) * contact.ahead * end, z + Math.cos(heading) * contact.ahead * end])

/** A heat race: the bots, the flag, everyone's place, and the bumping. */
export class Heat {
  private readonly bots = raceConfig.bots.map((pace, i) => new Bot(pace, -grid.bots[i]!.back, grid.bots[i]!.out))
  private readonly player: Runner = { progress: -grid.player.back, out: grid.player.out, speed: 0 }
  private countdown: number = raceConfig.countdown
  private clock = 0
  /** Cars in the order they took the flag. */
  private readonly over: Runner[] = []
  private finishedAt = 0
  /** Where the player left the clay, while off it. */
  private leftAt: number | null = null
  private along: number
  private sinceHit: number = contact.hitGap

  constructor() {
    this.along = -grid.player.back + halfStraight
  }

  /** The car is held on the brakes until the green flag. */
  get waiting(): boolean {
    return this.countdown > 0
  }

  /** True once the player has taken the flag. */
  get finished(): boolean {
    return this.over.includes(this.player)
  }

  /** The race goes on without the player, who is being towed or pushed off: no progress and no bumping. */
  advance(dt: number): void {
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt)
      return
    }
    this.clock += dt
    for (const bot of this.bots) bot.step(this.bots.filter((other) => other !== bot), this.over.includes(bot), dt)
    this.takeFlag(this.bots)
  }

  /** Syncs tracking after R puts the car back on the clay so a reset never gains or wraps progress. */
  relocate(along: number): void {
    if (this.leftAt !== null) {
      this.player.progress = Math.min(this.player.progress, this.leftAt)
      this.leftAt = null
    }
    this.along = along
  }

  /** Call after the world has stepped. `along` and `out` are the player's place on the track. */
  step(car: Car, along: number, out: number, dt: number, events: RaceEvent[]): void {
    this.sinceHit += dt
    const { player, bots } = this
    const prevProgress = player.progress
    player.progress += aheadOf(this.along, along)
    this.along = along
    player.out = out
    const velocity = car.body.linvel()
    player.speed = Math.hypot(velocity.x, velocity.z)
    // Cutting across the infield gains nothing.
    if (out < surfaces.infieldBelow) this.leftAt ??= prevProgress
    else if (this.leftAt !== null) {
      // The lap with the cut doesn't count, as on the lap clock. A whole lap off keeps the finish on the line.
      if (player.progress - this.leftAt > shortcut) player.progress -= LAP_LENGTH
      this.leftAt = null
    }

    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt)
      return
    }
    this.clock += dt
    for (const bot of bots) bot.step([player, ...bots].filter((other) => other !== bot), this.over.includes(bot), dt)
    this.bump(car, events)
    this.takeFlag([player, ...bots])
  }

  private takeFlag(runners: readonly Runner[]): void {
    for (const runner of runners) {
      if (runner.progress < DISTANCE || this.over.includes(runner) || (runner === this.player && this.leftAt !== null)) continue
      this.over.push(runner)
      if (runner === this.player) this.finishedAt = this.clock
    }
  }

  private bump(car: Car, events: RaceEvent[]): void {
    const { body } = car
    for (const bot of this.bots) {
      const position = body.translation()
      const at = placeAt(bot.progress + halfStraight, bot.out)
      if (Math.hypot(at.x - position.x, at.z - position.z) > 5) continue
      let deepest = 0
      let nx = 0, nz = 0
      for (const [px, pz] of circles(position.x, position.z, headingOf(body.rotation()))) {
        for (const [bx, bz] of circles(at.x, at.z, at.heading)) {
          const gap = Math.hypot(px - bx, pz - bz)
          const depth = 2 * contact.radius - gap
          if (depth <= deepest || gap < 1e-6) continue
          deepest = depth
          nx = (px - bx) / gap
          nz = (pz - bz) / gap
        }
      }
      if (deepest === 0) continue
      const share = contact.playerShare
      body.setTranslation({ x: position.x + nx * deepest * share, y: position.y, z: position.z + nz * deepest * share }, true)
      // Which way is out from the infield, and along, where the bot is.
      const outX = -Math.cos(at.heading), outZ = Math.sin(at.heading)
      const onX = Math.sin(at.heading), onZ = Math.cos(at.heading)
      bot.out = clamp(bot.out - (nx * outX + nz * outZ) * deepest * (1 - share), BOT_MIN_OUT, BOT_MAX_OUT)
      const velocity = body.linvel()
      const closing = -((velocity.x - onX * bot.speed) * nx + (velocity.z - onZ * bot.speed) * nz)
      if (closing <= 0) continue
      const push = closing * (1 + contact.bounce)
      body.setLinvel({ x: velocity.x + nx * push * share, y: velocity.y, z: velocity.z + nz * push * share }, true)
      bot.speed = Math.max(0, bot.speed - (nx * onX + nz * onZ) * push * (1 - share))
      if (closing > contact.hitSpeed && this.sinceHit >= contact.hitGap) {
        this.sinceHit = 0
        const hitAt: Vec3 = { x: position.x - nx * contact.radius, y: position.y + 0.5, z: position.z - nz * contact.radius }
        events.push({ type: 'hit', speed: closing, at: hitAt })
        car.dropLine()
      }
    }
  }

  write(frame: HeatFrame | undefined): HeatFrame {
    const { player, bots } = this
    const heat = frame ?? {
      countdown: 0, lap: 1, laps, place: 1, field: bots.length + 1, finished: null,
      bots: bots.map(() => ({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, steer: 0, roll: 0 })),
    }
    const finish = this.over.indexOf(player)
    // While cutting through the infield, don't credit unverified forward progress in the HUD.
    const scoredProgress = this.leftAt !== null ? Math.min(player.progress, this.leftAt) : player.progress
    heat.countdown = this.countdown
    heat.lap = Math.min(laps, Math.max(1, Math.floor(scoredProgress / LAP_LENGTH) + 1))
    heat.place = finish >= 0 ? finish + 1 : 1 + bots.filter((bot) => this.over.includes(bot) || bot.progress > scoredProgress).length
    heat.finished = finish >= 0 ? { place: finish + 1, seconds: this.finishedAt } : null
    bots.forEach((bot, i) => bot.write(heat.bots[i]!))
    return heat
  }
}
