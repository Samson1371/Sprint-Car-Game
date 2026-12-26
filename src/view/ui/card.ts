import { button, el } from './dom'

export type CardId = 'loading' | 'lost' | 'no-graphics' | 'no-files'

interface Card {
  title: string
  lines: readonly string[]
}

const CARDS: Readonly<Record<Exclude<CardId, 'loading'>, Card>> = {
  lost: { title: 'Lights out', lines: ['The graphics card dropped out.', 'The picture should come back by itself. If it doesn’t, reload the page.'] },
  'no-graphics': {
    title: 'No picture',
    lines: ['This browser can’t use 3D graphics right now.', 'Use an up-to-date Chrome, Edge or Firefox, and turn on graphics acceleration in its settings.'],
  },
  'no-files': { title: 'Rained out', lines: ['Part of the game didn’t download.', 'Check your connection, then reload the page.'] },
}

/** What covers the screen while there is no picture: chalk on black for loading, a program page for trouble. */
export function createCard(id: CardId): HTMLElement {
  if (id === 'loading') return el('p', 'busy', 'Loading')
  const { title, lines } = CARDS[id]
  const reload = button('event picked', el('span', 'event-name', 'Reload'))
  reload.addEventListener('click', () => window.location.reload())
  const card = el('section', 'paper trouble', el('h1', '', el('span', 'title-big', title)), ...lines.map((line) => el('p', 'trouble-line', line)), reload)
  card.setAttribute('role', 'alert')
  return card
}
