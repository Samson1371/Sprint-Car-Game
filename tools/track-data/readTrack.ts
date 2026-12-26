import { readFileSync } from 'node:fs'
import { type BufferGeometry, type Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { trackConfig } from '../../config/track.ts'

/** Ground heights on a grid: one row per station around the track, one column per distance out from the inside edge. */
export interface TrackHeights {
  /** Metres out from the inside edge, smallest first. */
  out: number[]
  /** Metres. Rows run in the racing direction, starting where the front straight begins. The last row repeats the first. */
  rows: number[][]
}

const DECIMALS = 4
const { halfStraight, insideRadius, straightStations, turnStations } = trackConfig

const round = (value: number): number => Number(value.toFixed(DECIMALS))

/** Whole-number station for a point that lies on the model's grid. */
function stationOf(x: number, z: number): number {
  const onStraight = Math.abs(x) < halfStraight - 1e-3
  if (onStraight) {
    const share = z > 0 ? (x + halfStraight) / (2 * halfStraight) : (halfStraight - x) / (2 * halfStraight)
    return Math.round(share * straightStations) + (z > 0 ? 0 : straightStations + turnStations)
  }
  const side = Math.sign(x)
  const angle = Math.atan2(side * (x - side * halfStraight), side * z)
  // Rounding can put the end of a turn at just past half a circle, which reads as minus half a circle.
  const share = Math.max(0, (angle < -Math.PI / 2 ? angle + 2 * Math.PI : angle) / Math.PI)
  return straightStations + Math.round(share * turnStations) + (side > 0 ? 0 : straightStations + turnStations)
}

/** Every corner point of a named mesh in the track model, in world coordinates. */
export async function readTrackMeshes(file: string): Promise<(name: string) => { points: Vector3[]; triangles: number[] }> {
  const bytes = readFileSync(file)
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer, '')
  scene.updateMatrixWorld(true)
  return (name) => {
    const mesh = scene.getObjectByName(name) as Mesh<BufferGeometry> | undefined
    const position = mesh?.geometry.getAttribute('position')
    if (!mesh || !position) throw new Error(`${file} has no mesh named "${name}"`)
    const points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
    return { points, triangles: [...(mesh.geometry.index?.array ?? points.keys())] }
  }
}

/** Sorts the clay and infield corner points back into the grid they were built on. */
export async function readTrackHeights(file: string): Promise<TrackHeights> {
  const meshes = await readTrackMeshes(file)
  const stations = 2 * (straightStations + turnStations)
  const columns = new Map<string, (number | undefined)[]>()
  for (const { x, y, z } of [...meshes('ground').points, ...meshes('clay').points]) {
    const out = Math.hypot(x - Math.min(halfStraight, Math.max(-halfStraight, x)), z) - insideRadius
    // The model folds to a line at the middle of the infield, where every station meets.
    if (out < -insideRadius + 0.01) continue
    const key = out.toFixed(2)
    const column = columns.get(key) ?? Array<number | undefined>(stations).fill(undefined)
    column[stationOf(x, z) % stations] = round(y)
    columns.set(key, column)
  }
  const sorted = [...columns].map(([out, column]) => ({ out: Number(out), column })).toSorted((a, b) => a.out - b.out)
  const rows = Array.from({ length: stations + 1 }, (_, station) =>
    sorted.map(({ out, column }) => {
      const height = column[station % stations]
      if (height === undefined) throw new Error(`No height in the model at station ${station}, ${out} m out`)
      return height
    }),
  )
  return { out: sorted.map(({ out }) => out), rows }
}
