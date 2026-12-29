import type { AppState, PushVehicle, Quality } from '../../shared/view'
import { Choices } from './choices'
import { button, el } from './dom'
import { pitBoard, type Screen, type Send } from './screens'

/** Sliders move a tenth at a time. */
const STEPS = 10

export interface SettingsNotes {
  quality: string
  volume: string
}

interface Slider {
  row: HTMLElement
  adjust(direction: -1 | 1): void
  /** `value` is 0 to 1. */
  show(value: number): void
}

function slider(name: string, label: (step: number) => string, change: (value: number) => void): Slider {
  let step = 0
  const set = (wanted: number): void => change(Math.min(STEPS, Math.max(0, wanted)) / STEPS)
  const fader = el('input', 'fader')
  Object.assign(fader, { type: 'range', min: '0', max: String(STEPS), step: '1', tabIndex: -1 })
  fader.setAttribute('aria-label', name)
  fader.addEventListener('input', () => set(Number(fader.value)))
  const amount = el('span', 'amount')
  return {
    row: el('div', 'setting', el('span', 'setting-name', name), el('span', 'setting-value', fader, amount)),
    adjust: (direction) => set(step + direction),
    show(value) {
      step = Math.round(value * STEPS)
      fader.value = String(step)
      fader.style.setProperty('--fill', `${(step / STEPS) * 100}%`)
      amount.textContent = label(step)
    },
  }
}

export function settingsScreen(send: Send): Screen & { setNotes(notes: Readonly<SettingsNotes>): void } {
  let backTo: AppState['settingsBack'] = 'menu'
  const goBack = (): void => send({ type: 'goto', screen: backTo })
  let quality: Quality = 'low'
  let pushVehicle: PushVehicle = 'truck'
  const setQuality = (value: Quality): void => send({ type: 'settings', settings: { quality: value } })
  const setPushVehicle = (value: PushVehicle): void => send({ type: 'settings', settings: { pushVehicle: value } })
  const volume = slider('Volume', String, (value) => send({ type: 'settings', settings: { volume: value } }))
  const help = slider('Steering help', (step) => `${step * 10}%`, (value) => send({ type: 'settings', settings: { steeringHelp: value } }))

  const low = button('choice', 'Low')
  const high = button('choice', 'High')
  low.addEventListener('click', () => setQuality('low'))
  high.addEventListener('click', () => setQuality('high'))

  const truck = button('choice', 'Push truck')
  const atv = button('choice', '4-Wheeler')
  truck.addEventListener('click', () => setPushVehicle('truck'))
  atv.addEventListener('click', () => setPushVehicle('atv'))

  const back = button('event', el('span', 'event-name', 'Back'))

  const qualityRow = el('div', 'setting', el('span', 'setting-name', 'Quality'), el('span', 'setting-value', low, high))
  const pushRow = el('div', 'setting', el('span', 'setting-name', 'Push rig'), el('span', 'setting-value', truck, atv))
  const note = el('p', 'setting-note')
  note.setAttribute('role', 'status')
  const board = pitBoard({
    mouse: [['Click', 'change']],
    keyboard: [['Up  Down', 'move'], ['Left  Right', 'change'], ['Esc', 'back']],
    gamepad: [['D-pad', 'move, change'], ['B', 'back']],
  })
  const choices = new Choices(
    [
      { element: qualityRow, adjust: () => setQuality(quality === 'low' ? 'high' : 'low') },
      { element: volume.row, adjust: volume.adjust },
      { element: help.row, adjust: help.adjust },
      { element: pushRow, adjust: () => setPushVehicle(pushVehicle === 'truck' ? 'atv' : 'truck') },
      { element: back, accept: goBack },
    ],
    goBack,
  )
  return {
    element: el('div', 'screen settings', el('section', 'paper program', el('h1', '', el('span', 'title-big', 'Settings')), qualityRow, volume.row, help.row, pushRow, el('nav', 'events', back), note), board.element),
    choices,
    show(state, device) {
      quality = state.settings.quality
      pushVehicle = state.settings.pushVehicle
      backTo = state.settingsBack
      volume.show(state.settings.volume)
      help.show(state.settings.steeringHelp)
      low.classList.toggle('on', quality === 'low')
      high.classList.toggle('on', quality === 'high')
      truck.classList.toggle('on', pushVehicle === 'truck')
      atv.classList.toggle('on', pushVehicle === 'atv')
      board.show(device)
    },
    open: () => choices.pick(0),
    setNotes({ quality: aboutQuality, volume: aboutVolume }) {
      const text = [aboutQuality, aboutVolume].filter(Boolean).join(' ')
      if (note.textContent !== text) note.textContent = text
    },
  }
}
