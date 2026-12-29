import { defaultTuning, type Tuning, type TuningId, tuningIds, tuningSliders } from '../../../config/tuning'
import { button, copyButton, el } from './elements'

const percent = (value: number): string => `${Math.round(value * 100)}%`

/** The settings as text to paste into a message, one on each line. */
export function describeTuning(tuning: Readonly<Tuning>, buildId: string, steeringHelp: number): string {
  const lines = tuningIds.map((id) => `${tuningSliders[id].name}: ${percent(tuning[id])}`)
  return [`Car tuning, build ${buildId}`, ...lines, `Steering help: ${percent(steeringHelp)}`].join('\n')
}

interface Row {
  element: HTMLElement
  show(value: number): void
}

/** The F2 panel. Its sliders write straight into `tuning`, which the next step of the drive uses. */
export class TuningPanel {
  readonly element: HTMLElement
  private readonly rows: ReadonlyMap<TuningId, Row>

  constructor(
    private readonly tuning: Tuning,
    describe: () => string,
  ) {
    const about = el('p', 'tuning-about')
    this.rows = new Map(tuningIds.map((id) => [id, this.row(id, about)]))
    const reset = button('Reset', () => this.reset())
    const copy = copyButton('Copy settings', describe)
    reset.tabIndex = copy.tabIndex = 0
    const buttons = el('div', 'panel-buttons', reset, copy)
    this.element = el('section', 'paper tuning', el('h2', '', 'Tuning'), ...[...this.rows.values()].map((row) => row.element), about, buttons)
    this.element.setAttribute('aria-label', 'Tuning')
    about.textContent = 'Changes work at once. Tab moves between controls; F2 closes this.'
  }

  private row(id: TuningId, about: HTMLElement): Row {
    const { name, about: text, least, most } = tuningSliders[id]
    const fader = el('input', 'fader')
    Object.assign(fader, { type: 'range', min: String(least), max: String(most), step: '0.01', tabIndex: 0 })
    fader.setAttribute('aria-label', name)
    const amount = el('span', 'tuning-amount')
    const show = (value: number): void => {
      fader.value = String(value)
      fader.style.setProperty('--fill', `${((value - least) / (most - least)) * 100}%`)
      amount.textContent = percent(value)
    }
    fader.addEventListener('input', () => {
      this.tuning[id] = Number(fader.value)
      show(this.tuning[id])
    })
    const element = el('label', 'tuning-row', el('span', 'tuning-name', name), fader, amount)
    element.addEventListener('pointerenter', () => (about.textContent = text))
    fader.addEventListener('focus', () => (about.textContent = text))
    show(this.tuning[id])
    return { element, show }
  }

  private reset(): void {
    Object.assign(this.tuning, defaultTuning())
    for (const [id, row] of this.rows) row.show(this.tuning[id])
  }
}
