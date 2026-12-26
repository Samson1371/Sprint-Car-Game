/** Makes an element with a class, and either text or children inside it. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...inside: (string | Node)[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  element.className = className
  element.append(...inside)
  return element
}

/** A button the game moves focus to itself, so the browser's own Tab order and Enter key stay out of it. */
export function button(className: string, ...inside: (string | Node)[]): HTMLButtonElement {
  const element = el('button', className, ...inside)
  element.type = 'button'
  element.tabIndex = -1
  return element
}
