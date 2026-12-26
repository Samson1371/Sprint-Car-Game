import { BackSide, Color, DoubleSide, Matrix4, ShaderMaterial, type Texture, Vector3, Vector4 } from 'three'
import type { Quality } from '../../shared/view'
import { LAMP_COLOUR, LIGHT_SCALE, type Pole } from './poles'

/** Where the car's shadows fall. Shared by every surface the car can stand on. */
export interface CarShadowUniforms {
  uShadowMap: { value: Texture | null }
  uShadowMatrix: { value: Matrix4[] }
  /** How much of the light here comes from each of the three nearest poles. */
  uShadowShare: { value: Vector3 }
}

export const haze = {
  uHazeColour: { value: new Color(0.026, 0.020, 0.016) },
  uHazeDensity: { value: 0.0062 },
}

const HAZE = /* glsl */ `
  uniform vec3 uHazeColour; uniform float uHazeDensity;
  vec3 addHaze(vec3 colour, float distance) { return mix(uHazeColour, colour, exp(-distance * uHazeDensity)); }`

const FINISH = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`

const DECODE = /* glsl */ `vec3 bakedLight(vec3 stored) { return stored * stored * ${LIGHT_SCALE.toFixed(1)}; }`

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

const GROUND_VERTEX = /* glsl */ `
  attribute vec2 uv1;
  varying vec2 vGroove; varying vec2 vLightUv; varying vec3 vWorld; varying vec3 vNormalW;
  void main() {
    vGroove = uv; vLightUv = uv1;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz; vNormalW = normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

interface GroundTextures {
  light: Texture
  /** Packed dirt and loose dirt. Red and green: slope. Blue: how light it is. */
  clay: Texture
  clods: Texture
  groove: Texture
  detail: Texture
  grass: Texture
}

/** Racing clay: polished and dark where the cars run, pale and loose up by the cushion, with real glare from every pole. */
export function createClayMaterial(textures: GroundTextures, poles: readonly Pole[], shadow: CarShadowUniforms, quality: Quality): ShaderMaterial {
  return new ShaderMaterial({
    defines: { POLES: poles.length, ...(quality === 'high' ? { FINE: 1 } : {}) },
    uniforms: {
      ...haze,
      ...shadow,
      uLight: { value: textures.light },
      uClay: { value: textures.clay },
      uClods: { value: textures.clods },
      uGroove: { value: textures.groove },
      uDetail: { value: textures.detail },
      uPole: { value: poles.map((pole) => new Vector4(pole.position.x, pole.position.y, pole.position.z, pole.power)) },
      uPoleAim: { value: poles.map((pole) => new Vector4(pole.direction.x, pole.direction.y, pole.direction.z, pole.cosOuter)) },
      uLamp: { value: LAMP_COLOUR },
    },
    vertexShader: GROUND_VERTEX,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uLight; uniform sampler2D uClay; uniform sampler2D uClods; uniform sampler2D uGroove; uniform sampler2D uDetail;
      uniform vec4 uPole[POLES]; uniform vec4 uPoleAim[POLES]; uniform vec3 uLamp;
      varying vec2 vGroove; varying vec2 vLightUv; varying vec3 vWorld; varying vec3 vNormalW;
      ${HAZE} ${DECODE} ${CAR_SHADOW}
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float distance = length(toEye);
        vec3 eye = toEye / distance;
        float across = vGroove.y * 17.0;
        vec3 groove = texture2D(uGroove, vGroove).rgb;
        vec3 patches = texture2D(uDetail, vWorld.xz * 0.031).rgb;
        vec3 clay = texture2D(uClay, vWorld.xz * 0.50).rgb;
        vec3 clods = texture2D(uClods, vWorld.zx * 0.62).rgb;
        #ifdef FINE
          // The same photo again, turned and larger, so the repeat never lines up.
          clay = mix(clay, texture2D(uClay, vWorld.zx * vec2(-0.23, 0.23) + 0.4).rgb, 0.35 + 0.3 * step(0.5, patches.g));
        #endif
        float loose = smoothstep(12.6, 14.4, across + (patches.r - 0.5) * 3.0) + smoothstep(1.9, 0.4, across);
        // Crumbs lie wherever the cars haven't swept them away.
        float litter = clamp(loose + 0.55 * smoothstep(0.52, 0.78, groove.b) * (1.0 - groove.r), 0.0, 1.0);
        clay = mix(clay, clods, litter);
        float marks = groove.g * (1.0 - loose);
        float wet = clamp((groove.r * 1.15 + (patches.r - 0.5) * 0.9) * (1.0 - loose * 0.85), 0.0, 1.0);
        wet *= 0.75 + 0.5 * (0.6 - clay.b);
        wet = clamp(wet, 0.0, 1.0);

        vec3 dry = mix(vec3(0.205, 0.130, 0.080), vec3(0.330, 0.228, 0.150), groove.b * 0.6 + loose * 0.35);
        vec3 damp = vec3(0.082, 0.050, 0.031);
        vec3 albedo = mix(dry, damp, smoothstep(0.12, 0.80, wet)) * (0.42 + 1.18 * clay.b);
        albedo = mix(albedo, vec3(0.045, 0.030, 0.022), marks * 0.62);

        float rough = mix(0.80, 0.34, smoothstep(0.25, 0.85, wet));
        rough = mix(rough, 0.42, marks * 0.6);
        vec2 slope = (clay.rg - 0.5) * (1.5 + litter * 0.9 - 0.7 * wet) * mix(1.0, 0.35, smoothstep(10.0, 90.0, distance));
        slope += vec2(groove.g - 0.3, groove.r - 0.5) * 0.05;
        vec3 n = normalize(normalize(vNormalW) + vec3(-slope.x, 0.0, slope.y));

        vec3 light = bakedLight(texture2D(uLight, vLightUv).rgb);
        // The bake knows the smooth ground. This leans each clod toward or away from the poles.
        vec3 shine = vec3(0.0);
        float relief = 0.0, total = 1e-4;
        float gloss = 2.0 / (rough * rough * rough * rough) - 2.0;
        float far = 1.0 - max(dot(n, eye), 0.0);
        float fresnel = 0.035 + 0.75 * far * far * far * far * far * (1.0 - rough * 0.6);
        for (int i = 0; i < POLES; i++) {
          vec3 toPole = uPole[i].xyz - vWorld;
          float d2 = dot(toPole, toPole);
          vec3 l = toPole * inversesqrt(d2);
          float edge = clamp((dot(-l, uPoleAim[i].xyz) - uPoleAim[i].w) * 3.0, 0.0, 1.0);
          float power = uPole[i].w / d2 * edge;
          float facing = dot(n, l);
          relief += power * max(facing, 0.0); total += power * max(dot(vNormalW, l), 0.02);
          vec3 h = normalize(l + eye);
          shine += power * max(facing, 0.0) * pow(max(dot(n, h), 0.0), gloss);
        }
        light *= clamp(relief / total, 0.35, 1.8);
        float shade = carShade(vWorld);
        vec3 colour = albedo * light * shade + uLamp * shine * (gloss + 8.0) * 0.040 * fresnel * mix(0.25, 1.0, shade);
        gl_FragColor = vec4(addHaze(colour, distance), 1.0);
        ${FINISH}
      }`,
  })
}

/** Infield and the ground outside the wall: thin grass over packed dirt, worn where trucks drive. */
export function createSoilMaterial(textures: GroundTextures): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...haze, uLight: { value: textures.light }, uClay: { value: textures.clods }, uGrass: { value: textures.grass }, uDetail: { value: textures.detail } },
    vertexShader: GROUND_VERTEX,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uLight; uniform sampler2D uClay; uniform sampler2D uGrass; uniform sampler2D uDetail;
      varying vec2 vGroove; varying vec2 vLightUv; varying vec3 vWorld; varying vec3 vNormalW;
      ${HAZE} ${DECODE}
      void main() {
        float distance = length(cameraPosition - vWorld);
        vec3 clay = texture2D(uClay, vWorld.xz * 0.45).rgb;
        vec3 big = texture2D(uDetail, vWorld.xz * 0.027).rgb;
        vec3 blades = texture2D(uGrass, vWorld.xz * 0.37).rgb;
        float grass = smoothstep(0.46, 0.62, big.r + (blades.g - blades.r) * 1.2) * step(abs(vWorld.z), 25.5);
        vec3 dirt = mix(vec3(0.062, 0.045, 0.034), vec3(0.135, 0.092, 0.062), smoothstep(0.30, 0.70, big.g * 0.6 + big.r * 0.5)) * (0.45 + 0.95 * clay.b);
        vec3 green = blades * vec3(1.55, 1.70, 1.60) * (0.70 + 0.6 * big.g);
        vec2 inside = step(vec2(0.0), vLightUv) * step(vLightUv, vec2(1.0));
        vec3 light = bakedLight(texture2D(uLight, vLightUv).rgb) * inside.x * inside.y;
        gl_FragColor = vec4(addHaze(mix(dirt, green, grass) * light, distance), 1.0);
        ${FINISH}
      }`,
  })
}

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
          // People shift about a little. Everyone in a small patch moves together, so nobody comes apart.
          vec2 seat = floor(p.xz * vec2(1.92, 1.28));
          p.x += sin(uTime * 1.3 + dot(seat, vec2(1.7, 4.1))) * 0.012 * smoothstep(0.0, 1.0, fract(p.y));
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
        vec3 colour = paint * (bakedLight(vLight) * uShare + vec3(0.022, 0.019, 0.018));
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

