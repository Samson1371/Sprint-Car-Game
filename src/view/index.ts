import { BoxGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from 'three'
import type { AppState, Intent, View } from '../shared/view'

/** Placeholder scene so the project runs before the art lands. The Artist replaces this file. */
export async function createView(
  host: HTMLElement,
  _state: Readonly<AppState>,
  _send: (intent: Intent) => void,
): Promise<View> {
  const renderer = new WebGLRenderer({ antialias: true })
  host.append(renderer.domElement)

  const scene = new Scene()
  scene.background = new Color(0x0b0f1a)
  const sun = new DirectionalLight(0xffffff, 2)
  sun.position.set(3, 6, 4)
  scene.add(new HemisphereLight(0xbfd4ff, 0x4a3322, 1), sun)

  const ground = new Mesh(new PlaneGeometry(40, 40), new MeshStandardMaterial({ color: 0x5a3d28 }))
  ground.rotation.x = -Math.PI / 2
  // About the size of the car in docs/CAR-CONTRACT.md.
  const carBlock = new Mesh(new BoxGeometry(2, 1.2, 3.6), new MeshStandardMaterial({ color: 0xc8322b }))
  carBlock.position.y = 0.6
  scene.add(ground, carBlock)

  const camera = new PerspectiveCamera(45, 1, 0.1, 200)
  camera.position.set(5, 3, 6)
  camera.lookAt(0, 0.6, 0)

  const context = renderer.getContext()
  const gpuInfo = context.getExtension('WEBGL_debug_renderer_info')
  const gpu = String(context.getParameter(gpuInfo ? gpuInfo.UNMASKED_RENDERER_WEBGL : context.RENDERER))

  return {
    draw(_drawState, input) {
      carBlock.rotation.y += input.orbitX
      renderer.render(scene, camera)
    },
    resize(width, height) {
      renderer.setSize(width, height)
      camera.aspect = width / Math.max(1, height)
      camera.updateProjectionMatrix()
    },
    unlockAudio() {},
    stats: () => ({ drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, gpu }),
    dispose() {
      for (const mesh of [ground, carBlock]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
