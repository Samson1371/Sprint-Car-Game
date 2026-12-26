import { type BufferGeometry, type Material, type Mesh, Object3D } from 'three'

/** Frees every mesh, picture and shader under an object. */
export function release(root: Object3D): void {
  const materials = new Set<Material>()
  root.traverse((object) => {
    if (!('isMesh' in object)) return
    const mesh = object as Mesh<BufferGeometry>
    mesh.geometry.dispose()
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material)
  })
  for (const material of materials) material.dispose()
  root.removeFromParent()
}

/** Waits for every piece. If one doesn't come, the others are freed as they arrive, so a failed load leaves nothing behind. */
export async function loadTogether<T extends readonly (Object3D | { dispose(): void })[]>(pieces: { readonly [K in keyof T]: Promise<T[K]> }): Promise<T> {
  try {
    return (await Promise.all(pieces)) as unknown as T
  } catch (error) {
    for (const piece of pieces) void piece.then((loaded) => (loaded instanceof Object3D ? release(loaded) : loaded.dispose()), () => {})
    throw error
  }
}
