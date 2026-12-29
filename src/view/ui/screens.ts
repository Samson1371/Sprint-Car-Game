import type { AppState, CameraId, InputFrame, Intent, SchemeId, ScreenId } from '../../shared/view'
import { Choices } from './choices'
import { button, el } from './dom'

export type Send = (intent: Intent) => void
type Device = InputFrame['device']

export interface Screen {
  readonly element: HTMLElement
  readonly choices: Choices
  /** Called when something it shows has changed. */
  show(state: Readonly<AppState>, device: Device): void
  /** Called each time the player arrives. */
  open(state: Readonly<AppState>): void
}

/** A small black pit board with chalk on it. Each line is a key and what it does. */
export function pitBoard(lines: Record<Device, readonly (readonly [string, string])[]>): { element: HTMLElement; show(device: Device): void } {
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
  const items: readonly [ScreenId, string][] = [['race', 'Drive'], ['garage', 'Trailer'], ['track', 'Track'], ['settings', 'Settings']]
  const plate = (name: string, intent: Intent) => ({ element: button('event', el('span', 'event-name', name)), accept: () => send(intent) })
  const choices = items.map(([screen, name]) => plate(name, { type: 'goto', screen }))
  choices.splice(1, 0, plate('Heat race', { type: 'goto', screen: 'race', heat: true }))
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
  return { element: el('div', 'screen menu', program, board.element), choices: new Choices(choices, null), show: (_state, device) => board.show(device), open() {} }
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
  backTarget?: (state: Readonly<AppState>) => { screen: ScreenId; label: string },
): Screen {
  let target: ScreenId = 'menu'
  const goBack = (): void => send({ type: 'goto', screen: target })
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
      if (backTarget) {
        const next = backTarget(state)
        target = next.screen
        back.textContent = next.label
      }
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
  const plates = (['63J', '84Q', '29H', '5B'] as const).map((number, i) => ({ value: i as SchemeId, element: button(`plate number scheme-${i}`, number) }))
  const board = pitBoard({
    mouse: [['Drag', 'spin'], ['Wheel', 'zoom'], ['Click', 'pick paint']],
    keyboard: [['W A S D', 'spin'], ['Q  E', 'zoom'], ['Arrows', 'pick paint'], ['Esc', 'back']],
    gamepad: [['Right stick', 'spin'], ['Triggers', 'zoom'], ['D-pad', 'pick paint'], ['B', 'back']],
  })
  return plateScreen(
    'garage',
    'Trailer',
    plates,
    (state) => state.scheme,
    (scheme) => send({ type: 'scheme', scheme }),
    send,
    board,
    (state) => (state.trailerBack === 'race' ? { screen: 'race', label: 'Roll out' } : { screen: 'menu', label: 'Back' }),
  )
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
