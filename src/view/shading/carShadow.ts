import {
  AdditiveBlending, Color, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, type Object3D, OrthographicCamera, PlaneGeometry, Plane, Scene, ShaderMaterial, UnsignedByteType, Vector2,
  type Texture, Vector3, WebGLRenderTarget, type WebGLRenderer, Matrix4,
} from 'three'

/** Where the car's shadows fall. Shared by every surface the car can stand on. */
export interface CarShadowUniforms {
  uShadowMap: { value: Texture | null }
  uShadowMatrix: { value: Matrix4[] }
  /** How much of the light here comes from each of the three nearest poles. */
  uShadowShare: { value: Vector3 }
  /** Where the car is. Ground far from it skips the shadows altogether. */
  uShadowAt: { value: Vector3 }
}

/** carShade(p): how much light still reaches the ground at p, past the car. */
export const CAR_SHADOW = /* glsl */ `
  uniform sampler2D uShadowMap; uniform mat4 uShadowMatrix[4]; uniform vec3 uShadowShare; uniform vec3 uShadowAt;
  vec2 shadowTile(int i, vec2 corner, vec3 p) {
    vec3 q = (uShadowMatrix[i] * vec4(p, 1.0)).xyz * 0.5 + 0.5;
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return vec2(0.0);
    return texture2D(uShadowMap, (corner + q.xy) * 0.5).rg;
  }
  float carShade(vec3 p) {
    vec3 away = p - uShadowAt;
    if (dot(away, away) > 81.0) return 1.0;
    vec3 blocked = vec3(shadowTile(0, vec2(0.0, 0.0), p).r, shadowTile(1, vec2(1.0, 0.0), p).r, shadowTile(2, vec2(0.0, 1.0), p).r);
    // Red is the wide soft patch under the car, green the dark line where the tires touch.
    vec2 under = shadowTile(3, vec2(1.0, 1.0), p);
    return (1.0 - dot(blocked, uShadowShare)) * (1.0 - 0.86 * under.r) * (1.0 - 0.92 * smoothstep(0.0, 0.75, under.g));
  }`

/** Half the width of ground each shadow picture covers, in metres. */
const REACH = 3.4

const TILES = 4
/** The patch right under the car. The other three are the poles. */
const UNDER = 3

/**
 * Shadows the car throws on the clay from its three nearest poles, plus the dark patch right under it.
 * Each is a small picture of the car from the light's side. For a car that stands still they are drawn once. For a moving
 * car one of the four is drawn again each frame, and all four ride along with it, so none is ever more than a few frames old.
 */
export class CarShadow {
  readonly uniforms: CarShadowUniforms
  private readonly raw: WebGLRenderTarget
  private readonly soft: WebGLRenderTarget
  /** Parts of the car low enough to darken the ground under it (red), and only the bottom of the tires (green). */
  private readonly low = CarShadow.slice(0xff0000)
  private readonly touching = CarShadow.slice(0x00ff00)
  private readonly solid = new MeshBasicMaterial({ color: 0xffffff, side: 2 })
  private readonly scene = new Scene()
  private readonly black = new Color(0)
  private readonly camera = new OrthographicCamera(-REACH, REACH, REACH, -REACH, 0.1, 40)
  private readonly blurCamera = new OrthographicCamera()
  private readonly blurQuad: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly blurScene = new Scene()
  /** From the car's own space to each picture, as it was when the picture was drawn. */
  private readonly fromCar = Array.from({ length: TILES }, () => new Matrix4())
  private readonly up = new Vector3()
  private readonly centre = new Vector3()
  private readonly point = new Vector3()
  private readonly toCar = new Matrix4()
  private next = 0

