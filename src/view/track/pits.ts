import {
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
  type BufferGeometry,
} from 'three'
import { trackConfig } from '../../../config/track'
import type { GroundHeight } from './course'

const { pits, insideRadius, wall } = trackConfig
const WALL_Z = -(insideRadius + wall.out)

/** Removes wall and fence triangles that fall inside the two backstretch pit gate openings. */
export function carvePitGates(mesh: Mesh<BufferGeometry>): void {
  const geom = mesh.geometry
  const pos = geom.getAttribute('position')
  if (!pos) return
  mesh.updateMatrixWorld(true)
  const index = geom.index
  const { exitGate, entryGate } = pits
  const inGate = (x: number, y: number, z: number): boolean => {
    if (z > WALL_Z + 0.65 || z < WALL_Z - 1.15) return false
    if (y < -0.5 || y > 5.2) return false
    return (x >= exitGate.xMin - 0.15 && x <= exitGate.xMax + 0.15) || (x >= entryGate.xMin - 0.15 && x <= entryGate.xMax + 0.15)
  }

  const triCount = index ? index.count / 3 : pos.count / 3
  const kept: number[] = []
  for (let t = 0; t < triCount; t++) {
    const a = index ? index.getX(t * 3) : t * 3
    const b = index ? index.getX(t * 3 + 1) : t * 3 + 1
    const c = index ? index.getX(t * 3 + 2) : t * 3 + 2
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3
    const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3
    if (inGate(cx, cy, cz)) continue
    kept.push(a, b, c)
  }
  if (index) {
    geom.setIndex(kept)
  } else {
    geom.setIndex(kept)
  }
}

/** Where the track model has a pickup parked, on the spot the team's trailer and bay now take. */
const PICKUP = { x: -36.5, z: -58.5, reach: 3.3, top: 3 }

/** Takes that pickup out of the baked scenery. */
export function removeBakedPickup(mesh: Mesh<BufferGeometry>): void {
  const geom = mesh.geometry
  const pos = geom.getAttribute('position')
  const index = geom.index
  if (!pos || !index) return
  const inside = (i: number): boolean =>
    pos.getY(i) < PICKUP.top && Math.hypot(pos.getX(i) - PICKUP.x, pos.getZ(i) - PICKUP.z) < PICKUP.reach
  const kept: number[] = []
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2)
    if (!(inside(a) && inside(b) && inside(c))) kept.push(a, b, c)
  }
  geom.setIndex(kept)
}

function makeSignTexture(top: string, bottom: string, bg = '#1b1d1b', accent = '#f0c33c', fg = '#f4efe2'): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 128)
  ctx.strokeStyle = accent
  ctx.lineWidth = 8
  ctx.strokeRect(6, 6, 500, 116)
  ctx.fillStyle = accent
  ctx.font = 'bold 48px "Arial Narrow", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(top, 256, 46)
  ctx.fillStyle = fg
  ctx.font = 'bold 30px "Arial Narrow", sans-serif'
  ctx.fillText(bottom, 256, 94)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

/** Builds the backstretch pit gates, pit cones, and your team's open trailer stall. */
export class PitsVisual {
  readonly group = new Group()
  private readonly bayMarkers: MeshBasicMaterial
  private readonly textures: CanvasTexture[] = []
  private time = 0

