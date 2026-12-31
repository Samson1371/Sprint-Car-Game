import { AdditiveBlending, Color, Group, Mesh, MeshBasicMaterial, SphereGeometry } from 'three'
import type { FlagKind } from '../ui/raceFlag'
import type { Pole } from './poles'

const BEACON_HEIGHT = 4.8

const COLOURS: Readonly<Record<FlagKind, number>> = {
  green: 0x26d95c,
  yellow: 0xffb800,
  red: 0xe62020,
  white: 0xf4f2e8,
  checkered: 0xffffff,
}

/** Trackside flag & caution strobe beacons mounted on the oval's light poles. */
export class TrackLights {
  readonly group = new Group()
  private readonly coreMat: MeshBasicMaterial
  private readonly haloMat: MeshBasicMaterial
  private readonly color = new Color(COLOURS.green)
  private time = 0

  constructor(poles: readonly Pole[]) {
    const coreGeo = new SphereGeometry(0.24, 10, 8)
    const haloGeo = new SphereGeometry(0.95, 10, 8)
    this.coreMat = new MeshBasicMaterial({ color: COLOURS.green, fog: false })
    this.haloMat = new MeshBasicMaterial({
      color: COLOURS.green,
      transparent: true,
      opacity: 0.25,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    })

    for (const pole of poles) {
      const core = new Mesh(coreGeo, this.coreMat)
      const halo = new Mesh(haloGeo, this.haloMat)
      core.position.set(pole.position.x, BEACON_HEIGHT, pole.position.z)
      halo.position.copy(core.position)
      core.matrixAutoUpdate = false
      halo.matrixAutoUpdate = false
      core.updateMatrix()
      halo.updateMatrix()
      halo.renderOrder = 6
      this.group.add(core, halo)
    }
  }

  update(flag: FlagKind, flash: boolean, dt: number): void {
    this.time += dt
    this.color.setHex(COLOURS[flag])
    let pulse = 0.55
    if (flag === 'yellow') {
      // Sharp alternating caution strobe around the track at night
      pulse = Math.sin(this.time * 16) > 0 ? 1.0 : 0.12
    } else if (flag === 'checkered') {
      pulse = 0.45 + 0.55 * Math.abs(Math.sin(this.time * 10))
    } else if (flash) {
      pulse = 0.5 + 0.5 * Math.sin(this.time * 10)
    }
    this.coreMat.color.copy(this.color).multiplyScalar(0.55 + 0.45 * pulse)
    this.haloMat.color.copy(this.color)
    this.haloMat.opacity = (flag === 'yellow' ? 0.55 : flag === 'checkered' ? 0.42 : 0.22) * pulse
  }

  dispose(): void {
    const seen = new Set<Mesh['geometry']>()
    for (const child of this.group.children) {
      if (child instanceof Mesh && !seen.has(child.geometry)) {
        seen.add(child.geometry)
        child.geometry.dispose()
      }
    }
    this.coreMat.dispose()
    this.haloMat.dispose()
  }
}