/** Chain-link. Far away the wires melt into an even veil instead of shimmering. */
export function createFenceMaterial(map: Texture): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { ...haze, uMap: { value: map } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vDistance;
      void main() { vUv = uv; vec4 view = modelViewMatrix * vec4(position, 1.0); vDistance = -view.z; gl_Position = projectionMatrix * view; }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uMap; varying vec2 vUv; varying float vDistance;
      ${HAZE}
      void main() {
        // Double weight up close, where a thin wire would break up between pixels.
        float wire = mix(min(texture2D(uMap, vUv).a * 1.5, 1.0), 0.17, smoothstep(12.0, 30.0, vDistance));
        gl_FragColor = vec4(addHaze(vec3(0.20, 0.187, 0.168), vDistance), wire * 0.62);
        ${FINISH}
      }`,
  })
}

/** A real night sky: stars, a town's glow over the hill and the last of the dusk. */
export function createSkyMaterial(map: Texture): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { uMap: { value: map } },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() { vDirection = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uMap; varying vec3 vDirection;
      void main() {
        vec3 d = normalize(vDirection);
        vec2 at = vec2(atan(d.z, d.x) / 6.28318, clamp(1.0 - asin(clamp(d.y, 0.0, 1.0)) / 1.5708, 0.002, 0.998));
        // Fixed level: the seam behind the camera would otherwise pick the smallest one.
        vec3 stored = textureLod(uMap, at, 0.0).rgb;
        // A little grain hides the steps in so dark a picture.
        vec3 colour = max(stored * stored * 0.16 + (rand(gl_FragCoord.xy) - 0.5) * 0.0006, 0.0);
        gl_FragColor = vec4(colour, 1.0);
        ${FINISH}
      }`,
  })
}

export function createTreeMaterial(map: Texture): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: { uMap: { value: map } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = vec2(uv.x * 4.0, 1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uMap; varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        gl_FragColor = vec4(t.rgb * 1.6 + vec3(0.004, 0.003, 0.002), t.a);
        ${FINISH}
      }`,
  })
}
