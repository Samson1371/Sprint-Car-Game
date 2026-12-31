import type { AppState, InputFrame, Intent, View } from '../shared/view'
import { createView } from '../view'
import { applyIntent, createAppState, hasDrive } from './appState'
import { unlockAudioOnPress } from './audioUnlock'
import { FrameTimer } from './frameTimer'
import { InputDevices } from './input/inputDevices'
import { RaceScreen } from './raceScreen'
import { browserStorage, loadSettings, saveSettings } from './settings'
import { reloadOnAccept, showStartFailure, startResources } from './startFailure'
import { createTestHook } from './testHook'

/** Longest step passed on, in seconds. Keeps a stall or a hidden tab from making things jump. */
const MAX_STEP = 0.1

const storage = browserStorage()
const frameTimer = new FrameTimer()
let state: AppState = createAppState(loadSettings(storage), __BUILD_ID__)
let view: View | null = null
let raceScreen: RaceScreen | null = null

function send(intent: Intent): void {
  state = applyIntent(state, intent)
  if (!hasDrive(state)) raceScreen?.endDrive()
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
  getRace: () => raceScreen?.frame ?? null,
})

function run(host: HTMLElement, activeView: View, race: RaceScreen): void {
  const closing = new AbortController()
  const { signal } = closing
  const devices = new InputDevices()
  devices.listen(window, signal)
  race.listen(window, signal)
  const unlockAudio = unlockAudioOnPress(() => activeView.unlockAudio(), signal)

  const resize = (): void => activeView.resize(host.clientWidth, host.clientHeight)
  window.addEventListener('resize', resize, { signal })
  resize()

  /** What the view gets while the player drives, when every key and button belongs to the car. */
  const drivingInput: InputFrame = { actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'keyboard' }
  let lastTime: number | null = null
  function frame(now: number): void {
    if (signal.aborted) return
    requestAnimationFrame(frame)
    if (document.hidden) {
      lastTime = null
      return
    }
    const frameTimeMs = lastTime === null ? 0 : Math.max(0, now - lastTime)
    if (lastTime !== null) frameTimer.recordFrame(frameTimeMs)
    lastTime = now
    const dt = Math.min(frameTimeMs / 1000, MAX_STEP)
    const input = devices.read(dt)
    if (input.device === 'gamepad' && input.actions.length > 0) unlockAudio()
    const isDriving = (): boolean => (state.screen === 'race' && !race.frame?.heat?.finished) || race.covered
    const wasDriving = isDriving()
    race.update(dt, input.actions)
    const driving = isDriving()
    // Gas is also "up" in a menu. Without this, pausing or finishing a heat with it held would move the menu highlight.
    if (wasDriving && !driving) devices.releaseHeld()
    drivingInput.device = input.device
    activeView.draw(state, wasDriving || driving ? drivingInput : input, dt, race.frame)
  }
  requestAnimationFrame(frame)

  window.addEventListener(
    'pagehide',
    (event) => {
      // A persisted page can come back with the Back button, so it has to stay whole.
      if (event.persisted) return
      closing.abort()
      race.endDrive()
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

async function loadCore(): Promise<typeof import('../core')> {
  const core = await import('../core')
  await core.loadPhysics()
  return core
}

async function start(): Promise<void> {
  const host = document.getElementById('game')
  if (!host) throw new Error('index.html has no #game element')
  let race: RaceScreen
  let loadedView: View | undefined
  try {
    // Asked for at the same time, so the loading card shows without waiting for the physics.
    const [core, readyView] = await startResources(loadCore(), createView(host, state, send), () => showStartFailure(host, true))
    loadedView = readyView
    race = new RaceScreen({ core, host, getState: () => state, send, getStats: () => readyView.stats(), frameTimer, onTearOff: () => readyView.tearOff?.(), startInPits: true })
    raceScreen = race
    view = loadedView
  } catch (error) {
    if (loadedView) {
      loadedView.dispose()
      showStartFailure(host, true)
    }
    showStartFailure(host)
    waitForReload()
    throw error
  }
  run(host, view, race)
}

await start()
