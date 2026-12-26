import type { AppState, Intent, View } from '../shared/view'
import { createView } from '../view'
import { applyIntent, createAppState } from './appState'
import { unlockAudioOnPress } from './audioUnlock'
import { FrameTimer } from './frameTimer'
import { InputDevices } from './input/inputDevices'
import { browserStorage, loadSettings, saveSettings } from './settings'
import { reloadOnAccept, showStartFailure } from './startFailure'
import { createTestHook } from './testHook'

/** Longest step passed on, in seconds. Keeps a stall or a hidden tab from making things jump. */
const MAX_STEP = 0.1

const storage = browserStorage()
const frameTimer = new FrameTimer()
let state: AppState = createAppState(loadSettings(storage), __BUILD_ID__)
let view: View | null = null

function send(intent: Intent): void {
  state = applyIntent(state, intent)
  if (intent.type === 'settings') saveSettings(storage, state.settings)
}

function requireView(): View {
  if (!view) throw new Error('The game is still loading. Wait for window.__game.ready.')
  return view
}

window.__game = createTestHook({
  isReady: () => view !== null,
  getState: () => state,
  send,
  getStats: () => requireView().stats(),
  measure: (seconds) => frameTimer.measure(seconds),
})

function run(host: HTMLElement, activeView: View): void {
  const closing = new AbortController()
  const { signal } = closing
  const devices = new InputDevices()
  devices.listen(window, signal)
  const unlockAudio = unlockAudioOnPress(() => activeView.unlockAudio(), signal)

  const resize = (): void => activeView.resize(host.clientWidth, host.clientHeight)
  window.addEventListener('resize', resize, { signal })
  resize()

  let lastTime: number | null = null
  function frame(now: number): void {
    if (signal.aborted) return
    requestAnimationFrame(frame)
    const frameTimeMs = lastTime === null ? 0 : now - lastTime
    if (lastTime !== null) frameTimer.recordFrame(frameTimeMs)
    lastTime = now
    const dt = Math.min(frameTimeMs / 1000, MAX_STEP)
    const input = devices.read(dt)
    if (input.device === 'gamepad' && input.actions.length > 0) unlockAudio()
    activeView.draw(state, input, dt)
  }
  requestAnimationFrame(frame)

  window.addEventListener(
    'pagehide',
    (event) => {
      // A persisted page can come back with the Back button, so it has to stay whole.
      if (event.persisted) return
      closing.abort()
      activeView.dispose()
    },
    { signal },
  )
}

/** Lets the keyboard and controller press Reload when there is no view to pass their input to. */
function waitForReload(): void {
  // Someone still holding the button that reloaded the page must not reload it again and again.
  const devices = new InputDevices({ skipHeldPads: true })
  // The listeners stay until the page goes, so a held Enter can't also click a focused Reload button.
  devices.listen(window, new AbortController().signal)
  // Time only drives repeats and orbit, and neither matters here.
  const checkInput = reloadOnAccept(() => devices.read(0), () => window.location.reload())
  function frame(): void {
    requestAnimationFrame(frame)
    checkInput()
  }
  requestAnimationFrame(frame)
}

async function start(): Promise<void> {
  const host = document.getElementById('game')
  if (!host) throw new Error('index.html has no #game element')
  try {
    view = await createView(host, state, send)
  } catch (error) {
    showStartFailure(host)
    waitForReload()
    throw error
  }
  run(host, view)
}

await start()
