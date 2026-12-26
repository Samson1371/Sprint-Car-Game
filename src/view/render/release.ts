import type { BufferGeometry, Material, Mesh, Object3D } from 'three'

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
