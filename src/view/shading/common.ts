import { Color } from 'three'

export const LAMP_COLOUR = new Color(1, 0.86, 0.68)
/** Baked light is stored as the square root of light / LIGHT_SCALE. Matches build_track.py. */
export const LIGHT_SCALE = 6

export const haze = {
  uHazeColour: { value: new Color(0.026, 0.020, 0.016) },
  uHazeDensity: { value: 0.0062 },
}

/** addHaze(colour, distance): night air between here and there. */
export const HAZE = /* glsl */ `
  uniform vec3 uHazeColour; uniform float uHazeDensity;
  vec3 addHaze(vec3 colour, float distance) { return mix(uHazeColour, colour, exp(-distance * uHazeDensity)); }`

export const FINISH = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`

/** bakedLight(stored): the light a baked corner or picture stands for. */
export const DECODE = /* glsl */ `vec3 bakedLight(vec3 stored) { return stored * stored * ${LIGHT_SCALE.toFixed(1)}; }`
