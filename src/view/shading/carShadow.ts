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
}

/** carShade(p): how much light still reaches the ground at p, past the car. */
export const CAR_SHADOW = /* glsl */ `
  uniform sampler2D uShadowMap; uniform mat4 uShadowMatrix[4]; uniform vec3 uShadowShare;
  vec2 shadowTile(int i, vec2 corner, vec3 p) {
    vec3 q = (uShadowMatrix[i] * vec4(p, 1.0)).xyz * 0.5 + 0.5;
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return vec2(0.0);
    return texture2D(uShadowMap, (corner + q.xy) * 0.5).rg;
  }
  float carShade(vec3 p) {
    vec3 blocked = vec3(shadowTile(0, vec2(0.0, 0.0), p).r, shadowTile(1, vec2(1.0, 0.0), p).r, shadowTile(2, vec2(0.0, 1.0), p).r);
    // Red is the wide soft patch under the car, green the dark line where the tires touch.
    vec2 under = shadowTile(3, vec2(1.0, 1.0), p);
    return (1.0 - dot(blocked, uShadowShare)) * (1.0 - 0.86 * under.r) * (1.0 - 0.92 * smoothstep(0.0, 0.75, under.g));
  }`

/** Half the width of ground each shadow picture covers, in metres. */
const REACH = 3.4

/**
 * Shadows the car throws on the clay from its three nearest poles, plus the dark patch right under it.
 * Each is a small picture of the car from the light's side. The car is posed, so they are drawn once, not every frame.
 */
export class CarShadow {
  readonly uniforms: CarShadowUniforms
  private readonly raw: WebGLRenderTarget
  private readonly soft: WebGLRenderTarget
  /** Parts of the car low enough to darken the ground under it (red), and only the bottom of the tires (green). */
  private readonly low = CarShadow.slice(0xff0000)
  private readonly touching = CarShadow.slice(0x00ff00)
  private readonly solid = new MeshBasicMaterial({ color: 0xffffff, side: 2 })

  /** softness widens the edge of the light's shadows: 1 for lamps far off, more for lamps overhead. */
  constructor(size: number, private readonly softness = 1) {
    this.raw = new WebGLRenderTarget(size, size, { type: UnsignedByteType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
    this.soft = new WebGLRenderTarget(size, size, { type: UnsignedByteType })
    this.uniforms = {
      uShadowMap: { value: this.soft.texture },
      uShadowMatrix: { value: [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()] },
      uShadowShare: { value: new Vector3() },
    }
  }

  private static slice(colour: number): MeshBasicMaterial {
    return new MeshBasicMaterial({ color: colour, clippingPlanes: [new Plane()], side: 2, blending: AdditiveBlending, depthTest: false })
  }

  draw(renderer: WebGLRenderer, car: Object3D, toLights: readonly Vector3[], shares: readonly number[]): void {
    const size = this.raw.width / 2
    const scene = new Scene()
    const black = new Color(0)
    scene.background = black
    const home = car.parent
    scene.add(car)
    car.updateMatrixWorld(true)
    const up = new Vector3(0, 1, 0).applyQuaternion(car.quaternion)
    const centre = car.position.clone().addScaledVector(up, 0.7)
    const wasClipping = renderer.localClippingEnabled
    const wasShadow = renderer.shadowMap.enabled
    renderer.localClippingEnabled = true
    renderer.shadowMap.enabled = false
    const directions = [...toLights, up]
    for (const [slice, height] of [[this.low, 0.60], [this.touching, 0.13]] as const) {
      slice.clippingPlanes![0]!.setFromNormalAndCoplanarPoint(up.clone().negate(), car.position.clone().addScaledVector(up, height))
    }
    const wasClearing = renderer.autoClear
    directions.forEach((direction, i) => {
      const camera = new OrthographicCamera(-REACH, REACH, REACH, -REACH, 0.1, 40)
      camera.position.copy(centre).addScaledVector(direction, 20)
      camera.up.set(0, Math.abs(direction.y) > 0.95 ? 0 : 1, Math.abs(direction.y) > 0.95 ? 1 : 0)
      camera.lookAt(centre)
      camera.updateMatrixWorld()
      this.uniforms.uShadowMatrix.value[i]!.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.raw.viewport.set((i % 2) * size, Math.floor(i / 2) * size, size, size)
      this.raw.scissor.copy(this.raw.viewport)
      this.raw.scissorTest = true
      renderer.setRenderTarget(this.raw)
      renderer.autoClear = true
      for (const material of i === 3 ? [this.low, this.touching] : [this.solid]) {
        scene.overrideMaterial = material
        renderer.render(scene, camera)
        // The second slice goes on top of the first.
        scene.background = null
        renderer.autoClear = false
      }
      scene.background = black
    })
    renderer.autoClear = wasClearing
    home?.add(car)
    this.blur(renderer)
    renderer.setRenderTarget(null)
    renderer.localClippingEnabled = wasClipping
    renderer.shadowMap.enabled = wasShadow
    this.uniforms.uShadowShare.value.set(shares[0] ?? 0, shares[1] ?? 0, shares[2] ?? 0)
  }

  private blur(renderer: WebGLRenderer): void {
    const material = new ShaderMaterial({
      uniforms: { uMap: { value: this.raw.texture }, uSpread: { value: (0.9 * this.softness * this.raw.width) / 1024 }, uUnder: { value: (4.5 * this.raw.width) / 1024 }, uTexel: { value: new Vector2(1 / this.raw.width, 1 / this.raw.height) } },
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
    const quad = new Mesh(new PlaneGeometry(2, 2), material)
    quad.frustumCulled = false
    const scene = new Scene()
    scene.add(quad)
    renderer.setRenderTarget(this.soft)
    renderer.render(scene, new OrthographicCamera())
    quad.geometry.dispose()
    material.dispose()
  }

  dispose(): void {
    this.raw.dispose()
    this.soft.dispose()
    this.low.dispose()
    this.touching.dispose()
    this.solid.dispose()
  }
}
