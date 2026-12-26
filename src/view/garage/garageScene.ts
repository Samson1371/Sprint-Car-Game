import { Color, DirectionalLight, type Group, type Material, PMREMGenerator, Scene, ShaderMaterial, type Texture, Vector3, type WebGLRenderer, type WebGLRenderTarget } from 'three'
import type { Quality } from '../../shared/view'
import type { CarModel } from '../car/carModel'
import { loadModel, loadTexture, meshNamed } from '../render/assets'
import { release } from '../render/release'
import { CarShadow } from '../track/carShadow'
import { type CarShadowUniforms, createBakedMaterial, createGlowMaterial } from '../track/surfaces'
import { Orbit } from './orbit'

const TUBE_COLOUR = new Color(1, 0.93, 0.8)
/** Toward the rows of tube lights: one each side of the car, and the pair over the nose. */
const TUBES = [new Vector3(2.15, 3.2, 0.9).normalize(), new Vector3(-2.15, 3.2, -0.6).normalize(), new Vector3(0.7, 3.0, 3.4).normalize()] as const
const TUBE_STRENGTH = [2.5, 1.9, 1.3] as const

/** Swept concrete with old stains, the car's soft shadow, and a dull shine from the tubes. */
function createFloorMaterial(world: Texture, detail: Texture, shadow: CarShadowUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shadow, uMap: { value: world }, uDetail: { value: detail }, uTube: { value: TUBE_COLOUR } },
    vertexShader: /* glsl */ `
      attribute vec4 color; varying vec2 vUv; varying vec3 vLight; varying vec3 vWorld;
      void main() { vUv = uv; vLight = color.rgb; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uMap; uniform sampler2D uDetail; uniform vec3 uTube;
      uniform sampler2D uShadowMap; uniform mat4 uShadowMatrix[4]; uniform vec3 uShadowShare;
      varying vec2 vUv; varying vec3 vLight; varying vec3 vWorld;
      float tile(int i, vec2 corner) {
        vec3 q = (uShadowMatrix[i] * vec4(vWorld, 1.0)).xyz * 0.5 + 0.5;
        if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
        return texture2D(uShadowMap, (corner + q.xy) * 0.5).r;
      }
      void main() {
        vec3 toEye = normalize(cameraPosition - vWorld);
        vec3 stain = texture2D(uDetail, vWorld.xz * 0.21).rgb;
        vec3 fine = texture2D(uDetail, vWorld.xz * 1.3 + 0.3).rgb;
        float oil = smoothstep(0.60, 0.82, stain.r) * 0.55;
        float clay = smoothstep(0.52, 0.80, fine.r * 0.55 + stain.g * 0.55) * exp(-dot(vWorld.xz * vec2(0.45, 0.30), vWorld.xz * vec2(0.45, 0.30)) * 0.8);
        vec3 base = texture2D(uMap, vUv).rgb * vec3(0.62, 0.58, 0.53) * (0.72 + 0.42 * fine.g);
        // Saw-cut joints every few metres, and the clay that fell off the car.
        vec2 joint = abs(fract((vWorld.xz + vec2(0.0, 1.45)) / vec2(2.7, 2.9) + 0.5) - 0.5) * vec2(2.7, 2.9);
        base *= 1.0 - 0.62 * smoothstep(0.016, 0.006, min(joint.x, joint.y));
        base = mix(base, base * 0.42, oil);
        base = mix(base, vec3(0.30, 0.19, 0.125), clay * 0.55);
        float shade = 1.0 - dot(vec3(tile(0, vec2(0.0, 0.0)), tile(1, vec2(1.0, 0.0)), tile(2, vec2(0.0, 1.0))), uShadowShare);
        shade *= 1.0 - 0.72 * tile(3, vec2(1.0, 1.0));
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

  private constructor(shop: Group, private readonly world: Texture, detail: Texture, quality: Quality) {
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
    dress('floor', createFloorMaterial(world, detail, this.shadow.uniforms))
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
    const [shop, world] = await Promise.all([loadModel('garage'), loadTexture(`world${low ? '-low' : ''}`, { colour: true, anisotropy: low ? 2 : 8 })])
    return new GarageScene(shop, world, detail, quality)
  }

  /** Rolls the car in: wheels straight, tires on flat concrete. */
  takeCar(renderer: WebGLRenderer, car: CarModel): void {
    if (!this.reflections) {
      // The paint reflects this very room.
      const generator = new PMREMGenerator(renderer)
      this.reflections = generator.fromScene(this.scene, 0, 0.1, 30, { position: new Vector3(0, 0.9, 0) })
      generator.dispose()
      this.scene.environment = this.reflections.texture
      this.scene.environmentIntensity = 1.15
    }
    car.root.position.set(0, 0, 0)
    car.root.quaternion.identity()
    car.setGround(new Vector3(0, 1, 0))
    car.setSteer(0)
    car.setMud(0.5)
    this.scene.add(car.root)
    this.shadow.draw(renderer, car.root, TUBES, [0.34, 0.27, 0.15])
    this.key.shadow.needsUpdate = true
  }

  dispose(): void {
    release(this.scene)
    this.shadow.dispose()
    this.key.shadow.dispose()
    this.reflections?.dispose()
    this.world.dispose()
  }
}
