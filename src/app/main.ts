import type { AppState, InputFrame, Intent } from '../shared/view'
import { createView } from '../view'
import { applyIntent, createAppState } from './appState'
import { browserStorage, loadSettings, saveSettings } from './settings'

const host = document.getElementById('game')
if (!host) throw new Error('index.html has no #game element')

const storage = browserStorage()
let state: AppState = createAppState(loadSettings(storage), __BUILD_ID__)

function send(intent: Intent): void {
  state = applyIntent(state, intent)
  if (intent.type === 'settings') saveSettings(storage, state.settings)
}

const view = await createView(host, state, send)
view.resize(host.clientWidth, host.clientHeight)
window.addEventListener('resize', () => view.resize(host.clientWidth, host.clientHeight))

const noInput: InputFrame = { actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'mouse' }
let last = performance.now()
function frame(now: number): void {
  requestAnimationFrame(frame)
  view.draw(state, noInput, (now - last) / 1000)
  last = now
}
requestAnimationFrame(frame)
