import { AdditiveBlending, type BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import type { Quality } from '../../shared/view'
import { LAMP_COVER, type LampCoverUniforms } from '../race/lampCover'
import { LAMP_COLOUR } from '../shading/common'
import type { Pole } from './poles'

/** The glow round each bank of lamps, and the dusty shafts of light under them. */
export function createGlare(poles: readonly Pole[], quality: Quality, cover: LampCoverUniforms): Group {
  const group = new Group()
  group.add(createHalos(poles, quality, cover), createBeams(poles))
  return group
}

function perPole(base: PlaneGeometry, poles: readonly Pole[]): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry()
  geometry.index = base.index
  geometry.setAttribute('position', base.getAttribute('position') as BufferAttribute)
  geometry.setAttribute('uv', base.getAttribute('uv') as BufferAttribute)
  geometry.setAttribute('head', new InstancedBufferAttribute(new Float32Array(poles.flatMap((p) => p.position.toArray())), 3))
  geometry.setAttribute('aim', new InstancedBufferAttribute(new Float32Array(poles.flatMap((p) => p.direction.toArray())), 3))
  geometry.instanceCount = poles.length
  return geometry
}

const FINISH = '#include <tonemapping_fragment>\n#include <colorspace_fragment>'

/** Half the width and half the height of a bank of lamps, in metres. */
const BANK_WIDE = '2.2'
const BANK_HIGH = '1.1'

function createHalos(poles: readonly Pole[], quality: Quality, cover: LampCoverUniforms): Mesh {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    // High adds its own bloom on top, so it needs less here.
    uniforms: { uLamp: { value: LAMP_COLOUR }, uStrength: { value: quality === 'high' ? 0.5 : 0.8 }, ...cover },
    vertexShader: /* glsl */ `
      attribute vec3 head; attribute vec3 aim; varying vec2 vUv; varying float vFacing; varying float vOpen;
      ${LAMP_COVER}
      void main() {
        vUv = uv * 2.0 - 1.0;
        vec3 toEye = normalize(cameraPosition - head);
        // Lamps glare at people they point toward. From behind there is only the lit dust.
        vFacing = 0.10 + 0.90 * smoothstep(-0.05, 0.75, dot(toEye, aim));
        // The glow spills over whatever is in front of it, so it fades as a whole as the car covers the lamps, and
        // sits on the ones still in sight.
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toEye));
        vec4 seen = lampSeen(head, right * ${BANK_WIDE}, cross(toEye, right) * ${BANK_HIGH});
        vOpen = smoothstep(0.25, 0.8, seen.w);
        vec4 view = viewMatrix * vec4(seen.xyz, 1.0);
        float size = 5.5 + 0.045 * -view.z;
        view.xy += position.xy * size * (0.5 + 0.5 * vFacing);
        view.z += 1.0;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform vec3 uLamp; uniform float uStrength; varying vec2 vUv; varying float vFacing; varying float vOpen;
      void main() {
        float r = length(vUv * vec2(0.85, 1.15));
        float glow = exp(-r * r * 9.0) * 0.55 + exp(-r * 4.6) * 0.40;
        glow *= smoothstep(1.0, 0.55, length(vUv));
        gl_FragColor = vec4(uLamp * glow * vFacing * vOpen * uStrength, 1.0);
        ${FINISH}
      }`,
  })
  const mesh = new Mesh(perPole(new PlaneGeometry(1, 1), poles), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 20
  return mesh
}

function createBeams(poles: readonly Pole[]): Mesh {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uLamp: { value: LAMP_COLOUR } },
    vertexShader: /* glsl */ `
      attribute vec3 head; attribute vec3 aim; varying vec2 vUv; varying float vFade;
      void main() {
        vUv = uv;
        float along = (1.0 - uv.y);
        vec3 spine = head + aim * along * 27.0;
        vec3 across = normalize(cross(aim, cameraPosition - spine));
        vec3 world = spine + across * position.x * mix(3.6, 24.0, along);
        // Seen end-on a flat card would give itself away, so it fades out.
        vFade = 1.0 - pow(abs(dot(normalize(cameraPosition - spine), aim)), 3.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform vec3 uLamp; varying vec2 vUv; varying float vFade;
      void main() {
        float side = abs(vUv.x * 2.0 - 1.0), along = 1.0 - vUv.y;
        float shaft = pow(1.0 - side, 1.6) * exp(-along * 3.0) * smoothstep(0.0, 0.05, along) * smoothstep(1.0, 0.7, along);
        gl_FragColor = vec4(uLamp * shaft * vFade * 0.075, 1.0);
        ${FINISH}
      }`,
  })
  const mesh = new Mesh(perPole(new PlaneGeometry(1, 1, 1, 6), poles), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 10
  return mesh
}
