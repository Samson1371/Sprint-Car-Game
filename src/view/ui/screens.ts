import type { AppState, CameraId, InputFrame, Intent, Quality, SchemeId, ScreenId } from '../../shared/view'
import { Choices } from './choices'
import { button, el } from './dom'

type Send = (intent: Intent) => void
type Device = InputFrame['device']

export interface Screen {
  readonly element: HTMLElement
  readonly choices: Choices
  /** Called when something it shows has changed. */
  show(state: Readonly<AppState>, device: Device): void
  /** Called each time the player arrives. */
  open(state: Readonly<AppState>): void
}

const VOLUME_STEPS = 10

/** A small black pit board with chalk on it. Each line is a key and what it does. */
function pitBoard(lines: Record<Device, readonly (readonly [string, string])[]>): { element: HTMLElement; show(device: Device): void } {
  const element = el('div', 'pitboard')
  let shown: Device | null = null
  return {
    element,
    show(device) {
      if (device === shown) return
      shown = device
      element.replaceChildren(...lines[device].map(([key, use]) => el('p', '', el('b', '', key), el('span', '', use))))
    },
  }
}

export function menuScreen(send: Send, buildId: string): Screen {
  const items: readonly { id: ScreenId | null; name: string; note?: string }[] = [
    { id: null, name: 'Drive', note: 'Coming in stage 1' },
    { id: 'garage', name: 'Garage' },
    { id: 'track', name: 'Track' },
    { id: 'settings', name: 'Settings' },
  ]
  const choices = items.map(({ id, name, note }) => {
    const element = button(id ? 'event' : 'event off', el('span', 'event-name', name), ...(note ? [el('span', 'event-note', note)] : []))
    if (!id) element.setAttribute('aria-disabled', 'true')
    return id ? { element, accept: () => send({ type: 'goto', screen: id }) } : { element }
  })
  const program = el(
    'section',
    'paper program',
    el('p', 'program-top', el('span', '', 'Saturday night'), el('span', '', 'Winged sprint cars')),
    el('h1', '', el('span', 'title-small', 'Red Hollow'), el('span', 'title-big', 'Speedway')),
    el('nav', 'events', ...choices.map((choice) => choice.element)),
    el('p', 'program-foot', `Build ${buildId}`),
  )
  const board = pitBoard({
    mouse: [['Click', 'pick']],
    keyboard: [['Arrows', 'move'], ['Enter', 'pick']],
    gamepad: [['D-pad', 'move'], ['A', 'pick']],
  })
  const list = new Choices(choices, null)
  // Drive is off, so start on the first thing that works.
  list.pick(1)
  return { element: el('div', 'screen menu', program, board.element), choices: list, show: (_state, device) => board.show(device), open() {} }
}

/** A row of plates to choose from along the bottom, with a way back. */
function plateScreen<T extends SchemeId | CameraId>(
  name: string,
  title: string,
  plates: readonly { value: T; element: HTMLButtonElement }[],
  current: (state: Readonly<AppState>) => T,
  choose: (value: T) => void,
  send: Send,
  board: ReturnType<typeof pitBoard>,
): Screen {
  const goBack = (): void => send({ type: 'goto', screen: 'menu' })
  const back = button('back', 'Back')
  const list = new Choices(
    [...plates.map(({ value, element }) => ({ element, accept: () => choose(value), land: () => choose(value) })), { element: back, accept: goBack }],
    goBack,
  )
  let last: T | null = null
  return {
    element: el('div', `screen ${name}`, el('header', 'paper tag', el('h2', '', title)), board.element, el('div', 'plates', ...plates.map((plate) => plate.element), back)),
    choices: list,
    show(state, device) {
      if (current(state) !== last) {
        last = current(state)
        list.pick(plates.findIndex((plate) => plate.value === last))
      }
      for (const { value, element } of plates) {
        element.classList.toggle('on', value === current(state))
        element.setAttribute('aria-pressed', String(value === current(state)))
      }
      board.show(device)
    },
    open: (state) => list.pick(plates.findIndex((plate) => plate.value === current(state))),
  }
}

