import { Color, DirectionalLight, type Group, type Material, PMREMGenerator, Scene, ShaderMaterial, type Texture, Vector3, type WebGLRenderer, type WebGLRenderTarget } from 'three'
import type { Quality } from '../../shared/view'
import type { CarModel } from '../car/carModel'
import { loadModel, loadTexture, meshNamed } from '../render/assets'
import { loadTogether, release } from '../render/release'
import { createBakedMaterial, createGlowMaterial } from '../shading/baked'
import { CAR_SHADOW, CarShadow, type CarShadowUniforms } from '../shading/carShadow'
import { Orbit } from './orbit'

const TUBE_COLOUR = new Color(1, 0.93, 0.8)
/** Toward the rows of tube lights: one each side of the car, and the pair over the nose. */
const TUBES = [new Vector3(2.15, 3.2, 0.9).normalize(), new Vector3(-2.15, 3.2, -0.6).normalize(), new Vector3(0.7, 3.0, 3.4).normalize()] as const
const TUBE_STRENGTH = [2.5, 1.9, 1.3] as const

/** Swept concrete with old stains, the car's soft shadow, and a dull shine from the tubes. */
function createFloorMaterial(concrete: Texture, detail: Texture, shadow: CarShadowUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shadow, uMap: { value: concrete }, uDetail: { value: detail }, uTube: { value: TUBE_COLOUR } },
    vertexShader: /* glsl */ `
      attribute vec4 color; varying vec2 vUv; varying vec3 vLight; varying vec3 vWorld;
      void main() { vUv = uv; vLight = color.rgb; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uMap; uniform sampler2D uDetail; uniform vec3 uTube;
      varying vec2 vUv; varying vec3 vLight; varying vec3 vWorld;
      ${CAR_SHADOW}
      void main() {
        vec3 toEye = normalize(cameraPosition - vWorld);
        vec3 stain = texture2D(uDetail, vWorld.xz * 0.21).rgb;
        vec3 fine = texture2D(uDetail, vWorld.xz * 1.3 + 0.3).rgb;
        float oil = smoothstep(0.66, 0.90, stain.r) * 0.40;
        float clay = smoothstep(0.52, 0.80, fine.r * 0.55 + stain.g * 0.55) * exp(-dot(vWorld.xz * vec2(0.45, 0.30), vWorld.xz * vec2(0.45, 0.30)) * 0.8);
        // A photo of a real shop floor, 2.3 m across, with a second turned copy to break up the repeat.
        vec3 base = mix(texture2D(uMap, vWorld.xz * 0.43).rgb, texture2D(uMap, vWorld.zx * vec2(-0.27, 0.27) + 0.3).rgb, 0.4) * vec3(0.86, 0.90, 0.96);
        // Saw-cut joints every few metres, and the clay that fell off the car.
        vec2 joint = abs(fract((vWorld.xz + vec2(0.0, 1.45)) / vec2(2.7, 2.9) + 0.5) - 0.5) * vec2(2.7, 2.9);
        base *= 1.0 - 0.62 * smoothstep(0.016, 0.006, min(joint.x, joint.y));
        base = mix(base, base * 0.42, oil);
        base = mix(base, vec3(0.30, 0.19, 0.125), clay * 0.55);
        float shade = carShade(vWorld);
        vec3 colour = base * vLight * vLight * 6.0 * shade;
        // Long, broken reflections of the tubes in the worn-smooth concrete.
        vec3 bounce = reflect(-toEye, normalize(vec3((fine.r - 0.5) * 0.10, 1.0, (fine.g - 0.5) * 0.10)));
        vec3 hit = vWorld + bounce * (3.55 - vWorld.y) / max(bounce.y, 0.05);
        float row = min(abs(hit.x - 2.15), abs(hit.x + 2.15)), run = min(min(abs(hit.z + 3.0), abs(hit.z - 0.2)), abs(hit.z - 3.4));
        float tube = smoothstep(0.75, 0.0, row) * smoothstep(1.75, 0.85, run);
        float fresnel = 0.03 + 0.55 * pow(1.0 - max(toEye.y, 0.0), 5.0);
        colour += uTube * tube * fresnel * (0.55 + 0.8 * oil) * (1.0 - clay) * mix(0.35, 1.0, shade) * 1.5;
        gl_FragColor = vec4(colour, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

/** The race shop, with the car in the middle of the floor. */
export class GarageScene {
  readonly scene = new Scene()
  readonly orbit = new Orbit()
  private readonly shadow: CarShadow
  private readonly key: DirectionalLight
  private reflections: WebGLRenderTarget<Texture> | null = null

  private constructor(shop: Group, private readonly world: Texture, private readonly concrete: Texture, detail: Texture, quality: Quality) {
    this.shadow = new CarShadow(quality === 'high' ? 1024 : 512, 3)
    const clear = { uHazeColour: { value: new Color(0) }, uHazeDensity: { value: 0 } }
    const dress = (name: string, material: Material): void => {
      const mesh = meshNamed(shop, name)
      ;(mesh.material as Material).dispose()
      mesh.material = material
      mesh.matrixAutoUpdate = false
    }
    dress('shop', createBakedMaterial(world, 1.0, undefined, clear))
    dress('glow', createGlowMaterial(world))
    dress('floor', createFloorMaterial(concrete, detail, this.shadow.uniforms))
    const lights = TUBES.map((toward, i) => {
      const light = new DirectionalLight(TUBE_COLOUR, TUBE_STRENGTH[i])
      light.position.copy(toward).multiplyScalar(8)
      light.position.y += 0.8
      light.target.position.set(0, 0.8, 0)
      this.scene.add(light, light.target)
      return light
    })
    this.key = lights[0]!
    this.key.castShadow = true
    this.key.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024)
    Object.assign(this.key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 3, far: 13 })
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.012
    this.key.shadow.radius = 4
    this.key.shadow.autoUpdate = false
    this.scene.add(shop)
  }

  static async load(quality: Quality, detail: Texture): Promise<GarageScene> {
    const low = quality === 'low'
    const [shop, world, concrete] = await loadTogether([
      loadModel('garage'),
      loadTexture(`world${low ? '-low' : ''}`, { colour: true, anisotropy: low ? 2 : 8 }),
      loadTexture('floor', { colour: true, repeat: true, anisotropy: low ? 4 : 12 }),
    ])
    return new GarageScene(shop, world, concrete, detail, quality)
  }

  /** Rolls the car in: wheels straight, tires on flat concrete. */
  takeCar(renderer: WebGLRenderer, car: CarModel): void {
    if (!this.reflections) {
      // The paint reflects this very room.
      const generator = new PMREMGenerator(renderer)
      try {
        this.reflections = generator.fromScene(this.scene, 0, 0.1, 30, { position: new Vector3(0, 0.9, 0) })
      } finally {
        generator.dispose()
      }
      this.scene.environment = this.reflections.texture
      this.scene.environmentIntensity = 1.15
    }
    car.root.position.set(0, 0, 0)
    car.root.quaternion.identity()
    car.setGround(new Vector3(0, 1, 0))
    car.stand(0)
    car.setMud(0.5)
    this.scene.add(car.root)
    this.shadow.draw(renderer, car.root, TUBES, [0.38, 0.31, 0.19])
    this.key.shadow.needsUpdate = true
  }

  /** After the graphics card has been lost: the reflections are made again when the car next rolls in. */
  redraw(): void {
    this.reflections?.dispose()
    this.reflections = null
    this.scene.environment = null
  }

  dispose(): void {
    release(this.scene)
    this.shadow.dispose()
    this.key.shadow.dispose()
    this.reflections?.dispose()
    this.world.dispose()
    this.concrete.dispose()
  }
}
