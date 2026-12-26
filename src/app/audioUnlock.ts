/**
 * Browsers keep sound off until the player presses something, and don't count every press (Esc, for
 * one). This tries on each press until the browser accepts one. Returns a function to call for
 * controller presses, which have no browser event.
 */
export function unlockAudioOnPress(unlock: () => void, signal: AbortSignal): () => void {
  const accepted = new AbortController()

  function tryUnlock(): void {
    if (accepted.signal.aborted) return
    unlock()
    // Browsers too old to report this accept any press.
    if (navigator.userActivation?.hasBeenActive ?? true) accepted.abort()
  }

  const options = { capture: true, signal: AbortSignal.any([signal, accepted.signal]) }
  // Touch screens count the release, not the press.
  for (const type of ['keydown', 'pointerdown', 'pointerup']) window.addEventListener(type, tryUnlock, options)
  // The player may have pressed something while the game was loading.
  if (navigator.userActivation?.hasBeenActive) tryUnlock()
  return tryUnlock
}
