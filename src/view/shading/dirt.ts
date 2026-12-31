import { FINISH, LAMP_COLOUR } from './common'

/** Metres a second, every second. */
export const GRAVITY = 9.8

/**
 * One flying lump of clay. flyingClod() places a corner of it; needs `position` and `normal`.
 * vLit is how much lamp light it catches, vTone and vPiece are for CLOD_COLOUR.
 */
export const CLOD_SHAPE = /* glsl */ `
  varying float vLit; varying float vTone; varying vec3 vPiece;
  vec3 flyingClod(vec3 centre, vec3 v, float size, float seed, float time, vec3 key) {
    vPiece = position + seed * 7.0;
    float a = time * (6.0 + 9.0 * seed) + seed * 40.0, c = cos(a), s = sin(a);
    mat3 tumble = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
    // No two lumps alike: each is pinched and torn its own way, never a cut stone.
    vec3 k = position * 2.3 + seed * 41.0;
    float lump = 1.0 + 0.30 * sin(k.x + 1.9 * sin(k.y)) + 0.22 * sin(k.z * 1.7 + k.x);
    vec3 p = tumble * (position * lump * vec3(1.0, 0.62 + 0.3 * seed, 1.25)) * size;
    // Fast pieces smear along the way they fly.
    float speed = length(v);
    if (speed > 1e-4) {
      vec3 way = v / speed;
      p += way * dot(p, way) * speed * 0.16;
    }
    vLit = 0.36 + 0.95 * max(dot(tumble * normalize(normal * 0.25 + position), key), 0.0);
    vTone = seed;
    return centre + p;
  }`

/** The whole fragment shader of a clod. `uStrength` is how strong the light is there. */
export const CLOD_COLOUR = /* glsl */ `
  #include <common>
  uniform float uStrength; uniform vec3 uLamp; varying float vLit; varying float vTone; varying vec3 vPiece;
  void main() {
    // Crumbly, not carved: pits and damp spots break up the flat sides.
    vec3 q = vPiece * 3.1;
    float crumb = 0.5 + 0.25 * (sin(q.x * 2.3 + 1.7 * sin(q.y * 1.9)) + sin(q.z * 2.9 + 1.3 * sin(q.x * 3.7 + q.y)));
    vec3 clay = mix(vec3(0.095, 0.050, 0.029), vec3(0.27, 0.165, 0.100), vTone * vTone) * (0.45 + 0.85 * crumb);
    gl_FragColor = vec4(clay * uLamp * vLit * uStrength, 1.0);
    ${FINISH}
  }`

/** dustPuff(view, size, turn): stands a square of dust at `view`, facing the camera. Needs `position` and `uv`. */
export const PUFF_SHAPE = /* glsl */ `
  varying vec2 vUv;
  vec4 dustPuff(vec4 view, float size, float turn) {
    float c = cos(turn), s = sin(turn);
    vUv = uv * 2.0 - 1.0;
    view.xy += mat2(c, s, -s, c) * position.xy * size;
    return projectionMatrix * view;
  }`

/** The whole fragment shader of a puff. vFade is how thick it is right now, uGlow how much light it holds. */
export const PUFF_COLOUR = /* glsl */ `
  #include <common>
  uniform float uStrength; uniform float uGlow; uniform vec3 uLamp; varying vec2 vUv; varying float vFade; varying float vSeed;
  void main() {
    float r = length(vUv);
    float ragged = 0.18 * sin(vUv.x * 5.0 + vSeed * 30.0) * sin(vUv.y * 6.0 + vSeed * 17.0) + 0.10 * sin(vUv.x * 11.0 - vUv.y * 9.0 + vSeed * 50.0);
    // Ragged inside, but always gone before the edge of the square it is drawn on.
    float puff = smoothstep(1.0, 0.0, r * (1.0 + ragged * 1.6 * max(1.0 - r, 0.0)));
    vec3 colour = vec3(0.34, 0.23, 0.155) * uLamp * uStrength * uGlow * (1.0 + 0.4 * vUv.y);
    gl_FragColor = vec4(colour, puff * puff * vFade);
    ${FINISH}
  }`

export const lampUniform = { value: LAMP_COLOUR }
