import { PerspectiveCamera } from 'three'
import type { AppState, InputFrame, Intent, View } from '../shared/view'
import { Ambience } from './audio/ambience'
import { Picture } from './render/picture'
import { StageSwitch } from './stageSwitch'
import { Overlay } from './ui/overlay'

const NO_INPUT: InputFrame = { actions: [], orbitX: 0, orbitY: 0, zoom: 0, device: 'keyboard' }

/** Everything seen and heard. Resolves once the first picture is on screen. */
export async function createView(host: HTMLElement, state: Readonly<AppState>, send: (intent: Intent) => void): Promise<View> {
  const overlay = new Overlay(host, state.buildId, send)
  overlay.setCard('loading')
  let picture: Picture
  try {
    picture = new Picture(host)
  } catch (error) {
    overlay.setCard('no-graphics')
    throw error
  }
  const camera = new PerspectiveCamera()
  picture.resize(host.clientWidth, host.clientHeight)
  let stages: StageSwitch
  try {
    ;[stages] = await Promise.all([StageSwitch.start(picture, camera, state, send), overlay.ready()])
  } catch (error) {
    overlay.setCard('no-files')
    picture.dispose()
    throw error
  }
  const ambience = new Ambience()
  picture.onLost = () => overlay.setCard('lost')
  picture.onRestored = () => {
    stages.stage.redraw(picture.renderer)
    overlay.setCard(null)
  }

  const draw = (current: Readonly<AppState>, input: Readonly<InputFrame>, dt: number): void => {
    ambience.setVolume(current.settings.volume)
    stages.update(current)
    overlay.setNotes({ quality: stages.note, volume: ambience.failed ? 'The track sound didn’t load.' : '' })
    overlay.update(current, input)
    if (!picture.lost) stages.stage.draw(picture, camera, current, input, dt)
  }
  // If High would not download, the app has been told so since `state` was handed over.
  draw({ ...state, settings: { ...state.settings, quality: stages.stage.quality } }, NO_INPUT, 0)
  overlay.setCard(null)

  return {
    draw,
    resize: (width, height) => picture.resize(width, height),
    unlockAudio: () => ambience.unlock(),
    stats: () => picture.stats(),
    dispose() {
      ambience.dispose()
      overlay.dispose()
      stages.dispose()
      picture.dispose()
    },
  }
}
