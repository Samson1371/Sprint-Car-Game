import type { Quality } from '../../shared/view'
import type { FrameReport } from '../frameTimer'
import { button, copyButton, el } from './elements'

export interface TestLapFacts {
  buildId: string
  quality: Quality
  gpu: string
  frames: Pick<FrameReport, 'averageFps' | 'slowest1PercentFps'>
}

/** Every line of the report as a name and its value. The card and the copied text both come from here. */
export function reportLines({ buildId, quality, gpu, frames }: TestLapFacts): [name: string, value: string][] {
  return [
    ['Build', buildId],
    ['Quality', quality === 'high' ? 'High' : 'Low'],
    ['Graphics card', gpu],
    ['Average', `${frames.averageFps.toFixed(1)} fps`],
    ['Slowest 1%', `${frames.slowest1PercentFps.toFixed(1)} fps`],
  ]
}

/** The card shown after the F8 test lap. It covers the whole screen, so nothing behind it can be clicked. */
export function testLapReport(facts: TestLapFacts, close: () => void): HTMLElement {
  const lines = reportLines(facts)
  const text = ['Test lap', ...lines.map(([name, value]) => `${name}: ${value}`)].join('\n')
  const rows = lines.map(([name, value]) => el('p', 'report-row', el('span', 'report-name', name), el('span', 'report-value', value)))
  const card = el('section', 'paper report', el('h2', '', 'Test lap'), ...rows, el('div', 'panel-buttons', button('Done', close), copyButton('Copy report', () => text)))
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-label', 'Test lap report')
  return el('div', 'report-cover', card)
}
