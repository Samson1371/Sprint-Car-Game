import type { RaceFrame } from '../../shared/race'
import type { ScreenId } from '../../shared/view'
import { Choices } from './choices'
import { button, el } from './dom'
import { pitBoard, type Screen, type Send } from './screens'

const MILES_AN_HOUR = 2.23694
const NO_TIME = '–'

/** 18.42, or 1:02.07 past a minute. */
export function lapText(seconds: number | null): string {
  if (seconds === null) return NO_TIME
  const hundredths = Math.floor(seconds * 100), minutes = Math.floor(hundredths / 6000)
  const rest = ((hundredths % 6000) / 100).toFixed(2)
  return minutes > 0 ? `${minutes}:${rest.padStart(5, '0')}` : rest
}

/** A number whose figures keep their places while it changes. */
function figures(className: string): { element: HTMLElement; set(text: string): void } {
  const element = el('span', `figures ${className}`)
  let shown = ''
  return {
    element,
    set(text) {
      if (text === shown) return
      while (element.childElementCount < text.length) element.append(el('i', ''))
      while (element.childElementCount > text.length) element.lastElementChild!.remove()
      for (let i = 0; i < text.length; i++) {
        if (text[i] === shown[i] && text.length === shown.length) continue
        const place = element.children[i]!
        place.textContent = text[i]!
        place.className = text[i] === '.' || text[i] === ':' ? 'point' : ''
      }
      shown = text
    },
  }
}

import type { FlagStatus } from './raceFlag'
import type { PushVehicle } from '../../shared/view'

/** While driving: speed, lap times, active track flag, and pit / push-start prompts. */
export function raceScreen(send: Send): Screen & { showRace(race: Readonly<RaceFrame>, flag?: Readonly<FlagStatus>, pushVehicle?: PushVehicle, dt?: number): void } {
  const laps = (['current', 'last', 'best'] as const).map((which) => ({ which, time: figures('lap-time') }))
  const names = { current: 'Lap', last: 'Last', best: 'Best' }
  const speed = figures('speed-now')
  const flagSwatch = el('span', 'flag-swatch')
  const flagLabel = el('span', 'flag-label', 'Green')
  const flagBanner = el('div', 'flag-banner flag-green', flagSwatch, flagLabel)

  const pitCue = el('div', 'pit-cue')
  const trailerBtn = button('trailer-enter', 'Enter Trailer [E]')
  trailerBtn.addEventListener('click', () => send({ type: 'goto', screen: 'garage' }))

  let firedFlash = 0
  return {
    element: el(
      'div',
      'screen race',
      el('section', 'paper laps', ...laps.map(({ which, time }) => el('p', '', el('span', 'lap-name', names[which]), time.element))),
      flagBanner,
      pitCue,
      trailerBtn,
      el('div', 'speed', speed.element, el('span', 'speed-unit', 'mph')),
    ),
    // Every key belongs to the car here, so there is nothing to choose.
    choices: new Choices([], null),
    show() {},
    open() {},
    showRace({ car, lap, pit, events }, flag, pushVehicle = 'truck', dt = 0) {
      for (const { which, time } of laps) time.set(lapText(lap[which]))
      speed.set(String(Math.round(car.speed * MILES_AN_HOUR)))
      if (flag) {
        flagBanner.className = `flag-banner flag-${flag.flag}${flag.flash ? ' flash' : ''}`
        flagLabel.textContent = flag.label
      }
      if (events.some((e) => e.type === 'fired')) firedFlash = 2.6
      else if (firedFlash > 0) firedFlash = Math.max(0, firedFlash - dt)

      const rigName = pushVehicle === 'atv' ? '4-Wheeler' : 'Push truck'
      let cueText = ''
      if (pit.phase === 'pushing') cueText = `${rigName} pushing — hold gas to fire`
      else if (firedFlash > 0) cueText = '410 fired — green track'
      else if (pit.phase === 'pits') cueText = 'In the pits — pull into your trailer bay'

      pitCue.classList.toggle('show', cueText.length > 0 && !pit.atTrailer)
      if (pitCue.textContent !== cueText) pitCue.textContent = cueText
      trailerBtn.classList.toggle('show', pit.atTrailer)
    },
  }
}

export function pauseScreen(send: Send): Screen {
  const carryOn = (): void => send({ type: 'goto', screen: 'race' })
  const items: readonly [ScreenId, string][] = [['race', 'Carry on'], ['settings', 'Settings'], ['menu', 'Quit to menu']]
  const choices = new Choices(
    items.map(([screen, name]) => ({ element: button('event', el('span', 'event-name', name)), accept: () => send({ type: 'goto', screen }) })),
    carryOn,
  )
  const board = pitBoard({
    mouse: [['Click', 'pick']],
    keyboard: [['Arrows', 'move'], ['Enter', 'pick'], ['Esc', 'carry on']],
    gamepad: [['D-pad', 'move'], ['A', 'pick'], ['Start', 'carry on']],
  })
  return {
    element: el('div', 'screen pause', el('section', 'paper program', el('h1', '', el('span', 'title-big', 'Paused')), el('nav', 'events', ...choices.elements)), board.element),
    choices,
    show: (_state, device) => board.show(device),
    open: () => choices.pick(0),
  }
}
