import type { InputFrame } from '../shared/view'

type Host = Pick<HTMLElement, 'hasChildNodes' | 'textContent'> & { style: Pick<CSSStyleDeclaration, 'color'> }

/**
 * Preserve a view's own failure card by default. Replace the page explicitly when a separate
 * startup failure has left a loading screen or a successfully created view behind.
 */
export function showStartFailure(host: Host, replace = false): void {
  if (!replace && host.hasChildNodes()) return
  host.textContent = 'The game could not start. Reload the page. If the problem persists, try an up-to-date Chrome, Edge or Firefox with graphics acceleration on.'
  host.style.color = '#fff'
}

/** Fail promptly, but still dispose a view that finishes after physics has failed. */
export async function startResources<C, V extends { dispose(): void }>(core: Promise<C>, view: Promise<V>, onCoreFailure: () => void): Promise<[C, V]> {
  let failed = false
  let loadedView: V | undefined
  const pendingView = view.then((value) => {
    if (failed) value.dispose()
    else loadedView = value
    return value
  }, (error: unknown) => {
    failed = true
    throw error
  })
  const pendingCore = core.catch((error: unknown) => {
    if (!failed) {
      failed = true
      loadedView?.dispose()
      onCoreFailure()
    }
    throw error
  })
  try {
    return await Promise.all([pendingCore, pendingView])
  } catch (error) {
    failed = true
    throw error
  }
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
