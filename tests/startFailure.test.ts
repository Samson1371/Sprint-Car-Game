import { describe, expect, it } from 'vitest'
import { showStartFailure } from '../src/app/startFailure'

/** Stands in for the page element the game draws into. */
function hostHolding(text: string) {
  return {
    textContent: text,
    style: { color: '' },
    hasChildNodes: () => text !== '',
  }
}

describe('when the view fails to load', () => {
  it("leaves the view's own card alone", () => {
    const host = hostHolding('The car model did not load.')
    showStartFailure(host)
    expect(host.textContent).toBe('The car model did not load.')
    expect(host.style.color).toBe('')
  })

  it('writes a plain message on an empty page', () => {
    const host = hostHolding('')
    showStartFailure(host)
    expect(host.textContent).toMatch(/could not start/)
    expect(host.style.color).toBe('#fff')
  })
})
