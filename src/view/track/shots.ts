import { type Object3D, type PerspectiveCamera, Vector3 } from 'three'
import type { CameraId } from '../../shared/view'

export type ShotId = CameraId | 'menu' | 'settings'

/** A camera position. `onCar` shots are measured from the car, the rest from the middle of the infield. */
interface Shot {
  onCar: boolean
  from: Vector3
  to: Vector3
  fov: number
  /** How far the camera drifts, in metres. */
  sway: number
  near: number
}

const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z)

export const SHOTS: Readonly<Record<ShotId, Shot>> = {
  grandstand: { onCar: false, from: v(-22, 10.4, 61.8), to: v(20, 0.6, 28), fov: 37, sway: 0.05, near: 0.3 },
  turn: { onCar: true, from: v(2.9, 0.62, 5.2), to: v(-0.35, 0.86, -0.6), fov: 38, sway: 0.04, near: 0.1 },
  helmet: { onCar: true, from: v(0, 1.225, -0.475), to: v(0, 1.02, 3), fov: 76, sway: 0.006, near: 0.02 },
  menu: { onCar: true, from: v(4.6, 0.9, 5.0), to: v(-1.75, 1.2, 0.9), fov: 44, sway: 0.25, near: 0.1 },
  settings: { onCar: false, from: v(-20, 5.5, 20), to: v(20, 5.0, 60), fov: 50, sway: 0.4, near: 0.3 },
}

const from = new Vector3()
const to = new Vector3()

export function aim(camera: PerspectiveCamera, shot: Shot, car: Object3D, time: number): void {
  from.copy(shot.from)
  to.copy(shot.to)
  from.x += Math.sin(time * 0.23) * shot.sway
  from.y += Math.sin(time * 0.31 + 1) * shot.sway * 0.35
  if (shot.onCar) {
    from.applyMatrix4(car.matrixWorld)
    to.applyMatrix4(car.matrixWorld)
  }
  camera.up.set(0, 1, 0)
  // In the helmet the driver leans with the car.
  if (shot === SHOTS.helmet) camera.up.applyQuaternion(car.quaternion)
  camera.position.copy(from)
  camera.lookAt(to)
  camera.fov = shot.fov
  camera.near = shot.near
  camera.far = 400
}
