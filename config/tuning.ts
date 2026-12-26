/**
 * The sliders on the F2 panel. Each one multiplies something in config/car.ts, so 1 is the car as it ships.
 * To make a copied setting the new default, change the number it multiplies there.
 */
export interface TuningSlider {
  name: string
  /** One line on what the driver will feel. */
  about: string
  least: number
  most: number
}

export const tuningSliders = {
  rearGrip: { name: 'Rear grip', about: 'More keeps the back planted. Less lets it hang out.', least: 0.7, most: 1.3 },
  frontGrip: { name: 'Front grip', about: 'More turns in harder. Less pushes toward the wall.', least: 0.7, most: 1.3 },
  slideForgiveness: { name: 'Slide forgiveness', about: 'More holds on when the car is way sideways.', least: 0, most: 2 },
  throttleBite: { name: 'Throttle bite', about: 'More hits harder at the first touch of gas.', least: 0.5, most: 1.5 },
  liftRotation: { name: 'Lift rotation', about: 'More swings the back around when you lift.', least: 0, most: 2 },
  steeringSpeed: { name: 'Steering speed', about: 'How fast the front wheels turn.', least: 0.5, most: 2 },
  steeringReach: { name: 'Steering reach', about: 'How far the front wheels turn at full steering.', least: 0.6, most: 1.5 },
  wingGrip: { name: 'Wing grip', about: 'More sticks the car down as speed builds.', least: 0, most: 1.6 },
  brakePower: { name: 'Brake power', about: 'How hard the brakes bite.', least: 0.4, most: 1.8 },
} as const satisfies Record<string, TuningSlider>

export type TuningId = keyof typeof tuningSliders
export type Tuning = Record<TuningId, number>

export const tuningIds = Object.keys(tuningSliders) as TuningId[]

/** Every slider at its middle, unmoved. */
export function defaultTuning(): Tuning {
  return Object.fromEntries(tuningIds.map((id) => [id, 1])) as Tuning
}
