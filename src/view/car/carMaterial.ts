import { Color, MeshStandardMaterial, type Texture } from 'three'

/**
 * One material for the whole car. Each vertex carries what the surface is made of:
 * red = how much clay sticks there, green = shade from nearby parts, blue = roughness, alpha = metalness.
 * The colour comes from the paint scheme picture. Clay and scuffs are added here, so later stages can turn them up.
 */
export function createCarMaterial(livery: Texture, detail: Texture): MeshStandardMaterial & { mud: { value: number } } {
  const mud = { value: 0.5 }
  const material = new MeshStandardMaterial({ map: livery, roughness: 1, metalness: 1 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDetail = { value: detail }
    shader.uniforms.uMud = mud
    shader.uniforms.uClay = { value: new Color(0x6b4329) }
    shader.uniforms.uDust = { value: new Color(0xa27c5c) }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surface;\nattribute vec2 uv1;\nvarying vec4 vSurface;\nvarying vec2 vMetres;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSurface = surface;\nvMetres = (uv1 - 0.5) * 5.0;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uDetail; uniform float uMud; uniform vec3 uClay; uniform vec3 uDust;
        varying vec4 vSurface; varying vec2 vMetres;
        float gMud; float gScuff; float gGrain;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 blob = texture2D(uDetail, vMetres * 1.35).rgb;
        vec3 fine = texture2D(uDetail, vMetres * 4.1 + 0.37).rgb;
        gGrain = fine.g;
        float stick = vSurface.r * 1.25 + (blob.r - 0.5) * 0.95 + (fine.r - 0.5) * 0.42;
        gMud = smoothstep(0.62, 0.80, stick + (uMud - 0.5) * 0.9);
        float film = smoothstep(0.10, 0.95, stick + (uMud - 0.5) * 0.6) * 0.42;
        gScuff = fine.b * (1.0 - gMud);
        vec3 clay = mix(uClay, uDust, smoothstep(0.35, 0.75, fine.g * 0.6 + blob.g * 0.4)) * (0.72 + 0.5 * fine.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDust * 0.8, film * (0.55 + 0.45 * blob.g));
        diffuseColor.rgb = mix(diffuseColor.rgb, clay, gMud);
        diffuseColor.rgb *= mix(0.55, 1.0, vSurface.g);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = mix(vSurface.b + (blob.g - 0.5) * 0.22 + film * 0.45 + gScuff * 0.25, 0.93, gMud);
        roughnessFactor = clamp(roughnessFactor, 0.06, 1.0);`,
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.a * (1.0 - gMud) * (1.0 - film * 0.7);')
      .replace(
        '#include <aomap_fragment>',
        `float shade = vSurface.g;
        reflectedLight.indirectDiffuse *= shade * shade;
        reflectedLight.indirectSpecular *= mix(shade * shade, 1.0, 0.12);
        reflectedLight.directSpecular *= smoothstep(0.0, 0.6, shade);`,
      )
  }
  return Object.assign(material, { mud })
}
