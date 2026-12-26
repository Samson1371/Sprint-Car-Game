import { type BufferGeometry, type Group, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, type Mesh, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const url = (path: string): string => import.meta.env.BASE_URL + path

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const images = new TextureLoader()

export async function loadModel(name: string): Promise<Group> {
  return (await gltf.loadAsync(url(`models/${name}.glb`))).scene
}

export interface TextureOptions {
  /** Colour pictures are sRGB. Masks, normals and light are plain numbers. */
  colour?: boolean
  repeat?: boolean
  anisotropy?: number
  /** glTF pictures start at the top left, everything else at the bottom left. */
  flipY?: boolean
}

export async function loadTexture(name: string, options: TextureOptions = {}): Promise<Texture> {
  const path = `textures/${name}.webp`
  // The browser reports a failed picture as a bare event, with no name in it.
  const texture = await images.loadAsync(url(path)).catch(() => {
    throw new Error(`Could not load ${path}`)
  })
  texture.colorSpace = options.colour ? SRGBColorSpace : LinearSRGBColorSpace
  texture.flipY = options.flipY ?? false
  texture.anisotropy = options.anisotropy ?? 1
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  if (options.repeat) texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

export function isMesh(object: object): object is Mesh<BufferGeometry> {
  return 'isMesh' in object
}

/** Finds a named mesh, and says which name is missing if the model and the code ever disagree. */
export function meshNamed(root: Group, name: string): Mesh<BufferGeometry> {
  const found = root.getObjectByName(name)
  if (!found || !isMesh(found)) throw new Error(`The model has no mesh named "${name}"`)
  return found
}
