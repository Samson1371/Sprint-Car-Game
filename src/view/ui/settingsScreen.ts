import type { Quality } from '../../shared/view'
import { Choices } from './choices'
import { button, el } from './dom'
import { pitBoard, type Screen, type Send } from './screens'

const VOLUME_STEPS = 10

export interface SettingsNotes {
  quality: string
  volume: string
}

export function settingsScreen(send: Send): Screen & { setNotes(notes: Readonly<SettingsNotes>): void } {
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
      { element: volumeRow, adjust: (direction) => setVolume(step + direction) },
      { element: back, accept: goBack },
    ],
    goBack,
  )
  return {
    element: el('div', 'screen settings', el('section', 'paper program', el('h1', '', el('span', 'title-big', 'Settings')), qualityRow, volumeRow, el('nav', 'events', back), note), board.element),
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
    setNotes({ quality: aboutQuality, volume: aboutVolume }) {
      const text = [aboutQuality, aboutVolume].filter(Boolean).join(' ')
      if (note.textContent !== text) note.textContent = text
    },
  }
}
