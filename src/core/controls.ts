/** The four driving keys. */
export interface HeldKeys {
  left: boolean
  right: boolean
  gas: boolean
  brake: boolean
}

/** What the driver asks for in one step. Keys and analog controls add up, so either works at any time. */
export interface DriverInput {
  /** -1 to 1. Positive steers left. */
  steer: number
  /** 0 to 1. */
  gas: number
  /** 0 to 1. */
  brake: number
  keys: HeldKeys
}

export function createDriverInput(): DriverInput {
  return { steer: 0, gas: 0, brake: 0, keys: { left: false, right: false, gas: false, brake: false } }
}
