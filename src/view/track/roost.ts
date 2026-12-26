import { Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, type Object3D, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { Quality } from '../../shared/view'
import { LAMP_COLOUR } from '../shading/common'

/** The still car, moving dirt: thrown clay runs slower than life so the shape of the spray can be read. */
const PACE = 0.55
const GRAVITY = 9.8

interface Throw {
  /** Where on the car it leaves from, in car space. */
  from: Vector3
  width: number
  share: number
  strength: number
}

/** The right rear does nearly all the work in a slide. */
const THROWS: readonly Throw[] = [
  { from: new Vector3(-0.855, 0.10, -1.42), width: 0.36, share: 0.76, strength: 1 },
  { from: new Vector3(0.73, 0.08, -1.40), width: 0.30, share: 0.17, strength: 0.62 },
  { from: new Vector3(-0.66, 0.05, 1.0), width: 0.16, share: 0.07, strength: 0.34 },
]

function random(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface RoostLight {
  /** Toward the strongest pole. */
  key: Vector3
  strength: number
}

/** Clay coming off the tires: hard clods and a sheet of crumbs, with dust hanging behind them. */
export class Roost {
  readonly group = new Group()
  private readonly time = { value: 0 }

  constructor(car: Object3D, travel: Vector3, light: RoostLight, quality: Quality) {
    const count = quality === 'high' ? 3400 : 1300
    const puffs = quality === 'high' ? 70 : 34
    this.group.add(this.clods(car, travel, light, count, quality), this.dust(car, travel, light, puffs))
  }

  update(dt: number): void {
    this.time.value += dt * PACE
  }

  private clods(car: Object3D, travel: Vector3, light: RoostLight, count: number, quality: Quality): Mesh {
    const r = random(12)
    const start = new Float32Array(count * 3)
    const velocity = new Float32Array(count * 3)
    const shape = new Float32Array(count * 4)
    const nose = new Vector3(0, 0, 1).applyQuaternion(car.quaternion)
    const up = new Vector3(0, 1, 0).applyQuaternion(car.quaternion)
    const side = new Vector3(1, 0, 0).applyQuaternion(car.quaternion)
    let index = 0
    for (const spot of THROWS) {
      for (let n = 0; n < Math.round(count * spot.share) && index < count; n++, index++) {
        const from = spot.from.clone()
        from.x += (r() - 0.5) * spot.width
        from.applyMatrix4(car.matrixWorld)
        // Most clay leaves in a low, fast fan. A few pieces ride the tread up and go high.
        const high = r() ** 2.6
        const speed = (5.5 + 6.5 * r()) * spot.strength
        const v = nose.clone().multiplyScalar(-speed * (0.95 - 0.35 * high))
          .addScaledVector(up, (0.8 + 5.6 * high + 1.5 * r()) * spot.strength)
          .addScaledVector(side, (r() + r() - 1) * 2.0 * spot.strength)
          .addScaledVector(travel, -2.4 * spot.strength)
        from.toArray(start, index * 3)
        v.toArray(velocity, index * 3)
        // Damp clay shears off the tread as crumbs. The biggest lumps are about the size of a walnut.
        const size = 0.006 + 0.013 * r() ** 4
        shape.set([size, r(), 0.75 + r() * 0.75, r()], index * 4)
      }
    }
    const base = new IcosahedronGeometry(1, quality === 'high' ? 1 : 0)
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', base.getAttribute('position'))
    geometry.setAttribute('normal', base.getAttribute('normal'))
    geometry.setAttribute('start', new InstancedBufferAttribute(start, 3))
    geometry.setAttribute('velocity', new InstancedBufferAttribute(velocity, 3))
    geometry.setAttribute('shape', new InstancedBufferAttribute(shape, 4))
    geometry.instanceCount = index
    const material = new ShaderMaterial({
      uniforms: { uTime: this.time, uKey: { value: light.key }, uStrength: { value: light.strength }, uLamp: { value: LAMP_COLOUR }, uUp: { value: up } },
      vertexShader: /* glsl */ `
        attribute vec3 start; attribute vec3 velocity; attribute vec4 shape;
        uniform float uTime; uniform vec3 uKey; uniform vec3 uUp; varying float vLit; varying float vTone; varying vec3 vPiece;
        void main() {
          vPiece = position + shape.w * 7.0;
          float t = fract(uTime / shape.z + shape.y) * shape.z;
          // Air slows the small pieces first.
          float drag = mix(2.2, 0.55, clamp(shape.x * 60.0, 0.0, 1.0));
          float run = (1.0 - exp(-drag * t)) / drag;
          vec3 v = velocity * exp(-drag * t); v.y -= ${GRAVITY.toFixed(1)} * t;
          vec3 centre = start + velocity * run; centre.y -= ${(GRAVITY / 2).toFixed(1)} * t * t;
          float height = dot(centre - start, uUp);
          float size = shape.x * step(-0.10, height);
          float a = uTime * (6.0 + 9.0 * shape.w) + shape.w * 40.0, c = cos(a), s = sin(a);
          mat3 tumble = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
          // No two lumps alike: each is pinched and torn its own way, never a cut stone.
          vec3 k = position * 2.3 + shape.w * 41.0;
          float lump = 1.0 + 0.30 * sin(k.x + 1.9 * sin(k.y)) + 0.22 * sin(k.z * 1.7 + k.x);
          vec3 p = tumble * (position * lump * vec3(1.0, 0.62 + 0.3 * shape.w, 1.25)) * size;
          // Fast pieces smear along the way they fly.
          vec3 way = normalize(v);
          p += way * dot(p, way) * length(v) * 0.16;
          vLit = 0.36 + 0.95 * max(dot(tumble * normalize(normal * 0.25 + position), uKey), 0.0);
          vTone = shape.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(centre + p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        uniform float uStrength; uniform vec3 uLamp; varying float vLit; varying float vTone; varying vec3 vPiece;
        void main() {
          // Crumbly, not carved: pits and damp spots break up the flat sides.
          vec3 q = vPiece * 3.1;
          float crumb = 0.5 + 0.25 * (sin(q.x * 2.3 + 1.7 * sin(q.y * 1.9)) + sin(q.z * 2.9 + 1.3 * sin(q.x * 3.7 + q.y)));
          vec3 clay = mix(vec3(0.095, 0.050, 0.029), vec3(0.27, 0.165, 0.100), vTone * vTone) * (0.45 + 0.85 * crumb);
          gl_FragColor = vec4(clay * uLamp * vLit * uStrength, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    base.dispose()
    return mesh
  }

  private dust(car: Object3D, travel: Vector3, light: RoostLight, count: number): Mesh {
    const r = random(31)
    const start = new Float32Array(count * 3)
    const velocity = new Float32Array(count * 3)
    const shape = new Float32Array(count * 4)
    const nose = new Vector3(0, 0, 1).applyQuaternion(car.quaternion)
    for (let i = 0; i < count; i++) {
      const spot = THROWS[r() < 0.80 ? 0 : 1]!
      const from = spot.from.clone()
      from.x += (r() - 0.5) * 0.4
      from.applyMatrix4(car.matrixWorld)
      const v = nose.clone().multiplyScalar(-2.6 - 3.4 * r()).addScaledVector(travel, -1.8 - r() * 2).add(new Vector3((r() - 0.5) * 1.1, 0.35 + r() * 1.25, (r() - 0.5) * 1.1))
      from.toArray(start, i * 3)
      v.toArray(velocity, i * 3)
      shape.set([0.5 + r() * 0.8, (i + r()) / count, 1.7 + r() * 1.1, r()], i * 4)
    }
    const base = new PlaneGeometry(1, 1)
    const geometry = new InstancedBufferGeometry()
    geometry.index = base.index
    geometry.setAttribute('position', base.getAttribute('position'))
    geometry.setAttribute('uv', base.getAttribute('uv'))
    geometry.setAttribute('start', new InstancedBufferAttribute(start, 3))
    geometry.setAttribute('velocity', new InstancedBufferAttribute(velocity, 3))
    geometry.setAttribute('shape', new InstancedBufferAttribute(shape, 4))
    geometry.instanceCount = count
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      uniforms: { uTime: this.time, uStrength: { value: light.strength }, uLamp: { value: LAMP_COLOUR } },
      vertexShader: /* glsl */ `
        attribute vec3 start; attribute vec3 velocity; attribute vec4 shape;
        uniform float uTime; varying vec2 vUv; varying float vAge; varying float vSeed;
        void main() {
          float t = fract(uTime / shape.z + shape.y) * shape.z;
          vAge = t / shape.z; vSeed = shape.w;
          vec3 centre = start + velocity * (1.0 - exp(-1.5 * t)) / 1.5;
          float size = shape.x * (0.35 + 2.7 * sqrt(vAge));
          centre.y += size * 0.22;
          float a = shape.w * 6.28 + t * (shape.w - 0.5) * 0.7, c = cos(a), s = sin(a);
          vUv = uv * 2.0 - 1.0;
          vec4 view = viewMatrix * vec4(centre, 1.0);
          view.xy += mat2(c, s, -s, c) * position.xy * size;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        uniform float uStrength; uniform vec3 uLamp; varying vec2 vUv; varying float vAge; varying float vSeed;
        void main() {
          float r = length(vUv);
          float ragged = 0.18 * sin(vUv.x * 5.0 + vSeed * 30.0) * sin(vUv.y * 6.0 + vSeed * 17.0) + 0.10 * sin(vUv.x * 11.0 - vUv.y * 9.0 + vSeed * 50.0);
          float puff = smoothstep(1.0, 0.0, r + ragged * r);
          float alpha = puff * puff * smoothstep(0.0, 0.06, vAge) * pow(1.0 - vAge, 1.4) * 0.42;
          vec3 colour = vec3(0.34, 0.23, 0.155) * uLamp * uStrength * (0.30 + 0.12 * vUv.y);
          gl_FragColor = vec4(colour, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = 5
    return mesh
  }
}
