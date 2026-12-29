import { ACESFilmicToneMapping, HalfFloatType, type PerspectiveCamera, PCFShadowMap, type Scene, SRGBColorSpace, Vector2, WebGLRenderTarget, WebGLRenderer } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import type { Quality, ViewStats } from '../../shared/view'

/** Low never draws more real pixels than this, whatever the screen or its scaling. */
const LOW_PIXELS = 1280 * 720
const HIGH_PIXEL_RATIO = 2
const BRIGHTEST_GLOW = 9

/** Owns the canvas. Low draws straight to it. High draws to a deeper buffer first, so the lamps can bloom. */
export class Picture {
  readonly renderer: WebGLRenderer
  /** True while the graphics card has dropped out. Nothing can be drawn until it returns. */
  lost = false
  onLost: () => void = () => {}
  onRestored: () => void = () => {}
  private readonly gpu: string
  private composer: EffectComposer | null = null
  private renderPass: RenderPass | null = null
  private quality: Quality = 'low'
  private width = 1
  private height = 1

  constructor(host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    const canvas = this.renderer.domElement
    try {
      this.renderer.toneMapping = ACESFilmicToneMapping
      this.renderer.outputColorSpace = SRGBColorSpace
      this.renderer.shadowMap.enabled = true
      this.renderer.shadowMap.type = PCFShadowMap
      this.renderer.info.autoReset = false
      // The menus are already on the page and belong on top.
      host.prepend(canvas)
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault()
        this.lost = true
        // Dropped while the old graphics context is still the current one.
        this.dropComposer()
        this.onLost()
      })
      canvas.addEventListener('webglcontextrestored', () => {
        this.lost = false
        this.onRestored()
      })
      const context = this.renderer.getContext()
      const named = context.getExtension('WEBGL_debug_renderer_info')
      this.gpu = String(context.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : context.RENDERER))
    } catch (error) {
      this.renderer.dispose()
      canvas.remove()
      throw error
    }
  }

  setQuality(quality: Quality): void {
    this.quality = quality
    this.resize(this.width, this.height)
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    const wanted = this.quality === 'high' ? Math.min(window.devicePixelRatio, HIGH_PIXEL_RATIO) : Math.min(1, Math.sqrt(LOW_PIXELS / (this.width * this.height)))
    this.renderer.setPixelRatio(wanted)
    this.renderer.setSize(this.width, this.height)
    this.dropComposer()
  }

  draw(scene: Scene, camera: PerspectiveCamera): void {
    camera.aspect = this.width / this.height
    camera.updateProjectionMatrix()
    this.renderer.info.reset()
    if (this.quality === 'low') {
      this.renderer.render(scene, camera)
      return
    }
    const composer = this.composer ?? this.buildComposer(scene, camera)
    this.renderPass!.scene = scene
    this.renderPass!.camera = camera
    composer.render()
  }

  stats(): Omit<ViewStats, 'quality'> {
    const { calls, triangles } = this.renderer.info.render
    return { drawCalls: calls, triangles, gpu: this.gpu }
  }

  dispose(): void {
    this.dropComposer()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private buildComposer(scene: Scene, camera: PerspectiveCamera): EffectComposer {
    const size = this.renderer.getDrawingBufferSize(new Vector2())
    const composer = new EffectComposer(this.renderer, new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 }))
    this.composer = composer
    try {
      // A supplied target is already in physical pixels, but the composer treats its size as
      // logical pixels when adding passes. Reset its logical size before adding any passes.
      composer.setSize(this.width, this.height)
      this.renderPass = new RenderPass(scene, camera)
      composer.addPass(this.renderPass)
      const bloom = new UnrealBloomPass(size, 0.22, 0.55, 1.6)
      composer.addPass(bloom)
      // A pinpoint glint on chrome is far brighter than a lamp. Capped, it sparkles without a halo.
      const glow = bloom.materialHighPassFilter
      glow.fragmentShader = glow.fragmentShader.replace('65504.0', BRIGHTEST_GLOW.toFixed(1))
      composer.addPass(new OutputPass())
      return composer
    } catch (error) {
      this.dropComposer()
      throw error
    }
  }

  private dropComposer(): void {
    for (const pass of this.composer?.passes ?? []) pass.dispose()
    this.composer?.dispose()
    this.composer = null
    this.renderPass = null
  }
}
