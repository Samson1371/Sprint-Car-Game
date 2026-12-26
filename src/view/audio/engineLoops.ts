// Written by tools/audio/engine.mjs. Don't edit by hand.

/** Where a loop sits in the engine sound file, in seconds, and the engine speed it was made at. */
export interface EngineLoop {
  load: 'idle' | 'gas' | 'lift'
  rpm: number
  start: number
  seconds: number
}

/** Slowest first within each load. */
export const engineLoops: readonly EngineLoop[] = [
  { load: 'idle', rpm: 1400, start: 0.150000000, seconds: 3.600000000 },
  { load: 'gas', rpm: 3200, start: 4.050000000, seconds: 4.500000000 },
  { load: 'gas', rpm: 4500, start: 8.850000000, seconds: 4.506666667 },
  { load: 'gas', rpm: 6000, start: 13.656666667, seconds: 4.500000000 },
  { load: 'gas', rpm: 7500, start: 18.456666667, seconds: 4.496000000 },
  { load: 'gas', rpm: 9000, start: 23.252666667, seconds: 4.506666667 },
  { load: 'lift', rpm: 3200, start: 28.059333333, seconds: 4.500000000 },
  { load: 'lift', rpm: 4500, start: 32.859333333, seconds: 4.506666667 },
  { load: 'lift', rpm: 6000, start: 37.666000000, seconds: 4.500000000 },
  { load: 'lift', rpm: 7500, start: 42.466000000, seconds: 4.496000000 },
  { load: 'lift', rpm: 9000, start: 47.262000000, seconds: 4.506666667 },
]

/** Bangs from the exhaust. */
export const enginePops = { starts: [52.06867, 52.56867, 53.06867, 53.56867], seconds: 0.2 } as const
