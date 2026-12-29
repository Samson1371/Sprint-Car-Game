import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PointLight,
  SphereGeometry,
} from 'three'
import type { PushRigFrame } from '../../shared/race'
import type { PushVehicle } from '../../shared/view'
import type { GroundHeight } from './course'

interface RigModel {
  root: Group
  wheels: Mesh[]
  wheelRadius: number
  beaconMesh: MeshBasicMaterial
  beaconLight: PointLight
}

function buildPushTruck(): RigModel {
  const root = new Group()
  const paint = new MeshLambertMaterial({ color: 0xb8241c })
  const trim = new MeshLambertMaterial({ color: 0xd8d3c8 })
  const glass = new MeshLambertMaterial({ color: 0x1b242c })
  const steel = new MeshLambertMaterial({ color: 0x303338 })
  const rubber = new MeshLambertMaterial({ color: 0x181716 })
  const hub = new MeshLambertMaterial({ color: 0x9aa0a6 })
  const headlightMat = new MeshBasicMaterial({ color: 0xfff2cc })
  const taillightMat = new MeshBasicMaterial({ color: 0xd9261c })
  const beaconMesh = new MeshBasicMaterial({ color: 0xffaa14 })

  const box = (w: number, h: number, d: number, mat: MeshLambertMaterial | MeshBasicMaterial, x: number, y: number, z: number): Mesh => {
    const m = new Mesh(new BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    root.add(m)
    return m
  }

  // Chassis & body (+Z is forward nose)
  box(1.9, 0.65, 4.9, paint, 0, 0.72, 0)
  // Two-tone lower stripe
  box(1.94, 0.2, 4.92, trim, 0, 0.52, 0)
  // Hood
  box(1.82, 0.22, 1.55, paint, 0, 1.12, 1.6)
  // Cab
  box(1.78, 0.78, 1.55, paint, 0, 1.44, 0.15)
  // Windshield & rear glass
  box(1.62, 0.55, 0.08, glass, 0, 1.46, 0.92)
  box(1.58, 0.45, 0.08, glass, 0, 1.46, -0.62)
  box(1.82, 0.48, 1.15, glass, 0, 1.46, 0.15)
  // Pickup bed interior (dark recessed floor)
  box(1.62, 0.12, 1.75, steel, 0, 1.02, -1.52)
  // Headlights & taillights
  box(0.32, 0.18, 0.08, headlightMat, 0.66, 0.92, 2.46)
  box(0.32, 0.18, 0.08, headlightMat, -0.66, 0.92, 2.46)
  box(0.24, 0.26, 0.08, taillightMat, 0.78, 0.88, -2.46)
  box(0.24, 0.26, 0.08, taillightMat, -0.78, 0.88, -2.46)

  // Heavy sprint-car front push bumper (welded frame + thick rubber push pad at z = +2.78)
  box(1.55, 0.12, 0.35, steel, 0, 0.62, 2.58)
  box(1.38, 0.48, 0.16, rubber, 0, 0.68, 2.78)
  box(0.1, 0.55, 0.28, steel, 0.52, 0.72, 2.62)
  box(0.1, 0.55, 0.28, steel, -0.52, 0.72, 2.62)

  // Roof amber strobe light bar
  box(1.05, 0.12, 0.22, steel, 0, 1.88, 0.25)
  box(0.92, 0.16, 0.18, beaconMesh, 0, 1.96, 0.25)
  const beaconLight = new PointLight(0xffa010, 0, 14, 1.8)
  beaconLight.position.set(0, 2.25, 0.25)
  root.add(beaconLight)

  // 4 chunky pickup wheels
  const wheelRadius = 0.42
  const tireGeo = new CylinderGeometry(wheelRadius, wheelRadius, 0.3, 14)
  tireGeo.rotateZ(Math.PI / 2)
  const hubGeo = new CylinderGeometry(0.22, 0.22, 0.32, 10)
  hubGeo.rotateZ(Math.PI / 2)
  const wheels: Mesh[] = []
  for (const [wx, wz] of [
    [0.92, 1.55],
    [-0.92, 1.55],
    [0.92, -1.48],
    [-0.92, -1.48],
  ] as const) {
    const wheel = new Mesh(tireGeo, rubber)
    wheel.position.set(wx, wheelRadius, wz)
    const rim = new Mesh(hubGeo, hub)
    wheel.add(rim)
    root.add(wheel)
    wheels.push(wheel)
  }

  return { root, wheels, wheelRadius, beaconMesh, beaconLight }
}

function buildFourWheeler(): RigModel {
  const root = new Group()
  const bodyPaint = new MeshLambertMaterial({ color: 0x2f5a2b }) // Utility green ATV
  const fenderBlack = new MeshLambertMaterial({ color: 0x1d1f1e })
  const steel = new MeshLambertMaterial({ color: 0x2d3035 })
  const rubber = new MeshLambertMaterial({ color: 0x161514 })
  const hub = new MeshLambertMaterial({ color: 0x868c92 })
  const jacket = new MeshLambertMaterial({ color: 0x223859 })
  const pants = new MeshLambertMaterial({ color: 0x2d343d })
  const helmet = new MeshLambertMaterial({ color: 0xe6e2d8 })
  const headlightMat = new MeshBasicMaterial({ color: 0xfff2cc })
  const beaconMesh = new MeshBasicMaterial({ color: 0xffaa14 })

  const box = (w: number, h: number, d: number, mat: MeshLambertMaterial | MeshBasicMaterial, x: number, y: number, z: number): Mesh => {
    const m = new Mesh(new BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    root.add(m)
    return m
  }

  // ATV chassis, fenders, racks, and seat (+Z forward)
  box(0.82, 0.36, 1.72, bodyPaint, 0, 0.54, 0)
  box(1.18, 0.14, 0.62, fenderBlack, 0, 0.66, 0.62)
  box(1.18, 0.14, 0.62, fenderBlack, 0, 0.66, -0.62)
  // Front & rear utility racks
  box(1.06, 0.06, 0.48, steel, 0, 0.8, 0.68)
  box(1.06, 0.06, 0.48, steel, 0, 0.8, -0.66)
  // Seat & handlebars
  box(0.46, 0.18, 0.72, fenderBlack, 0, 0.78, -0.15)
  box(0.78, 0.06, 0.06, steel, 0, 1.05, 0.42)
  box(0.08, 0.34, 0.08, steel, 0, 0.88, 0.44)
  // Headlights
  box(0.24, 0.12, 0.08, headlightMat, 0.3, 0.76, 0.92)
  box(0.24, 0.12, 0.08, headlightMat, -0.3, 0.76, 0.92)

  // Front sprint-car padded push bar mounted ahead of front rack
  box(0.95, 0.12, 0.22, steel, 0, 0.64, 1.02)
  box(0.88, 0.34, 0.14, rubber, 0, 0.64, 1.15)

  // Seated crew rider
  box(0.42, 0.48, 0.28, jacket, 0, 1.12, -0.05)
  box(0.16, 0.38, 0.24, pants, 0.24, 0.76, 0.02)
  box(0.16, 0.38, 0.24, pants, -0.24, 0.76, 0.02)
  const head = new Mesh(new SphereGeometry(0.16, 10, 8), helmet)
  head.position.set(0, 1.5, 0.02)
  root.add(head)

  // Rear amber whip beacon
  const pole = new Mesh(new CylinderGeometry(0.02, 0.02, 0.9, 6), steel)
  pole.position.set(-0.42, 1.25, -0.82)
  root.add(pole)
  const beaconBulb = new Mesh(new SphereGeometry(0.09, 8, 6), beaconMesh)
  beaconBulb.position.set(-0.42, 1.72, -0.82)
  root.add(beaconBulb)
  const beaconLight = new PointLight(0xffa010, 0, 12, 1.8)
  beaconLight.position.set(-0.42, 1.85, -0.82)
  root.add(beaconLight)

  // 4 knobby ATV tires
  const wheelRadius = 0.31
  const tireGeo = new CylinderGeometry(wheelRadius, wheelRadius, 0.24, 12)
  tireGeo.rotateZ(Math.PI / 2)
  const hubGeo = new CylinderGeometry(0.14, 0.14, 0.26, 8)
  hubGeo.rotateZ(Math.PI / 2)
  const wheels: Mesh[] = []
  for (const [wx, wz] of [
    [0.54, 0.64],
    [-0.54, 0.64],
    [0.54, -0.64],
    [-0.54, -0.64],
  ] as const) {
    const wheel = new Mesh(tireGeo, rubber)
    wheel.position.set(wx, wheelRadius, wz)
    const rim = new Mesh(hubGeo, hub)
    wheel.add(rim)
    root.add(wheel)
    wheels.push(wheel)
  }

  return { root, wheels, wheelRadius, beaconMesh, beaconLight }
}

/** Manages the 3D Push Truck and Four-Wheeler models in the track scene. */
export class PushRigVisual {
  readonly group = new Group()
  private readonly rigs: Record<PushVehicle, RigModel>
  private active: PushVehicle = 'truck'
  private time = 0

  constructor(private readonly ground: GroundHeight) {
    this.rigs = {
      truck: buildPushTruck(),
      atv: buildFourWheeler(),
    }
    this.rigs.truck.root.visible = false
    this.rigs.atv.root.visible = false
    this.group.add(this.rigs.truck.root, this.rigs.atv.root)
  }

  update(frame: Readonly<PushRigFrame> | null, vehicle: PushVehicle, dt: number): void {
    this.time += dt
    this.active = vehicle
    const show = Boolean(frame && frame.visible)
    this.rigs.truck.root.visible = show && vehicle === 'truck'
    this.rigs.atv.root.visible = show && vehicle === 'atv'
    if (!show || !frame) return

    const rig = this.rigs[this.active]
    const { x, y, z } = frame.position
    rig.root.position.set(x, y, z)

    // Estimate ground pitch along heading so the rig climbs the pit ramp naturally.
    const fwdX = Math.sin(frame.heading)
    const fwdZ = Math.cos(frame.heading)
    const yFront = this.ground.at(x + fwdX * 1.1, z + fwdZ * 1.1)
    const yBack = this.ground.at(x - fwdX * 1.1, z - fwdZ * 1.1)
    const pitch = -Math.atan2(yFront - yBack, 2.2)
    rig.root.rotation.order = 'YXZ'
    rig.root.rotation.set(pitch, frame.heading, 0)

    const spin = (frame.speed / rig.wheelRadius) * dt
    for (const wheel of rig.wheels) wheel.rotation.x += spin

    const pulse = frame.beacon ? (Math.sin(this.time * 16) > 0 ? 1 : 0.15) : 0
    rig.beaconMesh.color.setHex(pulse > 0.5 ? 0xffbb22 : 0x553308)
    rig.beaconLight.intensity = pulse * 14
  }
}
