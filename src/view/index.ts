import { PerspectiveCamera } from 'three'
import type { RaceFrame } from '../shared/race'
import type { AppState, InputFrame, Intent, View } from '../shared/view'
import { Sound } from './audio/sound'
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
  const sound = new Sound()
  picture.onLost = () => {
    send({ type: 'goto', screen: 'pause' })
    overlay.setCard('lost')
  }
  picture.onRestored = () => {
    stages.stage.redraw(picture.renderer)
    overlay.setCard(null)
  }

  let drawn = stages.stage.quality
  const draw = (current: Readonly<AppState>, input: Readonly<InputFrame>, dt: number, race: Readonly<RaceFrame> | null): void => {
    sound.update(current.settings.volume, current.screen === 'race' && !picture.lost ? race : null)
    stages.update(current)
    overlay.setNotes({ quality: stages.note, volume: sound.failed ? 'Some of the sound didn’t load.' : '' })
    const flag = overlay.update(current, input, race, dt)
    if (picture.lost) return
    stages.stage.draw(picture, camera, current, input, dt, race, flag)
    drawn = stages.stage.quality
  }
  // If High would not download, the app has been told so since `state` was handed over.
  draw({ ...state, settings: { ...state.settings, quality: stages.stage.quality } }, NO_INPUT, 0, null)
  overlay.setCard(null)

  return {
    draw,
    resize: (width, height) => picture.resize(width, height),
    unlockAudio: () => sound.unlock(),
    tearOff: () => overlay.tearOff(),
    stats: () => ({ ...picture.stats(), quality: drawn }),
    dispose() {
      sound.dispose()
      overlay.dispose()
      stages.dispose()
      picture.dispose()
    },
  }
}
