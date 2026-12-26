/** Makes an element with a class, and either text or children inside it. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...inside: (string | Node)[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  element.className = className
  element.append(...inside)
  return element
}

export function button(name: string, onClick: () => void): HTMLButtonElement {
  const element = el('button', 'panel-button', name)
  element.type = 'button'
  // Out of the Tab order, so the keys stay with the car.
  element.tabIndex = -1
  element.addEventListener('click', onClick)
  return element
}

/** Seconds a copy button shows how it went. */
const ANSWER_SECONDS = 1.6

/** A button that puts text on the clipboard and says whether it worked. */
export function copyButton(name: string, getText: () => string): HTMLButtonElement {
  let timer = 0
  const answer = (text: string): void => {
    element.textContent = text
    window.clearTimeout(timer)
    timer = window.setTimeout(() => (element.textContent = name), ANSWER_SECONDS * 1000)
  }
  const element = button(name, () => {
    // The clipboard is missing on pages without https, and the browser may refuse it.
    const written = navigator.clipboard ? navigator.clipboard.writeText(getText()) : Promise.reject(new Error('no clipboard'))
    written.then(
      () => answer('Copied'),
      () => answer('Could not copy'),
    )
  })
  return element
}
