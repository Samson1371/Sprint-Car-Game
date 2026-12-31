import { Color, type IUniform, MeshStandardMaterial, type Texture, Vector3 } from 'three'
import type { Quality } from '../../shared/view'

export interface CarTextures {
  detail: Texture
  /** Red: streaks of thrown clay. Green and blue: small dents. */
  thrown: Texture
  /** Wet mud, close up. Red and green: slope. Blue: how light it is. */
  mud: Texture
  /** Red: brushed aluminium. Green: how dull steel is, blotch by blotch. Blue: where paint has worn through. */
  metal: Texture
  tire: Texture
  /** The raised name on the sidewall. */
  tireName: Texture
}

/** Shared by the body and the tires, so one call dirties the whole car. */
export interface CarLook {
  /** 0 is washed, 1 is caked. */
  uMud: IUniform<number>
  /** Which way is up out of the ground the car stands on. The tires squat against it. */
  uGroundUp: IUniform<Vector3>
  /** How far the steering wheel is turned, so the driver's hands go with it. */
  uHands: IUniform<number>
}

export const createCarLook = (): CarLook => ({ uMud: { value: 0.5 }, uGroundUp: { value: new Vector3(0, 1, 0) }, uHands: { value: 0 } })

const CLAY = {
  uClayWet: { value: new Color(0x5a4230) },
  uClayDry: { value: new Color(0xa0856a) },
}

/** On the last pixel of a triangle the blended values can overshoot, which would throw coloured sparks. */
const SURFACE = 'gSurface = clamp(vSurface, 0.0, 1.0);'
const CALM = '#include <opaque_fragment>\ngl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 12.0);'

const SHADE = /* glsl */ `
  float shade = gSurface.g;
  reflectedLight.indirectDiffuse *= shade * shade;
  reflectedLight.indirectSpecular *= mix(shade * shade, 1.0, 0.10);
  reflectedLight.directSpecular *= smoothstep(0.0, 0.6, shade);`

/**
 * The driver is one piece, so the arms are bent here: gloves turn all the way with the steering wheel, elbows hardly at all.
 * Numbers are car coordinates: the driver's pivot, the wheel's hub and the way its column points.
 */
const HANDS = /* glsl */ `
  vec3 inCar = transformed + vec3(0.0, 0.36, -0.62);
  float hold = smoothstep(-0.50, -0.23, inCar.z) * smoothstep(0.70, 0.80, inCar.y) * (1.0 - smoothstep(1.0, 1.06, inCar.y));
  vec3 column = normalize(vec3(0.0, 0.4, -1.0)), arm = inCar - vec3(0.0, 0.905, -0.14);
  float turned = uHands * hold, turnCos = cos(turned), turnSin = sin(turned);
  transformed += arm * (turnCos - 1.0) + cross(column, arm) * turnSin + column * dot(column, arm) * (1.0 - turnCos);`

/**
 * One material for the whole car body. Each vertex carries what the surface is made of:
 * red = how much clay the tires throw there, green = shade from nearby parts, blue = roughness, alpha = metalness.
 * The colour comes from the paint scheme picture. Clay, dents and scuffs are added here.
 */
