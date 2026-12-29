import { afterEach, describe, expect, it, vi } from 'vitest'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { PerspectiveCamera, Scene } from 'three'

vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof import('three')>()
  return { ...three, WebGLRenderer: class {
    domElement = { addEventListener: vi.fn(), remove: vi.fn() }
    shadowMap = { enabled: false, type: 0 }
    info = { autoReset: true, reset: vi.fn(), render: { calls: 0, triangles: 0 } }
    ratio = 1
    width = 1
    height = 1
    getContext() { return { getExtension: () => null, getParameter: () => 'test', RENDERER: 1 } }
    setPixelRatio(ratio: number) { this.ratio = ratio }
    getPixelRatio() { return this.ratio }
    setSize(width: number, height: number) { this.width = width; this.height = height }
    getDrawingBufferSize(size: InstanceType<typeof three.Vector2>) { return size.set(this.width * this.ratio, this.height * this.ratio) }
    dispose() {}
  } }
})

import { Picture } from '../src/view/render/picture'

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('high quality picture', () => {
  it('sizes bloom once in physical pixels and disposes both passes and composer internals', () => {
    vi.stubGlobal('window', { devicePixelRatio: 2 })
    vi.spyOn(EffectComposer.prototype, 'render').mockImplementation(() => {})
    const picture = new Picture({ prepend: vi.fn() } as unknown as HTMLElement)
    picture.resize(400, 300)
    picture.setQuality('high')
    picture.draw(new Scene(), new PerspectiveCamera())
    const composer = (picture as any).composer
    const bloom = composer.passes[1]
    expect(composer.renderTarget1.width).toBe(800)
    expect(composer.renderTarget1.height).toBe(600)
    expect(bloom.renderTargetBright.width).toBe(400)
    expect(bloom.renderTargetBright.height).toBe(300)
    const disposeBloom = vi.spyOn(bloom, 'dispose')
    const disposeCopy = vi.spyOn(composer.copyPass, 'dispose')
    picture.resize(500, 300)
    expect(disposeBloom).toHaveBeenCalledOnce()
    expect(disposeCopy).toHaveBeenCalledOnce()
    picture.dispose()
  })
})