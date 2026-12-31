import { vi } from 'vitest'

/** Just enough of a page element for the panels: children, text, classes and clicks. */
export class FakeElement {
  className = ''
  parent: FakeElement | null = null
  readonly children: FakeElement[] = []
  readonly style = { setProperty: (): void => {} }
  readonly classList = {
    toggle: (name: string, force?: boolean): boolean => {
      const names = new Set(this.className.split(' ').filter(Boolean))
      const on = force ?? !names.has(name)
      if (on) names.add(name)
      else names.delete(name)
      this.className = [...names].join(' ')
      return on
    },
  }
  value = ''
  private ownText = ''
  private readonly listeners = new Map<string, (() => void)[]>()

  constructor(readonly tag: string) {}

  get childElementCount(): number {
    return this.children.length
  }

  get lastElementChild(): FakeElement | null {
    return this.children[this.children.length - 1] ?? null
  }

  append(...inside: (FakeElement | string)[]): void {
    for (const item of inside) {
      if (typeof item === 'string') this.ownText += item
      else {
        item.remove()
        item.parent = this
        this.children.push(item)
      }
    }
  }

  remove(): void {
    const siblings = this.parent?.children
    siblings?.splice(siblings.indexOf(this), 1)
    this.parent = null
  }

  /** In this stand-in for a page, anything with a parent is on it. */
  get isConnected(): boolean {
    return this.parent !== null
  }

  get textContent(): string {
    return this.ownText + this.children.map((child) => child.textContent).join(' ')
  }

  set textContent(text: string) {
    this.children.length = 0
    this.ownText = text
  }

  setAttribute(): void {}

  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  fire(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) listener()
  }

  /** Finds by `.class`, or by the text on a button. */
  find(wanted: string): FakeElement | null {
    for (const child of this.children) {
      const matches = wanted.startsWith('.') ? child.className.split(' ').includes(wanted.slice(1)) : child.tag === 'button' && child.textContent === wanted
      const found = matches ? child : child.find(wanted)
      if (found) return found
    }
    return null
  }

  querySelector(wanted: string): FakeElement | null {
    return this.find(wanted)
  }
}

/** Puts the stand-in page where the panels look for the real one. Undo it with vi.unstubAllGlobals(). */
export function useFakePage(): FakeElement {
  vi.stubGlobal('document', { createElement: (tag: string) => new FakeElement(tag) })
  vi.stubGlobal('navigator', { getGamepads: () => [] })
  return new FakeElement('main')
}