export function createBodyMaterial(livery: Texture, textures: CarTextures, look: CarLook, quality: Quality, isDriver = false): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ map: livery, roughness: 1, metalness: 1 })
  material.defines = { ...material.defines, ...(quality === 'high' ? { FINE: 1 } : {}) }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, CLAY, look, { uDetail: { value: textures.detail }, uThrown: { value: textures.thrown }, uMudPhoto: { value: textures.mud }, uMetal: { value: textures.metal } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surface;\nattribute vec2 uv1;\nvarying vec4 vSurface;\nvarying vec2 vMetres;\nvarying vec3 vCarNormal;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSurface = surface;\nvMetres = (uv1 - 0.5) * 5.0;\nvCarNormal = normal;')
    if (isDriver) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uHands;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${HANDS}`)
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uDetail; uniform sampler2D uThrown; uniform sampler2D uMudPhoto; uniform sampler2D uMetal; uniform float uMud; uniform vec3 uClayWet; uniform vec3 uClayDry; uniform mat3 normalMatrix;
        varying vec4 vSurface; varying vec2 vMetres; varying vec3 vCarNormal;
        vec4 gSurface;
        float gClay; float gFilm; float gScuff; float gGrain; float gPaint; vec3 gAlong; vec3 gAcross; vec2 gClaySlope;`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        ${SURFACE}
        // Which way this panel faces decides how the clay runs: back and up along the sides, straight back over the top, down the front.
        vec3 facing = abs(vCarNormal);
        vec2 run; float isSide = 0.0;
        if (facing.x > facing.y && facing.x > facing.z) { run = vec2(-vMetres.x, vMetres.y + 0.30 * vMetres.x); gAlong = vec3(0.0, 0.0, 1.0); gAcross = vec3(0.0, 1.0, 0.0); isSide = 1.0; }
        else if (facing.y > facing.z) { run = vec2(-vMetres.y, vMetres.x); gAlong = vec3(1.0, 0.0, 0.0); gAcross = vec3(0.0, 0.0, 1.0); }
        else { run = vec2(-vMetres.y * 1.6, vMetres.x); gAlong = vec3(1.0, 0.0, 0.0); gAcross = vec3(0.0, 1.0, 0.0); }
        vec2 runUv = run * vec2(1.35, 2.15);
        // Broad runs of clay on the panels, broken up by fine spatter. Tubes and small parts only get the fine kind.
        float speck = texture2D(uThrown, runUv * 3.3 + 0.17).r;
        float flatPanel = (1.0 - gSurface.a) * step(gSurface.b, 0.26);
        float streak = mix(speck, texture2D(uThrown, runUv).r, 0.12 + 0.48 * flatPanel);
        vec3 fine = texture2D(uDetail, vMetres * 4.1 + 0.37).rgb;
        vec3 lumps = texture2D(uMudPhoto, vMetres * 1.9).rgb;
        vec3 worn = texture2D(uMetal, vMetres * 2.3).rgb;
        gGrain = fine.g;
        gPaint = (1.0 - gSurface.a) * step(gSurface.b, 0.26);
        float amount = gSurface.r * (0.45 + uMud * 1.1);
        // Thin haze of dust first, then streaks, then a solid coat where the most is thrown.
        gClay = smoothstep(1.0 - amount - 0.10, 1.0 - amount + 0.32, streak) * smoothstep(0.03, 0.16, amount);
        gFilm = clamp(amount * 0.95 - 0.03 * gPaint, 0.0, 0.62) * (0.50 + 0.50 * streak) * (1.0 - gClay);
        gScuff = fine.b * (1.0 - gClay);
        vec3 clay = mix(uClayWet, uClayDry, smoothstep(0.25, 0.85, fine.g * 0.30 + lumps.b * 0.35 + streak * 0.20 + (1.0 - amount) * 0.25)) * (0.45 + 1.10 * lumps.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.50, 0.47), gScuff * gPaint * 0.30);
        diffuseColor.rgb = mix(diffuseColor.rgb, uClayDry, gFilm);
        diffuseColor.rgb = mix(diffuseColor.rgb, clay, gClay * 0.96);
        diffuseColor.rgb *= mix(0.55, 1.0, gSurface.g);
        gClaySlope = vec2(0.0);
        #ifdef FINE
          gClaySlope = (vec2(streak) - vec2(texture2D(uThrown, runUv + vec2(0.006, 0.0)).r, texture2D(uThrown, runUv + vec2(0.0, 0.006)).r)) * gClay;
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          vec2 dent = (texture2D(uThrown, vMetres * 0.83 + 0.21).gb - 0.5) * 0.075 * (1.0 - gClay) * gPaint;
          vec2 slope = dent + gClaySlope * 0.55 + (lumps.rg - 0.5) * 0.9 * gClay;
          normal = normalize(normal - normalMatrix * (gAlong * slope.x + gAcross * slope.y) * faceDirection);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `float bare = gSurface.a * step(0.02, gSurface.a);
        float roughnessFactor = gSurface.b + gFilm * 0.62 + gScuff * 0.26 + bare * ((worn.g - 0.5) * 0.34 + (worn.r - 0.5) * 0.16);
        roughnessFactor = clamp(mix(roughnessFactor, 0.90 - 0.18 * (1.0 - gGrain), gClay), 0.05, 1.0);`,
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gSurface.a * (1.0 - gClay) * (1.0 - gFilm * 0.75);')
      // Clear coat throws back a little more than bare plastic would.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, max(material.specularColor, vec3(0.065)), gPaint * (1.0 - gClay));\nmaterial.specularColor *= 1.0 - 0.75 * (1.0 - gSurface.a) * smoothstep(0.14, 0.50, material.roughness);')
      .replace('#include <aomap_fragment>', SHADE)
      .replace('#include <opaque_fragment>', CALM)
  }
  // three.js tells programs apart by this function's text, which is the same for both.
  material.customProgramCacheKey = () => (isDriver ? 'driver' : 'body')
  return material
}

