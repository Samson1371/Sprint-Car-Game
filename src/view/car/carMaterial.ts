import { Color, type IUniform, MeshStandardMaterial, type Texture, Vector3 } from 'three'
import type { Quality } from '../../shared/view'

export interface CarTextures {
  detail: Texture
  /** Red: streaks of thrown clay. Green and blue: small dents. */
  thrown: Texture
  tire: Texture
}

/** Shared by the body and the tires, so one call dirties the whole car. */
export interface CarLook {
  /** 0 is washed, 1 is caked. */
  uMud: IUniform<number>
  /** Which way is up out of the ground the car stands on. The tires squat against it. */
  uGroundUp: IUniform<Vector3>
}

export const createCarLook = (): CarLook => ({ uMud: { value: 0.5 }, uGroundUp: { value: new Vector3(0, 1, 0) } })

const CLAY = {
  uClayWet: { value: new Color(0x5a3b28) },
  uClayDry: { value: new Color(0x9c7758) },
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
 * One material for the whole car body. Each vertex carries what the surface is made of:
 * red = how much clay the tires throw there, green = shade from nearby parts, blue = roughness, alpha = metalness.
 * The colour comes from the paint scheme picture. Clay, dents and scuffs are added here.
 */
export function createBodyMaterial(livery: Texture, textures: CarTextures, look: CarLook, quality: Quality): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ map: livery, roughness: 1, metalness: 1 })
  material.defines = { ...material.defines, ...(quality === 'high' ? { FINE: 1 } : {}) }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, CLAY, look, { uDetail: { value: textures.detail }, uThrown: { value: textures.thrown } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surface;\nattribute vec2 uv1;\nvarying vec4 vSurface;\nvarying vec2 vMetres;\nvarying vec3 vCarNormal;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSurface = surface;\nvMetres = (uv1 - 0.5) * 5.0;\nvCarNormal = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uDetail; uniform sampler2D uThrown; uniform float uMud; uniform vec3 uClayWet; uniform vec3 uClayDry; uniform mat3 normalMatrix;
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
        vec2 runUv = run * vec2(1.05, 1.75);
        float streak = texture2D(uThrown, runUv).r;
        vec3 fine = texture2D(uDetail, vMetres * 4.1 + 0.37).rgb;
        gGrain = fine.g;
        gPaint = (1.0 - gSurface.a) * step(gSurface.b, 0.26);
        float amount = gSurface.r * (0.45 + uMud * 1.1);
        // Thin haze of dust first, then streaks, then a solid coat where the most is thrown.
        gClay = smoothstep(1.0 - amount - 0.03, 1.0 - amount + 0.20, streak) * smoothstep(0.03, 0.16, amount);
        gFilm = clamp(amount * 0.95 - 0.03 * gPaint, 0.0, 0.62) * (0.50 + 0.50 * streak) * (1.0 - gClay);
        gScuff = fine.b * (1.0 - gClay);
        vec3 clay = mix(uClayWet, uClayDry, smoothstep(0.25, 0.80, fine.g * 0.55 + streak * 0.30 + (1.0 - amount) * 0.25)) * (0.80 + 0.40 * fine.r);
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
          vec2 slope = dent + gClaySlope * 0.55 + (fine.rg - 0.5) * 0.28 * gClay;
          normal = normalize(normal - normalMatrix * (gAlong * slope.x + gAcross * slope.y) * faceDirection);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `float roughnessFactor = gSurface.b + gFilm * 0.62 + gScuff * 0.26 + (fine.r - 0.5) * 0.10 * (1.0 - gPaint);
        roughnessFactor = clamp(mix(roughnessFactor, 0.90 - 0.18 * (1.0 - gGrain), gClay), 0.05, 1.0);`,
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gSurface.a * (1.0 - gClay) * (1.0 - gFilm * 0.75);')
      // Clear coat throws back a little more than bare plastic would.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, max(material.specularColor, vec3(0.065)), gPaint * (1.0 - gClay));\nmaterial.specularColor *= 1.0 - 0.75 * (1.0 - gSurface.a) * smoothstep(0.14, 0.50, material.roughness);')
      .replace('#include <aomap_fragment>', SHADE)
      .replace('#include <opaque_fragment>', CALM)
  }
  return material
}

/**
 * Worn dirt rubber. The tread, sidewall rings and grit come from a picture. The tire also squats where it meets
 * the ground: a flat patch, a bulge beside it, and soft folds in the low-pressure rear sidewalls.
 */
