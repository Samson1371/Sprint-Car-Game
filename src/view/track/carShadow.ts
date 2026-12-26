import {
  Color, Mesh, MeshBasicMaterial, type Object3D, OrthographicCamera, PlaneGeometry, Plane, Scene, ShaderMaterial, UnsignedByteType, Vector2,
  Vector3, WebGLRenderTarget, type WebGLRenderer, Matrix4,
} from 'three'
import type { CarShadowUniforms } from './surfaces'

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
  private readonly black = new MeshBasicMaterial({ color: 0xffffff, clippingPlanes: [new Plane(new Vector3(0, -1, 0), 0)], side: 2 })
  private readonly solid = new MeshBasicMaterial({ color: 0xffffff, side: 2 })

  /** softness widens the edge of the light's shadows: 1 for lamps far off, more for lamps overhead. */
  constructor(size: number, private readonly softness = 1) {
    this.raw = new WebGLRenderTarget(size, size, { type: UnsignedByteType })
    this.soft = new WebGLRenderTarget(size, size, { type: UnsignedByteType })
    this.uniforms = {
      uShadowMap: { value: this.soft.texture },
      uShadowMatrix: { value: [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()] },
      uShadowShare: { value: new Vector3() },
    }
  }

  draw(renderer: WebGLRenderer, car: Object3D, toLights: readonly Vector3[], shares: readonly number[]): void {
    const size = this.raw.width / 2
    const scene = new Scene()
    scene.background = new Color(0)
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
    // Only what sits close to the ground darkens the patch underneath.
    this.black.clippingPlanes![0]!.setFromNormalAndCoplanarPoint(up.clone().negate(), car.position.clone().addScaledVector(up, 0.42))
    directions.forEach((direction, i) => {
      const camera = new OrthographicCamera(-REACH, REACH, REACH, -REACH, 0.1, 40)
      camera.position.copy(centre).addScaledVector(direction, 20)
      camera.up.set(0, Math.abs(direction.y) > 0.95 ? 0 : 1, Math.abs(direction.y) > 0.95 ? 1 : 0)
      camera.lookAt(centre)
      camera.updateMatrixWorld()
      this.uniforms.uShadowMatrix.value[i]!.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      scene.overrideMaterial = i === 3 ? this.black : this.solid
      this.raw.viewport.set((i % 2) * size, Math.floor(i / 2) * size, size, size)
      this.raw.scissor.copy(this.raw.viewport)
      this.raw.scissorTest = true
      renderer.setRenderTarget(this.raw)
      renderer.render(scene, camera)
    })
    home?.add(car)
    this.blur(renderer)
    renderer.setRenderTarget(null)
    renderer.localClippingEnabled = wasClipping
    renderer.shadowMap.enabled = wasShadow
    this.uniforms.uShadowShare.value.set(shares[0] ?? 0, shares[1] ?? 0, shares[2] ?? 0)
  }

  private blur(renderer: WebGLRenderer): void {
    const material = new ShaderMaterial({
      uniforms: { uMap: { value: this.raw.texture }, uSpread: { value: (0.9 * this.softness * this.raw.width) / 1024 }, uTexel: { value: new Vector2(1 / this.raw.width, 1 / this.raw.height) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec2 uTexel; uniform float uSpread; varying vec2 vUv;
        void main() {
          // The patch under the car (top right) is softest: it stands in for light blocked from every side.
          bool under = vUv.x > 0.5 && vUv.y > 0.5;
          float spread = under ? uSpread * 3.0 + 2.0 : uSpread;
          vec2 low = floor(vUv * 2.0) * 0.5 + uTexel, high = low + 0.5 - 2.0 * uTexel;
          float sum = 0.0, weight = 0.0;
          for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) {
            float w = exp(-float(x * x + y * y) / 9.0);
            sum += w * texture2D(uMap, clamp(vUv + vec2(x, y) * uTexel * spread, low, high)).r;
            weight += w;
          }
          gl_FragColor = vec4(vec3(sum / weight), 1.0);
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
    this.black.dispose()
    this.solid.dispose()
  }
}