  /** softness widens the edge of the light's shadows: 1 for lamps far off, more for lamps overhead. */
  constructor(size: number, softness = 1) {
    this.raw = new WebGLRenderTarget(size, size, { type: UnsignedByteType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
    this.soft = new WebGLRenderTarget(size, size, { type: UnsignedByteType })
    this.uniforms = {
      uShadowMap: { value: this.soft.texture },
      uShadowMatrix: { value: Array.from({ length: TILES }, () => new Matrix4()) },
      uShadowShare: { value: new Vector3() },
      uShadowAt: { value: new Vector3() },
    }
    this.blurQuad = new Mesh(new PlaneGeometry(2, 2), createBlurMaterial(this.raw, softness))
    this.blurQuad.frustumCulled = false
    this.blurScene.add(this.blurQuad)
  }

  private static slice(colour: number): MeshBasicMaterial {
    return new MeshBasicMaterial({ color: colour, clippingPlanes: [new Plane()], side: 2, blending: AdditiveBlending, depthTest: false })
  }

  /** Draws all four. `toLights` point from the car to the poles; `shares` is the part of the light each one gives. */
  draw(renderer: WebGLRenderer, car: Object3D, toLights: readonly Vector3[], shares: readonly number[]): void {
    this.drawTiles(renderer, car, toLights, [0, 1, 2, UNDER])
    this.ride(car, shares)
  }

  /** For a moving car: draws the next one of the four, and brings the others along. */
  follow(renderer: WebGLRenderer, car: Object3D, toLights: readonly Vector3[], shares: readonly number[]): void {
    this.drawTiles(renderer, car, toLights, [this.next])
    this.next = (this.next + 1) % TILES
    this.ride(car, shares)
  }

  private ride(car: Object3D, shares: readonly number[]): void {
    this.toCar.copy(car.matrixWorld).invert()
    this.uniforms.uShadowMatrix.value.forEach((matrix, i) => matrix.multiplyMatrices(this.fromCar[i]!, this.toCar))
    this.uniforms.uShadowShare.value.set(shares[0] ?? 0, shares[1] ?? 0, shares[2] ?? 0)
    this.uniforms.uShadowAt.value.copy(car.position)
  }

  private drawTiles(renderer: WebGLRenderer, car: Object3D, toLights: readonly Vector3[], tiles: readonly number[]): void {
    const { scene, camera, up, centre, raw } = this
    const home = car.parent
    scene.add(car)
    car.updateMatrixWorld(true)
    up.set(0, 1, 0).applyQuaternion(car.quaternion)
    centre.copy(car.position).addScaledVector(up, 0.7)
    const wasClipping = renderer.localClippingEnabled, wasShadow = renderer.shadowMap.enabled, wasClearing = renderer.autoClear
    try {
      renderer.localClippingEnabled = true
      renderer.shadowMap.enabled = false
      for (const [slice, height] of [[this.low, 0.60], [this.touching, 0.13]] as const) {
        const plane = slice.clippingPlanes![0]!
        plane.setFromNormalAndCoplanarPoint(plane.normal.copy(up).negate(), this.point.copy(car.position).addScaledVector(up, height))
      }
      const size = raw.width / 2
      for (const i of tiles) {
        const direction = i === UNDER ? up : toLights[i]!
        camera.position.copy(centre).addScaledVector(direction, 20)
        const overhead = Math.abs(direction.y) > 0.95
        camera.up.set(0, overhead ? 0 : 1, overhead ? 1 : 0)
        camera.lookAt(centre)
        camera.updateMatrixWorld()
        this.fromCar[i]!.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(car.matrixWorld)
        raw.viewport.set((i % 2) * size, Math.floor(i / 2) * size, size, size)
        raw.scissor.copy(raw.viewport)
        raw.scissorTest = true
        renderer.setRenderTarget(raw)
        renderer.autoClear = true
        scene.background = this.black
        for (const material of i === UNDER ? [this.low, this.touching] : [this.solid]) {
          scene.overrideMaterial = material
          renderer.render(scene, camera)
          // The second slice goes on top of the first.
          scene.background = null
          renderer.autoClear = false
        }
      }
      renderer.autoClear = wasClearing
      if (home) home.add(car)
      else car.removeFromParent()
      for (const i of tiles) this.blur(renderer, i)
    } finally {
      if (home) home.add(car)
      else if (car.parent === scene) car.removeFromParent()
      renderer.autoClear = wasClearing
      renderer.setRenderTarget(null)
      renderer.localClippingEnabled = wasClipping
      renderer.shadowMap.enabled = wasShadow
    }
  }

  private blur(renderer: WebGLRenderer, tile: number): void {
    const size = this.soft.width / 2
    this.soft.scissor.set((tile % 2) * size, Math.floor(tile / 2) * size, size, size)
    this.soft.scissorTest = true
    renderer.setRenderTarget(this.soft)
    renderer.render(this.blurScene, this.blurCamera)
  }

  dispose(): void {
    this.raw.dispose()
    this.soft.dispose()
    this.low.dispose()
    this.touching.dispose()
    this.solid.dispose()
    this.blurQuad.geometry.dispose()
    this.blurQuad.material.dispose()
  }
}

function createBlurMaterial(raw: WebGLRenderTarget, softness: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uMap: { value: raw.texture }, uSpread: { value: (0.9 * softness * raw.width) / 1024 }, uUnder: { value: (4.5 * raw.width) / 1024 }, uTexel: { value: new Vector2(1 / raw.width, 1 / raw.height) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec2 uTexel; uniform float uSpread; uniform float uUnder; varying vec2 vUv;
      void main() {
        // The patch under the car (top right) is softest: it stands in for light blocked from every side.
        bool under = vUv.x > 0.5 && vUv.y > 0.5;
        float spread = under ? uUnder : uSpread;
        vec2 low = floor(vUv * 2.0) * 0.5 + uTexel, high = low + 0.5 - 2.0 * uTexel;
        vec2 sum = vec2(0.0);
        float weight = 0.0;
        for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) {
          float w = exp(-float(x * x + y * y) / 9.0);
          // Wide steps read a smaller copy of the picture, so no stripes show between them.
          sum.r += w * textureLod(uMap, clamp(vUv + vec2(x, y) * uTexel * spread, low, high), log2(max(spread, 1.0))).r;
          if (under) sum.g += w * texture2D(uMap, clamp(vUv + vec2(x, y) * uTexel * uUnder * 0.42, low, high)).g;
          weight += w;
        }
        gl_FragColor = vec4(sum / weight, 0.0, 1.0);
      }`,
    depthTest: false,
  })
}
