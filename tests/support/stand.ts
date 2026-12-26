import RAPIER, { type World } from '@dimforge/rapier3d-compat'
import { trackConfig } from '../../config/track'
import { locate, placeAt, wrapAngle } from '../../src/core/track/shape'
import { addInfield } from '../../src/core/track/solids'
import type { RaceFrame } from '../../src/shared/race'
import { ahead, DEGREES, type Reading } from './driving'

/** The front edge of the car: metres ahead of its middle, and to each side. */
const NOSE = 1.64
const NOSE_HALF = 0.455
/** Metres between the front edge and a thing that still count as standing against it. */
const ROOM = 0.4
/** Looked at from this far behind the front edge, so a thing the edge touches lies ahead and not underfoot. */
const SET_BACK = 0.3
const SQUARE_ENOUGH = 45

export interface Stand {
  what: 'wall' | 'infield'
  /** Degrees between where the nose points and straight into the thing. */
  off: number
  /** The driver, not the hit, turned the nose into the wall. */
  steeredIn?: boolean
}

let infield: World | null = null

/** Only the things on the infield, to ask how far they are. */
function infieldAlone(): World {
  if (infield) return infield
  infield = new RAPIER.World({ x: 0, y: 0, z: 0 })
  addInfield(infield)
  infield.step()
  return infield
}

/**
 * What the front edge of the car stands against, if it points into it less than 45 degrees off square. The car has no
 * reverse, so this is the only stop that may need R. Something beside the car or against a wheel doesn't count.
 */
export function noseAgainst(car: Reading): Stand | null {
  const track = placeAt(car.along, car.out).heading
  const nose = track + car.pointing
  const found: Stand[] = []
  const add = (what: Stand['what'], into: number): void => {
    const off = Math.abs(wrapAngle(nose - into)) * DEGREES
    if (off < SQUARE_ENOUGH) found.push({ what, off })
  }
  for (const side of [-1, -0.5, 0, 0.5, 1]) {
    const point = (ahead: number): { x: number; z: number } => ({
      x: car.x + ahead * Math.sin(nose) + side * NOSE_HALF * Math.cos(nose),
      z: car.z + ahead * Math.cos(nose) - side * NOSE_HALF * Math.sin(nose),
    })
    const edge = point(NOSE)
    const spot = locate(edge.x, edge.z, { along: 0, out: 0, heading: 0 })
    if (spot.out > trackConfig.wall.out - ROOM) add('wall', spot.heading - Math.PI / 2)
    const eye = point(NOSE - SET_BACK)
    const nearest = infieldAlone().projectPoint({ ...eye, y: 0.5 }, true)
    if (!nearest || nearest.isInside) continue
    const [dx, dz] = [nearest.point.x - eye.x, nearest.point.z - eye.z]
    if (Math.hypot(dx, dz) < SET_BACK + ROOM) add('infield', Math.atan2(dx, dz))
  }
  return found.sort((a, b) => a.off - b.off)[0] ?? null
}

export interface WallHit {
  /** Degrees to the wall: the larger of where the car went and where its nose pointed. */
  angle: number
  along: number
  /** Steps into the drive. */
  step: number
}

/** Remembers the hit that brought the car to the wall. The small bounces after it belong to the same hit. */
export class WallHitWatch {
  hit: WallHit | null = null
  private before: Reading | null = null
  private scrape = 0
  private steps = 0

  check(car: Reading, { car: { scrape }, events }: Readonly<RaceFrame>): void {
    this.steps++
    // The scrape fades for a moment after a touch, so only one that holds or grows is a touch.
    const touching = events.some((event) => event.type === 'hit') || (scrape > 0 && scrape >= this.scrape)
    this.scrape = scrape
    const near = car.out > trackConfig.wall.out - 3.8
    if (!near || (this.hit && Math.abs(ahead(this.hit.along, car.along)) > 10)) this.hit = null
    if (near && touching) {
      const from = this.before ?? car
      this.hit ??= { angle: Math.max(-from.going, -from.pointing) * DEGREES, along: car.along, step: this.steps }
    }
    this.before = car
  }
}