/**
 * Worn dirt rubber. The tread, sidewall rings and grit come from a picture. The tire also squats where it meets
 * the ground: a flat patch, a bulge beside it, and soft folds in the low-pressure rear sidewalls.
 */
export function createTireMaterial(textures: CarTextures, look: CarLook): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, CLAY, look, { uTire: { value: textures.tire }, uName: { value: textures.tireName }, uDetail: { value: textures.detail } })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec4 surface;
        uniform vec3 uGroundUp;
        varying vec4 vSurface; varying vec2 vSkin; varying vec3 vAround; varying vec3 vOut; varying vec4 vFold;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `vec3 transformed = position;
        vSurface = surface; vSkin = uv;
        float rearTire = step(uv.y, 0.5);
        float around = length(position.yz);
        vec2 spoke = position.yz / max(around, 1e-4);
        vec3 down = -(uGroundUp * mat3(modelMatrix));
        float downLen = length(down.yz);
        vec2 downDir = downLen > 1e-4 ? down.yz / downLen : vec2(0.0, -1.0);
        float c = dot(spoke, downDir), angle = acos(clamp(c, -1.0, 1.0)), turn = atan(spoke.x * downDir.y - spoke.y * downDir.x, c);
        float patchAngle = mix(0.15, 0.255, rearTire);
        float swell = angle < patchAngle ? 1.0 / cos(angle) - 1.0 : (1.0 / cos(patchAngle) - 1.0) * exp(-(angle - patchAngle) * 5.0);
        float outer = smoothstep(0.22, 0.33, around);
        transformed.yz *= 1.0 + swell * outer;
        // How far up the sidewall: 0 at the rim and the shoulder, 1 half way.
        float v = fract(uv.y * 2.0), band = mix(0.285, 0.215, rearTire);
        float wall = min(v, 1.0 - v) / band;
        float belly = wall < 1.0 ? sin(3.14159 * smoothstep(0.05, 1.0, wall)) : 0.0;
        float near = exp(-angle * angle / 1.25);
        float fold = sin(turn * 21.0 + around * 34.0 * sign(position.x)) * belly * rearTire * (0.05 + near * near);
        transformed.x += sign(position.x) * (belly * near * mix(0.008, 0.024, rearTire) + fold * 0.0105);
        vFold = vec4(turn * 21.0 + around * 34.0 * sign(position.x), belly * rearTire * (0.05 + near * near), near, wall);
        vAround = vec3(0.0, -spoke.y, spoke.x) * (surface.a > 0.5 ? 1.0 : -1.0) * -1.0;
        vOut = vec3(0.0, spoke);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uTire; uniform sampler2D uName; uniform sampler2D uDetail; uniform float uMud; uniform vec3 uClayWet; uniform vec3 uClayDry; uniform mat3 normalMatrix;
        varying vec4 vSurface; varying vec2 vSkin; varying vec3 vAround; varying vec3 vOut; varying vec4 vFold;
        vec4 gSurface;`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        ${SURFACE}
        vec3 skin = texture2D(uTire, vec2(vSkin.x * 12.0, vSkin.y)).rgb;
        vec3 wash = texture2D(uDetail, vec2(vSkin.x * 3.0, vSkin.y * 2.2)).rgb;
        vec3 drag = texture2D(uDetail, vec2(vSkin.x * 2.0, vSkin.y * 9.0) + 0.3).rgb;
        float isTread = smoothstep(0.97, 1.04, vFold.w), rearTire = step(vSkin.y, 0.5);
        // The right rear does the most work, so its tread is the most worn.
        float wornOut = rearTire * step(0.5, vSurface.a);
        float groove = (1.0 - smoothstep(0.34, 0.70, skin.b)) * mix(1.0, 0.80, wornOut);
        // Clay packs the grooves, smears along the sidewalls and wipes thin where the rubber runs.
        float smear = 0.92 * smoothstep(0.36, 0.84, wash.r * 0.75 + drag.r * 0.35) * (1.0 - isTread);
        float edges = isTread * smoothstep(0.62, 0.74, skin.b) * (1.0 - smoothstep(0.78, 0.90, skin.b));
        float dust = (0.05 + 0.62 * smear + 0.62 * groove * smoothstep(0.36, 0.74, wash.r * 0.6 + drag.r * 0.4) + 0.05 * isTread * wash.g + 0.10 * edges * wornOut) * (0.45 + 0.95 * uMud);
        dust += 0.10 * smoothstep(0.35, 1.0, sin(vFold.x + 2.6)) * vFold.y;
        vec3 rubber = mix(vec3(0.0225, 0.0230, 0.0240), vec3(0.052, 0.052, 0.053), wash.g * 0.55 + drag.g * 0.35 + isTread * (0.18 + 0.22 * wornOut));
        // Fine scuffs run round the tread the way the tire slides.
        rubber += vec3(0.030, 0.029, 0.027) * isTread * texture2D(uDetail, vec2(vSkin.x * 5.0, vSkin.y * 26.0)).b * (0.6 + wornOut);
        // Packed into the tread it stays damp and dark; on the sidewall it dries.
        vec3 clay = mix(uClayWet, uClayDry, 0.40 + 0.60 * wash.g) * mix(0.72, 0.50, isTread);
        // The name, twice round the outer sidewall, with the size between. Off-white, scrubbed, and dusty like the rest.
        float up = fract(vSkin.y * 2.0), high = up / mix(0.285, 0.215, rearTire);
        float outer = step(up, 0.5), halfTurn = fract(-vSkin.x * 2.0);
        // Where the half turn starts over, the picture must not jump to a smaller copy of itself.
        vec2 acrossX = vec2(dFdx(vSkin.x) * -2.0, dFdx(high) * -1.19), acrossY = vec2(dFdy(vSkin.x) * -2.0, dFdy(high) * -1.19);
        float row = rearTire > 0.5 ? (vSurface.a > 0.5 ? 0.516 : 0.680) : 0.844;
        float name = textureGrad(uName, vec2(halfTurn, 0.5 - clamp((high - 0.33) / 0.42, 0.0, 1.0) * 0.5), acrossX, acrossY).r * step(0.33, high) * step(high, 0.75);
        float size = textureGrad(uName, vec2(clamp((halfTurn - 0.914) * 1.0 + step(halfTurn, 0.5) + 0.004, 0.0, 0.19), row + (1.0 - clamp((high - 0.47) / 0.15, 0.0, 1.0)) * 0.128), acrossX, acrossY).r * step(0.47, high) * step(high, 0.62);
        name = max(name, size) * outer;
        float scrub = smoothstep(0.20, 0.55, wash.r * 0.5 + drag.g * 0.55) * (1.0 - 0.75 * texture2D(uDetail, vec2(vSkin.x * 7.0, vSkin.y * 5.0)).b);
        rubber = mix(rubber, vec3(0.56, 0.535, 0.465), name * (0.35 + 0.65 * scrub));
        // Clay cakes over parts of the letters.
        dust = max(dust, name * 0.90 * smoothstep(0.44, 0.66, wash.r * 0.55 + drag.r * 0.45) * (0.45 + 0.95 * uMud));
        diffuseColor.rgb = mix(rubber, clay, clamp(dust, 0.0, 0.88)) * mix(0.45, 1.0, gSurface.g) * mix(1.0, 0.42, groove * isTread);
        diffuseColor.rgb *= 1.0 - 0.72 * min(vFold.y, 1.0) * smoothstep(0.0, 1.0, sin(vFold.x + 3.14));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          vec3 turnDir = normalize(vAround), n0 = normalize(cross(turnDir, vOut));
          vec3 carNormal = normalize(vec3(normal * normalMatrix));
          vec3 up = cross(carNormal, turnDir);
          vec2 slope = (skin.rg - 0.5) * mix(2.2, 2.7 - 0.7 * wornOut, isTread);
          // No steeper: the track lights graze the sidewall, and a sharp fold would flash pale there.
          slope.x -= cos(vFold.x) * vFold.y * 0.52;
          slope.y += cos(vFold.x) * vFold.y * 0.32;
          normal = normalize(normal + normalMatrix * (turnDir * slope.x + up * slope.y) * faceDirection);
        }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.72, 0.95, clamp(dust + 0.20 * isTread, 0.0, 1.0));')
      // Dusty rubber does not turn into a mirror at a low angle, the way smooth plastic does.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = 0.12;')
      .replace('#include <aomap_fragment>', SHADE)
      .replace('#include <opaque_fragment>', CALM)
  }
  return material
}
