import { PerspectiveCamera } from 'three'
import type { AppState, InputFrame, Intent, Quality, View } from '../shared/view'
import { Ambience } from './audio/ambience'
import { Picture } from './render/picture'
import { Stage } from './stage'
import { Overlay } from './ui/overlay'

/** Everything seen and heard. Resolves once the first picture is on screen. */
export async function createView(host: HTMLElement, state: Readonly<AppState>, send: (intent: Intent) => void): Promise<View> {
  const picture = new Picture(host)
  const overlay = new Overlay(host, state.buildId, send)
  const ambience = new Ambience()
  const camera = new PerspectiveCamera()
  overlay.setBusy(true)
  ambience.setVolume(state.settings.volume)
  picture.setQuality(state.settings.quality)
  picture.resize(host.clientWidth, host.clientHeight)

  const loadStage = async (quality: Quality, current: Readonly<AppState>): Promise<Stage> => {
    const loaded = await Stage.load(picture.renderer, quality)
    loaded.warmUp(picture, camera, current)
    return loaded
  }
  const [first] = await Promise.all([loadStage(state.settings.quality, state), overlay.ready()])
  let stage = first
  let latest = state
  let loading: Quality | null = null
  let disposed = false

  /** Loads the other quality while the old picture keeps running, then swaps them between two frames. */
  async function changeQuality(quality: Quality): Promise<void> {
    loading = quality
    try {
      const next = await Stage.load(picture.renderer, quality)
      if (disposed || latest.settings.quality !== quality) {
        next.dispose()
        return
      }
      picture.setQuality(quality)
      next.warmUp(picture, camera, latest)
      stage.dispose()
      stage = next
    } finally {
      loading = null
    }
  }

  const noInput: InputFrame = { actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'keyboard' }
  overlay.update(state, noInput)
  stage.draw(picture, camera, state, noInput, 0)
  overlay.setBusy(false)

  return {
    draw(current, input, dt) {
      latest = current
      ambience.setVolume(current.settings.volume)
      if (current.settings.quality !== stage.quality && loading === null) void changeQuality(current.settings.quality)
      overlay.update(current, input)
      stage.draw(picture, camera, current, input, dt)
    },
    resize: (width, height) => picture.resize(width, height),
    unlockAudio: () => ambience.unlock(),
    stats: () => picture.stats(),
    dispose() {
      disposed = true
      ambience.dispose()
      overlay.dispose()
      stage.dispose()
      picture.dispose()
    },
  }
}
