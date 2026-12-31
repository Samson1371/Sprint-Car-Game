import type { HeatFrame, RaceFrame } from '../../shared/race'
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

const PLACES = ['1st', '2nd', '3rd', '4th']
/** Seconds after the flag before the result's buttons work. */
const RESULT_WAIT = 1.2

/** Lap and place in a heat race, the countdown, and the result. */
function heatBoard(send: Send): { element: HTMLElement; choices: Choices; show(heat: Readonly<HeatFrame> | undefined, dt: number): void } {
  const standing = el('p', 'heat-standing')
  const call = el('p', 'heat-call')
  const again = button('heat-button', 'Race again')
  const quit = button('heat-button', 'Menu')
  /** Seconds since the flag. A press meant for the brakes must not start the next race. */
  let over = 0
  const settled = (): boolean => over >= RESULT_WAIT
  const choices = new Choices(
    [
      {
        element: again,
        accept: () => {
          if (!settled()) return
          send({ type: 'goto', screen: 'menu' })
          send({ type: 'goto', screen: 'race', heat: true })
        },
      },
      { element: quit, accept: () => void (settled() && send({ type: 'goto', screen: 'menu' })) },
    ],
    () => send({ type: 'goto', screen: 'menu' }),
  )
  const result = el('div', 'heat-result', again, quit)
  const element = el('div', 'heat', standing, call, result)
  let go = 0
  let counting = false
  let wasFinished = false
  const write = (to: HTMLElement, text: string): void => {
    if (to.textContent !== text) to.textContent = text
  }
  return {
    element,
    choices,
    show(heat, dt) {
      element.classList.toggle('show', heat !== undefined)
      if (!heat) {
        wasFinished = false
        over = 0
        counting = false
        go = 0
        return
      }
      const { countdown, lap, laps, place, field, finished } = heat
      if (countdown > 0) counting = true
      else if (counting) (counting = false), (go = 1.2)
      else go = Math.max(0, go - dt)
      write(standing, `Lap ${lap}/${laps} · ${PLACES[place - 1]} of ${field}`)
      const calls = finished ? `You finished ${PLACES[finished.place - 1]} · ${lapText(finished.seconds)}` : countdown > 0 ? String(Math.ceil(countdown)) : go > 0 ? 'Green!' : ''
      write(call, calls)
      call.classList.toggle('show', calls !== '')
      const isFinished = finished !== null
      if (isFinished && !wasFinished) choices.pick(0)
      wasFinished = isFinished
      over = isFinished ? over + dt : 0
      result.classList.toggle('show', isFinished)
    },
  }
}

/** While driving: speed, lap times, active track flag, and pit / push-start prompts. */
export function raceScreen(send: Send): Screen & { showRace(race: Readonly<RaceFrame>, flag?: Readonly<FlagStatus>, pushVehicle?: PushVehicle, dt?: number): void } {
  const laps = (['current', 'last', 'best'] as const).map((which) => ({ which, time: figures('lap-time') }))
  const names = { current: 'Lap', last: 'Last', best: 'Best' }
  const speed = figures('speed-now')
  const flagSwatch = el('span', 'flag-swatch')
  const flagLabel = el('span', 'flag-label', 'Green')
  const flagBanner = el('div', 'flag-banner flag-green', flagSwatch, flagLabel)

  const pitCue = el('div', 'pit-cue')
  // A touch screen has no keys to name.
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  const key = (name: string): string => (touch ? '' : ` [${name}]`)
  const trailerBtn = button('trailer-enter', `Enter Trailer${key('E')}`)
  trailerBtn.addEventListener('click', () => send({ type: 'goto', screen: 'garage' }))

  let firedFlash = 0
  let drive: Readonly<RaceFrame> | null = null
  const heatShown = heatBoard(send)
  let screen: HTMLElement
  return {
    element: screen = el(
      'div',
      'screen race',
      el('section', 'paper laps', ...laps.map(({ which, time }) => el('p', '', el('span', 'lap-name', names[which]), time.element))),
      flagBanner,
      pitCue,
      trailerBtn,
      heatShown.element,
      el('div', 'speed', speed.element, el('span', 'speed-unit', 'mph')),
    ),
    // Choices belong to the heat finish buttons and are only acted on once a heat has finished.
    choices: heatShown.choices,
    show() {},
    open() {},
    showRace(race, flag, pushVehicle = 'truck', dt = 0) {
      const { car, lap, pit, wreck, events, heat } = race
      if (race !== drive) {
        drive = race
        firedFlash = 0
        heatShown.show(undefined, 0)
      }
      screen.classList.toggle('in-heat', heat !== undefined)
      heatShown.show(heat, dt)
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
      if (wreck && wreck.kind !== 'none') {
        const repair = touch ? '' : ' — [R] to repair'
        if (wreck.kind === 'flipped') {
          if (wreck.stage === 'hooking') cueText = `Wrecker hooking up${repair}`
          else if (wreck.stage === 'recovering' || wreck.stage === 'done') cueText = `Wrecker towing you to the pits${repair}`
          else cueText = `Flipped! Red flag — wrecker rolling out${key('R')}`
        } else {
          const part = wreck.kind === 'front' ? 'Front end broken' : 'Rear end broken'
          if (wreck.stage === 'hooking') cueText = `${part} — push truck lining up${key('R')}`
          else if (wreck.stage === 'recovering' || wreck.stage === 'done') cueText = `${part} — push truck pushing you off${key('R')}`
          else cueText = `${part} — push truck rolling out${key('R')}`
        }
      } else if (pit.phase === 'pushing') cueText = `${rigName} pushing — hold gas to fire`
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
