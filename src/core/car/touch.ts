import type { Collider, World } from '@dimforge/rapier3d-compat'
import { contactConfig } from '../../../config/contact'
import type { RaceEvent, Vec3 } from '../../shared/race'
import { clamp } from '../math'
import type { Car } from './car'

const { hitSpeed, hitGap, fullScrape, scrapeFade } = contactConfig

/** Watches what the car's body rubs on and hits, for the sounds and dust the view makes. */
export class Touch {
  scrape = 0
  private sinceHit: number = hitGap
  /** The car's motion just before Rapier stopped it. */
  private readonly velocity: Vec3 = { x: 0, y: 0, z: 0 }

  constructor(
    private readonly world: World,
    private readonly car: Car,
  ) {}

  /** Call just before the world steps. */
  before(): void {
    Object.assign(this.velocity, this.car.body.linvel())
  }

  /** Call just after. Adds a hit to `events` when the car runs into something. */
  after(dt: number, events: RaceEvent[]): void {
    this.sinceHit += dt
    let pressed = 0
    let hardest = 0
    let at: Vec3 | null = null
    const { collider } = this.car
    this.world.contactPairsWith(collider, (other: Collider) => {
      this.world.contactPair(collider, other, (manifold) => {
        for (let i = 0; i < manifold.numContacts(); i++) pressed += manifold.contactImpulse(i)
        const normal = manifold.normal()
        // Every solid thing has upright sides, so a hit is only ever level. The sign of the normal depends on the pair's order.
        const into = Math.abs(normal.x * this.velocity.x + normal.z * this.velocity.z)
        if (manifold.numSolverContacts() === 0 || into <= hardest) return
        hardest = into
        at = manifold.solverContactPoint(0)
      })
    })
    if (at && pressed > 0 && hardest > hitSpeed && this.sinceHit >= hitGap) {
      this.sinceHit = 0
      events.push({ type: 'hit', speed: hardest, at })
    }
    const speed = Math.hypot(this.velocity.x, this.velocity.z)
    const rubbing = clamp(pressed / dt / fullScrape.force, 0, 1) * clamp(speed / fullScrape.speed, 0, 1)
    // Contact comes and goes every few steps while sliding along a wall. A short fade joins it up.
    this.scrape = Math.max(rubbing, this.scrape - dt / scrapeFade)
  }

  reset(): void {
    this.scrape = 0
    this.sinceHit = hitGap
  }
}
