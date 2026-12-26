/** Smallest first. Safari can't play the first kind. */
const KINDS = ['webm', 'm4a'] as const

/** Fetches and unpacks one sound. Tries the other kind of file if the first is missing or this browser can't play it. */
export async function loadSound(context: BaseAudioContext, name: string): Promise<AudioBuffer> {
  for (const kind of KINDS) {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}audio/${name}.${kind}`)
      if (response.ok) return await context.decodeAudioData(await response.arrayBuffer())
    } catch {
      // Try the next kind.
    }
  }
  throw new Error(`Could not load the sound "${name}"`)
}
