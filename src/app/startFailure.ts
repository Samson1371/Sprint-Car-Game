import type { InputFrame } from '../shared/view'

type Host = Pick<HTMLElement, 'hasChildNodes' | 'textContent'> & { style: Pick<CSSStyleDeclaration, 'color'> }

/**
 * Call when the view fails to load. The view normally leaves its own card naming the real cause, and
 * writing here would wipe it. An empty page means the view failed before it could draw anything, so
 * this plain text is all that keeps the player from staring at a black screen.
 */
export function showStartFailure(host: Host): void {
  if (host.hasChildNodes()) return
  host.textContent = 'The game could not start. Try an up-to-date Chrome, Edge or Firefox with graphics acceleration on.'
  host.style.color = '#fff'
}

/** Returns a function to call each frame. It reloads the page on the first "accept", and only once. */
export function reloadOnAccept(readInput: () => Pick<InputFrame, 'actions'>, reload: () => void): () => void {
  let reloading = false
  return () => {
    const { actions } = readInput()
    if (reloading || !actions.includes('accept')) return
    reloading = true
    reload()
  }
}