export function createTireMaterial(textures: CarTextures, look: CarLook): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, CLAY, look, { uTire: { value: textures.tire }, uDetail: { value: textures.detail } })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec4 surface; attribute vec2 uv;
        uniform vec3 uGroundUp;
        varying vec4 vSurface; varying vec2 vSkin; varying vec3 vAround; varying vec3 vOut; varying vec4 vFold;`,
      )
      .replace('attribute vec2 uv;', '')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `vec3 transformed = position;
        vSurface = surface; vSkin = uv;
        float rearTire = step(uv.y, 0.5);
        float around = length(position.yz);
        vec2 spoke = position.yz / max(around, 1e-4);
        vec3 down = -(uGroundUp * mat3(modelMatrix));
        vec2 downDir = normalize(down.yz);
        float c = dot(spoke, downDir), angle = acos(clamp(c, -1.0, 1.0)), turn = atan(spoke.x * downDir.y - spoke.y * downDir.x, c);
        float patchAngle = mix(0.15, 0.235, rearTire);
        float swell = angle < patchAngle ? 1.0 / cos(angle) - 1.0 : (1.0 / cos(patchAngle) - 1.0) * exp(-(angle - patchAngle) * 5.0);
        float outer = smoothstep(0.22, 0.33, around);
        transformed.yz *= 1.0 + swell * outer;
        // How far up the sidewall: 0 at the rim and the shoulder, 1 half way.
        float v = fract(uv.y * 2.0), band = mix(0.285, 0.215, rearTire);
        float wall = min(v, 1.0 - v) / band;
        float belly = wall < 1.0 ? sin(3.14159 * smoothstep(0.05, 1.0, wall)) : 0.0;
        float near = exp(-angle * angle / 0.95);
        float fold = sin(turn * 21.0 + around * 34.0 * sign(position.x)) * belly * rearTire * (0.24 + near);
        transformed.x += sign(position.x) * (belly * near * mix(0.007, 0.016, rearTire) + fold * 0.0060);
        vFold = vec4(turn * 21.0 + around * 34.0 * sign(position.x), belly * rearTire * (0.24 + near), near, wall);
        vAround = vec3(0.0, -spoke.y, spoke.x) * (surface.a > 0.5 ? 1.0 : -1.0) * -1.0;
        vOut = vec3(0.0, spoke);`,
      )
      .replace('#include <uv_vertex>', '#include <uv_vertex>')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uTire; uniform sampler2D uDetail; uniform float uMud; uniform vec3 uClayWet; uniform vec3 uClayDry; uniform mat3 normalMatrix;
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
        float isTread = smoothstep(0.97, 1.04, vFold.w);
        float groove = 1.0 - smoothstep(0.30, 0.66, skin.b);
        // Clay packs the grooves, dusts the shoulders and wipes thin where the rubber runs.
        float cake = clamp(groove * isTread * 0.22 + (wash.r - 0.46) * 1.1 + (drag.r - 0.5) * 0.9 + (uMud - 0.5) * 0.5, 0.0, 1.0);
        float dust = mix(0.13 + 0.50 * cake, 0.10 + 0.55 * cake, isTread) * (0.55 + 0.75 * uMud);
        dust += 0.30 * smoothstep(0.35, 1.0, sin(vFold.x + 2.6)) * vFold.y;
        vec3 rubber = mix(vec3(0.020, 0.019, 0.019), vec3(0.050, 0.046, 0.043), wash.g * 0.6 + drag.g * 0.4);
        vec3 clay = mix(uClayWet, uClayDry, 0.25 + 0.60 * wash.g) * 0.55;
        diffuseColor.rgb = mix(rubber, clay, clamp(dust, 0.0, 0.92)) * mix(0.45, 1.0, gSurface.g) * mix(1.0, 0.50, groove * isTread);
        diffuseColor.rgb *= 1.0 - 0.60 * min(vFold.y, 1.0) * smoothstep(0.1, 1.0, sin(vFold.x + 3.14));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          vec3 turnDir = normalize(vAround), n0 = normalize(cross(turnDir, vOut));
          vec3 carNormal = normalize(vec3(normal * normalMatrix));
          vec3 up = cross(carNormal, turnDir);
          vec2 slope = (skin.rg - 0.5) * mix(2.6, 1.5, isTread);
          slope.x -= cos(vFold.x) * vFold.y * 0.80;
          slope.y += cos(vFold.x) * vFold.y * 0.50;
          normal = normalize(normal + normalMatrix * (turnDir * slope.x + up * slope.y) * faceDirection);
        }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.60, 0.93, clamp(dust + 0.12, 0.0, 1.0));')
      .replace('#include <aomap_fragment>', SHADE)
      .replace('#include <opaque_fragment>', CALM)
  }
  return material
}