  constructor(ground: GroundHeight) {
    const steel = new MeshLambertMaterial({ color: 0x6c7075 })
    const darkMetal = new MeshLambertMaterial({ color: 0x26292d })
    const trailerBody = new MeshLambertMaterial({ color: 0x1f242b })
    const trailerTrim = new MeshLambertMaterial({ color: 0xb3221a })
    const aluminum = new MeshLambertMaterial({ color: 0xaab0b6 })
    const canopyMat = new MeshLambertMaterial({ color: 0xe6decb, side: DoubleSide })
    const toolboxRed = new MeshLambertMaterial({ color: 0xc2271e })
    const jugYellow = new MeshLambertMaterial({ color: 0xe6b422 })
    const tireRubber = new MeshLambertMaterial({ color: 0x1b1a19 })
    const coneOrange = new MeshLambertMaterial({ color: 0xe85a1b })
    const stripeWhite = new MeshBasicMaterial({ color: 0xf4f1e6 })
    const warmGlow = new MeshBasicMaterial({ color: 0xffe4b0 })
    this.bayMarkers = new MeshBasicMaterial({ color: 0xf0c33c, transparent: true, opacity: 0.72, side: DoubleSide })

    const addBox = (w: number, h: number, d: number, mat: MeshLambertMaterial | MeshBasicMaterial, x: number, y: number, z: number, ry = 0, rx = 0): Mesh => {
      const mesh = new Mesh(new BoxGeometry(w, h, d), mat)
      mesh.position.set(x, y, z)
      mesh.rotation.set(rx, ry, 0)
      this.group.add(mesh)
      return mesh
    }

    // 1. Build both pit gate archways, safety end-caps, and overhead signs.
    const buildGate = (xMin: number, xMax: number, topText: string, subText: string, faceTrack: boolean): void => {
      const cx = (xMin + xMax) / 2
      const span = xMax - xMin
      const yBase = ground.at(cx, WALL_Z)
      const postH = 4.3
      for (const gx of [xMin, xMax]) {
        const py = ground.at(gx, WALL_Z)
        // Wall end-cap & steel gate post
        addBox(0.32, 1.05, 0.42, trailerTrim, gx, py + 0.5, WALL_Z - 0.1)
        const post = new Mesh(new CylinderGeometry(0.09, 0.1, postH, 8), steel)
        post.position.set(gx, py + postH / 2, WALL_Z - 0.12)
        this.group.add(post)
      }
      // Overhead crossbeam
      addBox(span + 0.3, 0.18, 0.18, steel, cx, yBase + postH, WALL_Z - 0.12)
      // Overhead illuminated sign
      const tex = makeSignTexture(topText, subText)
      this.textures.push(tex)
      const signMat = new MeshBasicMaterial({ map: tex, side: DoubleSide })
      const sign = new Mesh(new PlaneGeometry(5.6, 1.35), signMat)
      sign.position.set(cx, yBase + postH - 0.55, WALL_Z + (faceTrack ? 0.05 : -0.32))
      sign.rotation.y = faceTrack ? 0 : Math.PI
      this.group.add(sign)
      // Small amber beacon on each gate post
      addBox(0.24, 0.14, 0.24, warmGlow, xMin, yBase + postH + 0.14, WALL_Z - 0.12)
      addBox(0.24, 0.14, 0.24, warmGlow, xMax, yBase + postH + 0.14, WALL_Z - 0.12)
    }

    buildGate(pits.entryGate.xMin, pits.entryGate.xMax, 'PIT EXIT', 'SLOW — TURN RIGHT TO TRAILER', true)
    buildGate(pits.exitGate.xMin, pits.exitGate.xMax, 'TRACK ENTRY', 'PUSH STAGING LANE', false)

    // 2. Safety cones lining both pit ramps from the gates down into the pit yard.
    const coneGeo = new ConeGeometry(0.2, 0.65, 8)
    const addCone = (x: number, z: number): void => {
      const y = ground.at(x, z)
      const cone = new Mesh(coneGeo, coneOrange)
      cone.position.set(x, y + 0.32, z)
      this.group.add(cone)
      const band = new Mesh(new CylinderGeometry(0.11, 0.14, 0.14, 8), stripeWhite)
      band.position.set(x, y + 0.42, z)
      this.group.add(band)
    }
    for (let i = 0; i < 4; i++) {
      const z = WALL_Z - 1.5 - i * 2.4
      addCone(pits.entryGate.xMin + 0.3, z)
      addCone(pits.entryGate.xMax - 0.3, z)
      addCone(pits.exitGate.xMin + 0.3, z)
      addCone(pits.exitGate.xMax - 0.3, z)
    }

    // 3. Your Team's Open Sprint Car Trailer & Stall at the Pit Entrance bay.
    const tx = pits.trailerBay.x
    const tz = pits.trailerBay.z - 4.8 // Trailer body sits behind the parking bay
    const ty = ground.at(tx, tz)

    // Enclosed trailer body (3.2m wide x 3.2m tall x 8.5m deep, backed in along -Z)
    addBox(3.4, 3.0, 5.4, trailerBody, tx, ty + 1.8, tz - 1.8)
    // Red racing stripe along trailer front & sides
    addBox(3.46, 0.38, 5.44, trailerTrim, tx, ty + 1.45, tz - 1.8)
    // Aluminum roof trim
    addBox(3.5, 0.14, 5.5, aluminum, tx, ty + 3.32, tz - 1.8)
    // Dark recessed interior bay opening at front (+Z) of trailer
    addBox(2.7, 2.35, 0.3, darkMetal, tx, ty + 1.45, tz + 0.82)
    // Lowered aluminum ramp door resting down toward the parking bay (+Z)
    addBox(2.7, 0.1, 2.5, aluminum, tx, ty + 0.32, tz + 2.0, 0, 0.24)
    // Extended pit awning canopy over the parking bay
    addBox(6.8, 0.08, 4.6, canopyMat, tx, ty + 3.2, tz + 3.1, 0, 0.05)
    for (const px of [tx - 3.2, tx + 3.2]) {
      const pole = new Mesh(new CylinderGeometry(0.05, 0.05, 3.2, 6), steel)
      pole.position.set(px, ty + 1.6, tz + 5.2)
      this.group.add(pole)
    }
    // Overhead "YOUR TRAILER" sign on the canopy fascia
    const trailerTex = makeSignTexture('YOUR TRAILER', 'PARK IN BAY TO ENTER', '#171918', '#f0c33c', '#f4efe2')
    this.textures.push(trailerTex)
    const trailerSign = new Mesh(new PlaneGeometry(4.6, 1.05), new MeshBasicMaterial({ map: trailerTex, side: DoubleSide }))
    trailerSign.position.set(tx, ty + 3.45, tz + 5.42)
    this.group.add(trailerSign)

    // Warm LED work light strip under canopy + local point light
    addBox(3.6, 0.08, 0.18, warmGlow, tx, ty + 3.08, tz + 2.6)
    const bayLight = new PointLight(0xffd79a, 12, 18, 1.6)
    bayLight.position.set(tx, ty + 2.9, tz + 3.2)
    this.group.add(bayLight)

    // Pit equipment beside the trailer: red toolbox, spare tires, fuel jugs
    addBox(1.3, 1.05, 0.65, toolboxRed, tx + 2.4, ty + 0.52, tz + 1.6)
    addBox(1.34, 0.06, 0.68, aluminum, tx + 2.4, ty + 1.06, tz + 1.6)
    for (let i = 0; i < 3; i++) {
      const tire = new Mesh(new CylinderGeometry(0.42, 0.42, 0.34, 14), tireRubber)
      tire.rotation.z = Math.PI / 2
      tire.position.set(tx - 2.35, ty + 0.42, tz + 1.2 + i * 0.55)
      this.group.add(tire)
    }
    for (let i = 0; i < 2; i++) {
      addBox(0.32, 0.52, 0.32, jugYellow, tx + 2.35 + i * 0.42, ty + 0.26, tz + 2.55)
    }

    // 4. Painted yellow corner brackets on the ground marking the Trailer parking bay.
    const bx = pits.trailerBay.x
    const bz = pits.trailerBay.z
    const by = ground.at(bx, bz) + 0.04
    const hw = pits.trailerBay.halfWidth - 0.8
    const hl = pits.trailerBay.halfLength - 0.6
    const addStrip = (w: number, l: number, x: number, z: number): void => {
      const m = new Mesh(new PlaneGeometry(w, l), this.bayMarkers)
      m.rotation.x = -Math.PI / 2
      m.position.set(x, by, z)
      this.group.add(m)
    }
    // Four L-shaped corner brackets
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addStrip(1.3, 0.16, bx + sx * (hw - 0.65), bz + sz * hl)
        addStrip(0.16, 1.3, bx + sx * hw, bz + sz * (hl - 0.65))
      }
    }
  }

  update(dt: number, inPits: boolean): void {
    this.time += dt
    this.bayMarkers.opacity = inPits ? 0.55 + 0.3 * Math.sin(this.time * 4.0) : 0.35
  }

  dispose(): void {
    for (const tex of this.textures) tex.dispose()
  }
}