export function garageScreen(send: Send): Screen {
  const plates = (['63J', '84Q', '29H'] as const).map((number, i) => ({ value: i as SchemeId, element: button(`plate number scheme-${i}`, number) }))
  const board = pitBoard({
    mouse: [['Drag', 'spin'], ['Wheel', 'zoom'], ['Click', 'pick paint']],
    keyboard: [['W A S D', 'spin'], ['Q  E', 'zoom'], ['Arrows', 'pick paint'], ['Esc', 'back']],
    gamepad: [['Right stick', 'spin'], ['Triggers', 'zoom'], ['D-pad', 'pick paint'], ['B', 'back']],
  })
  return plateScreen('garage', 'Garage', plates, (state) => state.scheme, (scheme) => send({ type: 'scheme', scheme }), send, board)
}

export function trackScreen(send: Send): Screen {
  const views: readonly [CameraId, string][] = [['grandstand', 'Grandstand'], ['turn', 'Turn one'], ['helmet', 'Helmet']]
  const plates = views.map(([value, label]) => ({ value, element: button('plate view', label) }))
  const board = pitBoard({
    mouse: [['Click', 'pick a view']],
    keyboard: [['Arrows', 'pick a view'], ['Esc', 'back']],
    gamepad: [['D-pad', 'pick a view'], ['B', 'back']],
  })
  return plateScreen('track', 'Track', plates, (state) => state.camera, (camera) => send({ type: 'camera', camera }), send, board)
}

export function settingsScreen(send: Send): Screen {
  const goBack = (): void => send({ type: 'goto', screen: 'menu' })
  let quality: Quality = 'low'
  let step = 0
  const setQuality = (value: Quality): void => send({ type: 'settings', settings: { quality: value } })
  const setVolume = (value: number): void => send({ type: 'settings', settings: { volume: Math.min(VOLUME_STEPS, Math.max(0, value)) / VOLUME_STEPS } })

  const low = button('choice', 'Low')
  const high = button('choice', 'High')
  low.addEventListener('click', () => setQuality('low'))
  high.addEventListener('click', () => setQuality('high'))
  const slider = el('input', 'fader')
  Object.assign(slider, { type: 'range', min: '0', max: String(VOLUME_STEPS), step: '1', tabIndex: -1 })
  slider.setAttribute('aria-label', 'Volume')
  slider.addEventListener('input', () => setVolume(Number(slider.value)))
  const amount = el('span', 'amount')
  const back = button('event', el('span', 'event-name', 'Back'))

  const qualityRow = el('div', 'setting', el('span', 'setting-name', 'Quality'), el('span', 'setting-value', low, high))
  const volumeRow = el('div', 'setting', el('span', 'setting-name', 'Volume'), el('span', 'setting-value', slider, amount))
  const board = pitBoard({
    mouse: [['Click', 'change']],
    keyboard: [['Up  Down', 'move'], ['Left  Right', 'change'], ['Esc', 'back']],
    gamepad: [['D-pad', 'move, change'], ['B', 'back']],
  })
  const choices = new Choices(
    [
      { element: qualityRow, adjust: () => setQuality(quality === 'low' ? 'high' : 'low') },
      { element: volumeRow, adjust: (direction) => setVolume(step + direction) },
      { element: back, accept: goBack },
    ],
    goBack,
  )
  return {
    element: el('div', 'screen settings', el('section', 'paper program', el('h1', '', el('span', 'title-big', 'Settings')), qualityRow, volumeRow, el('nav', 'events', back)), board.element),
    choices,
    show(state, device) {
      quality = state.settings.quality
      step = Math.round(state.settings.volume * VOLUME_STEPS)
      low.classList.toggle('on', quality === 'low')
      high.classList.toggle('on', quality === 'high')
      slider.value = String(step)
      slider.style.setProperty('--fill', `${(step / VOLUME_STEPS) * 100}%`)
      amount.textContent = String(step)
      board.show(device)
    },
    open: () => choices.pick(0),
  }
}
