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
  /** Where the beacon's light comes from, on the rig. */
  beaconAt: readonly [number, number, number]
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

  return { root, wheels, wheelRadius, beaconMesh, beaconAt: [0, 2.25, 0.25] }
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

  return { root, wheels, wheelRadius, beaconMesh, beaconAt: [-0.42, 1.85, -0.82] }
}

interface WreckerModel extends RigModel {
  sling: Mesh
}

function buildWrecker(): WreckerModel {
  const root = new Group()
  const paint = new MeshLambertMaterial({ color: 0xe2a814 }) // Safety yellow wrecker
  const stripe = new MeshLambertMaterial({ color: 0xb8241c }) // Red safety stripe
  const glass = new MeshLambertMaterial({ color: 0x1b242c })
  const steel = new MeshLambertMaterial({ color: 0x2c3036 })
  const boomSteel = new MeshLambertMaterial({ color: 0x454a52 })
  const rubber = new MeshLambertMaterial({ color: 0x181716 })
  const hub = new MeshLambertMaterial({ color: 0xa4aaaf })
  const headlightMat = new MeshBasicMaterial({ color: 0xfff2cc })
  const taillightMat = new MeshBasicMaterial({ color: 0xd9261c })
  const beaconMesh = new MeshBasicMaterial({ color: 0xff2820 })
  const slingMat = new MeshLambertMaterial({ color: 0x1d1d1c })

  const box = (w: number, h: number, d: number, mat: MeshLambertMaterial | MeshBasicMaterial, x: number, y: number, z: number): Mesh => {
    const m = new Mesh(new BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    root.add(m)
    return m
  }

  // Heavy-duty flatbed/wrecker chassis (+Z is forward)
  box(2.02, 0.68, 5.2, paint, 0, 0.76, 0)
  box(2.06, 0.22, 5.22, stripe, 0, 0.56, 0)
  // Hood & cab
  box(1.9, 0.24, 1.55, paint, 0, 1.18, 1.72)
  box(1.86, 0.82, 1.55, paint, 0, 1.5, 0.28)
  box(1.68, 0.56, 0.08, glass, 0, 1.52, 1.05)
  box(1.64, 0.46, 0.08, glass, 0, 1.52, -0.49)
  box(1.9, 0.5, 1.15, glass, 0, 1.52, 0.28)
  // Rear wrecker utility deck
  box(1.96, 0.46, 2.1, paint, 0, 1.12, -1.52)
  box(1.5, 0.14, 1.9, steel, 0, 1.38, -1.52)
  // Headlights & taillights
  box(0.34, 0.2, 0.08, headlightMat, 0.68, 0.96, 2.61)
  box(0.34, 0.2, 0.08, headlightMat, -0.68, 0.96, 2.61)
  box(0.28, 0.28, 0.08, taillightMat, 0.82, 0.92, -2.61)
  box(0.28, 0.28, 0.08, taillightMat, -0.82, 0.92, -2.61)

  // Rear A-frame wrecker boom angled up and back past the tail
  const leftBoom = box(0.14, 0.14, 2.35, boomSteel, 0.42, 1.82, -2.1)
  leftBoom.rotation.x = 0.42
  const rightBoom = box(0.14, 0.14, 2.35, boomSteel, -0.42, 1.82, -2.1)
  rightBoom.rotation.x = 0.42
  box(1.0, 0.14, 0.16, boomSteel, 0, 2.28, -3.05)

  // Tow sling / strap extending from boom tip down to the towed sprint car
  const sling = box(0.14, 0.1, 1.45, slingMat, 0, 1.55, -3.08)
  sling.rotation.x = Math.PI / 2
  sling.visible = false

  // Red/amber emergency strobe bar
  box(1.25, 0.12, 0.24, steel, 0, 1.96, 0.35)
  box(1.12, 0.18, 0.2, beaconMesh, 0, 2.04, 0.35)

  // Chunky dually wrecker tires
  const wheelRadius = 0.45
  const tireGeo = new CylinderGeometry(wheelRadius, wheelRadius, 0.34, 14)
  tireGeo.rotateZ(Math.PI / 2)
  const rearTireGeo = new CylinderGeometry(wheelRadius, wheelRadius, 0.48, 14)
  rearTireGeo.rotateZ(Math.PI / 2)
  const hubGeo = new CylinderGeometry(0.22, 0.22, 0.5, 10)
  hubGeo.rotateZ(Math.PI / 2)
  const wheels: Mesh[] = []
  for (const [wx, wz, rear] of [
    [0.98, 1.65, false],
    [-0.98, 1.65, false],
    [0.96, -1.58, true],
    [-0.96, -1.58, true],
  ] as const) {
    const wheel = new Mesh(rear ? rearTireGeo : tireGeo, rubber)
    wheel.position.set(wx, wheelRadius, wz)
    const rim = new Mesh(hubGeo, hub)
    wheel.add(rim)
    root.add(wheel)
    wheels.push(wheel)
  }

  return { root, wheels, wheelRadius, beaconMesh, beaconAt: [0, 2.35, 0.35], sling }
}

/** Manages the 3D Push Truck, Four-Wheeler, and Wreck Recovery Tow Truck models in the track scene. */
export class PushRigVisual {
  readonly group = new Group()
  private readonly rigs: Record<PushVehicle, RigModel>
  private readonly wrecker: WreckerModel
  private time = 0
  /** One light for whichever rig is out. It is always in the scene, so no material has to be rebuilt when a rig appears. */
  private readonly beacon = new PointLight(0xffa010, 0, 14, 1.8)

  constructor(private readonly ground: GroundHeight) {
    this.rigs = {
      truck: buildPushTruck(),
      atv: buildFourWheeler(),
    }
    this.wrecker = buildWrecker()
    this.rigs.truck.root.visible = false
    this.rigs.atv.root.visible = false
    this.wrecker.root.visible = false
    this.group.add(this.rigs.truck.root, this.rigs.atv.root, this.wrecker.root, this.beacon)
  }

  update(frame: Readonly<PushRigFrame> | null, vehicle: PushVehicle, dt: number, wreck?: Readonly<import('../../shared/race').WreckFrame>): void {
    this.time += dt
    const recovering = Boolean(wreck && wreck.truck.visible)
    const useWrecker = recovering && Boolean(wreck?.tow)
    const useRecoveryPush = recovering && !wreck?.tow

    const activeFrame = recovering ? wreck!.truck : frame
    const show = Boolean(activeFrame && activeFrame.visible)

    this.wrecker.root.visible = show && useWrecker
    this.rigs.truck.root.visible = show && (useRecoveryPush || (!recovering && vehicle === 'truck'))
    this.rigs.atv.root.visible = show && !recovering && vehicle === 'atv'
    if (!show || !activeFrame) {
      this.beacon.intensity = 0
      return
    }

    const rig: RigModel = useWrecker ? this.wrecker : useRecoveryPush ? this.rigs.truck : this.rigs[vehicle]
    const { x, y, z } = activeFrame.position
    rig.root.position.set(x, y, z)

    // Estimate ground pitch along heading so the rig climbs the pit ramp and banking naturally.
    const fwdX = Math.sin(activeFrame.heading)
    const fwdZ = Math.cos(activeFrame.heading)
    const yFront = this.ground.at(x + fwdX * 1.1, z + fwdZ * 1.1)
    const yBack = this.ground.at(x - fwdX * 1.1, z - fwdZ * 1.1)
    const pitch = -Math.atan2(yFront - yBack, 2.2)
    rig.root.rotation.order = 'YXZ'
    rig.root.rotation.set(pitch, activeFrame.heading, 0)

    const spin = (activeFrame.speed / rig.wheelRadius) * dt
    for (const wheel of rig.wheels) wheel.rotation.x += spin

    const pulse = activeFrame.beacon ? (Math.sin(this.time * 16) > 0 ? 1 : 0.15) : 0
    if (useWrecker) {
      this.wrecker.sling.visible = wreck!.stage === 'hooking' || wreck!.stage === 'recovering' || wreck!.stage === 'done'
      rig.beaconMesh.color.setHex(pulse > 0.5 ? 0xff2820 : 0xffaa14)
      this.beacon.color.setHex(pulse > 0.5 ? 0xff2820 : 0xffaa14)
      this.beacon.intensity = activeFrame.beacon ? 16 : 0
      this.beacon.distance = 16
    } else {
      rig.beaconMesh.color.setHex(pulse > 0.5 ? 0xffbb22 : 0x553308)
      this.beacon.color.setHex(0xffa010)
      this.beacon.intensity = pulse * 14
      this.beacon.distance = rig === this.rigs.atv ? 12 : 14
    }
    rig.root.updateMatrix()
    this.beacon.position.set(...rig.beaconAt).applyMatrix4(rig.root.matrix)
  }
}
