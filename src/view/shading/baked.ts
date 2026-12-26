import { DoubleSide, ShaderMaterial, type Texture } from 'three'
import { DECODE, FINISH, HAZE, haze } from './common'

/**
 * Anything that stands still under the poles. Its light is baked into the corners of its triangles; share is how much of it shows.
 * With a clock it becomes the crowd: people shift about, and their clothes are duller than painted signs.
 */
export function createBakedMaterial(map: Texture, share: number, cheer?: { value: number }, air = haze): ShaderMaterial {
  return new ShaderMaterial({
    defines: cheer ? { CHEER: 1 } : {},
    side: DoubleSide,
    uniforms: { ...air, uMap: { value: map }, uShare: { value: share }, uTime: cheer ?? { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 color; uniform float uTime;
      varying vec2 vUv; varying vec3 vLight; varying float vDistance;
      void main() {
        vUv = uv; vLight = color.rgb;
        vec3 p = position;
        #ifdef CHEER
          // People shift about a little, each to their own beat, which travels in the fourth channel of their light.
          float beat = uTime * (0.9 + 0.8 * color.a) + color.a * 60.0;
          p.x += sin(beat) * 0.014;
          p.y += max(sin(beat * 1.7), 0.0) * 0.010;
        #endif
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        vDistance = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uMap; uniform float uShare; varying vec2 vUv; varying vec3 vLight; varying float vDistance;
      ${HAZE} ${DECODE}
      void main() {
        vec3 paint = texture2D(uMap, vUv).rgb;
        #ifdef CHEER
          paint = mix(vec3(dot(paint, vec3(0.30, 0.59, 0.11))), paint, 0.68) * 0.85;
        #endif
        vec3 light = bakedLight(vLight) * uShare + vec3(0.022, 0.019, 0.018);
        #ifdef CHEER
          // A little fill for people with their backs to the lamps, so faces and clothes still show. The well lit ones get none.
          light += vLight * max(1.0 - 2.0 * vLight, 0.0) * vec3(1.75, 1.45, 1.15);
        #endif
        vec3 colour = paint * light;
        gl_FragColor = vec4(addHaze(colour, vDistance), 1.0);
        ${FINISH}
      }`,
  })
}

/** Lamps, lit windows and scoreboard bulbs. */
export function createGlowMaterial(map: Texture): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uMap: { value: map }, uStrength: { value: 9 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uMap; uniform float uStrength; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(uMap, vUv).rgb;
        // Pure white is a lamp. Everything else on this sheet is a window or a bulb.
        float lamp = step(0.97, min(c.r, min(c.g, c.b)));
        gl_FragColor = vec4(c * mix(vec3(1.5), vec3(1.0, 0.88, 0.70) * uStrength, lamp), 1.0);
        ${FINISH}
      }`,
  })
}
