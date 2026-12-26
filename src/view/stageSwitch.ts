import type { PerspectiveCamera } from 'three'
import type { AppState, Intent, Quality } from '../shared/view'
import type { Picture } from './render/picture'
import { Stage } from './stage'

/** A download can fail once by bad luck. Twice means it isn't coming. */
const TRIES = 2
const NAMES: Readonly<Record<Quality, string>> = { low: 'Low', high: 'High' }

async function loadStage(picture: Picture, quality: Quality): Promise<Stage> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await Stage.load(picture.renderer, quality)
    } catch (error) {
      if (attempt >= TRIES) throw error
    }
  }
}

const didNotLoad = (wanted: Quality, kept: Quality): string => `${NAMES[wanted]} didn’t download. You’re still on ${NAMES[kept]}.`

/** Holds the stage on screen, and changes it when the player picks another quality. */
export class StageSwitch {
  /** One line for the Settings screen: what is loading, or what went wrong. */
  note = ''
  private loading = false
  private disposed = false
  private latest: Readonly<AppState>

  private constructor(
    public stage: Stage,
    private readonly picture: Picture,
    private readonly camera: PerspectiveCamera,
    state: Readonly<AppState>,
    private readonly send: (intent: Intent) => void,
  ) {
    this.latest = state
  }

  /** The first stage. If High won't download, the game still starts on Low. */
  static async start(picture: Picture, camera: PerspectiveCamera, state: Readonly<AppState>, send: (intent: Intent) => void): Promise<StageSwitch> {
    const wanted = state.settings.quality
    const stage = await loadStage(picture, wanted).catch((error: unknown) => {
      if (wanted === 'low') throw error
      return loadStage(picture, 'low')
    })
    picture.setQuality(stage.quality)
    stage.warmUp(picture, camera, state)
    const stages = new StageSwitch(stage, picture, camera, state, send)
    if (stage.quality !== wanted) stages.giveUp(wanted)
    return stages
  }

  update(state: Readonly<AppState>): void {
    // Coming back to Settings later, an old failure is no longer news.
    if (!this.loading && this.latest.screen === 'settings' && state.screen !== 'settings') this.note = ''
    this.latest = state
    if (state.settings.quality !== this.stage.quality && !this.loading) void this.change(state.settings.quality)
  }

  dispose(): void {
    this.disposed = true
    this.stage.dispose()
  }

  /** Loads the other quality while the old picture keeps running, then swaps them between two frames. */
  private async change(quality: Quality): Promise<void> {
    this.loading = true
    this.note = `Loading ${NAMES[quality]} …`
    try {
      const next = await loadStage(this.picture, quality)
      this.note = ''
      if (this.disposed || this.latest.settings.quality !== quality) {
        next.dispose()
        return
      }
      this.swap(next)
    } catch {
      this.note = ''
      if (!this.disposed && this.latest.settings.quality === quality) this.giveUp(quality)
    } finally {
      this.loading = false
    }
  }

  /** If the new stage can't be drawn, it is freed and the old one stays on screen as it was. */
  private swap(next: Stage): void {
    try {
      this.picture.setQuality(next.quality)
      next.warmUp(this.picture, this.camera, this.latest)
    } catch (error) {
      next.dispose()
      this.picture.setQuality(this.stage.quality)
      throw error
    }
    this.stage.dispose()
    this.stage = next
  }

  /** Puts the setting back to what is really on screen, so nothing asks for the missing files again. */
  private giveUp(wanted: Quality): void {
    this.note = didNotLoad(wanted, this.stage.quality)
    this.send({ type: 'settings', settings: { quality: this.stage.quality } })
  }
}
