import { beforeAll, describe, expect, it } from 'vitest'
import type { Vector3 } from 'three'
import { trackConfig } from '../config/track'
import { heightAt, heightOnTrack } from '../src/core/track/ground'
import heights from '../src/core/track/heights.json'
import { LAP_LENGTH, locate, placeAt, stationAt, wrapAngle } from '../src/core/track/shape'
import { readTrackHeights, readTrackMeshes } from '../tools/track-data/readTrack'

const MODEL = 'public/models/track.glb'

describe('track shape', () => {
  it('is the length in the car contract', () => {
    expect(LAP_LENGTH).toBeCloseTo(384.8, 1)
  })

  it('turns track positions into world positions and back, all the way around', () => {
    for (let along = 0.5; along < LAP_LENGTH; along += 3.7) {
      for (const out of [-10, 0, 8.5, 17]) {
        const { x, z, heading } = placeAt(along, out)
        const spot = locate(x, z, { along: 0, out: 0, heading: 0 })
        expect(spot.along).toBeCloseTo(along, 6)
        expect(spot.out).toBeCloseTo(out, 6)
        expect(wrapAngle(spot.heading - heading)).toBeCloseTo(0, 6)
      }
    }
  })

  it('runs along +X on the front straight and turns left', () => {
    expect(placeAt(trackConfig.halfStraight, 8.5)).toMatchObject({ x: 0, z: 34.5, heading: Math.PI / 2 })
    expect(placeAt(LAP_LENGTH / 4 + 21, 0).x).toBeGreaterThan(60)
  })

  it('wraps stations and ground heights cleanly across the lap seam', () => {
    for (const offset of [-1.2, -0.3, 0.3, 1.2]) {
      const wrapped = (offset + LAP_LENGTH) % LAP_LENGTH
      expect(stationAt(offset)).toBeCloseTo(stationAt(wrapped), 8)
      expect(stationAt(LAP_LENGTH + offset)).toBeCloseTo(stationAt(wrapped), 8)
      expect(heightOnTrack(offset, 17)).toBeCloseTo(heightOnTrack(wrapped, 17), 8)
      expect(heightOnTrack(LAP_LENGTH + offset, 17)).toBeCloseTo(heightOnTrack(wrapped, 17), 8)
    }
  })
})

describe('the ground the car drives on', () => {
  let meshes: Awaited<ReturnType<typeof readTrackMeshes>>
  beforeAll(async () => {
    meshes = await readTrackMeshes(MODEL)
  })

  it('was taken from the track model that ships', async () => {
    expect(heights).toEqual(await readTrackHeights(MODEL))
  })

  it('is within 3 cm of the clay you see, all the way around', () => {
    const { points, triangles } = meshes('clay')
    const mixes = [[1, 0, 0], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7]] as const
    let worst = 0
    for (let i = 0; i < triangles.length; i += 3) {
      const corners = [0, 1, 2].map((k) => points[triangles[i + k]!]!) as [Vector3, Vector3, Vector3]
      for (const mix of mixes) {
        const [x, y, z] = (['x', 'y', 'z'] as const).map((axis) => mix.reduce((sum, share, k) => sum + share * corners[k]![axis], 0)) as [number, number, number]
        worst = Math.max(worst, Math.abs(heightAt(x, z) - y))
      }
    }
    expect(worst).toBeLessThan(0.03)
    // Nothing was compared if this is exactly zero.
    expect(worst).toBeGreaterThan(0)
  })
})
