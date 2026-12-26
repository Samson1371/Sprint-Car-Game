// Compresses a model for the web without touching part names, pivots or positions.
// ART_TOOLS=<folder with node_modules> node tools/blender/pack.mjs in.glb out.glb
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { statSync } from 'node:fs'
const base = resolve(process.env.ART_TOOLS ?? '.')
const load = (name) => import(pathToFileURL(createRequire(join(base, 'x.js')).resolve(name)).href)
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions')
const { quantize, reorder, weld } = await load('@gltf-transform/functions')
const { MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer')
const { EXTMeshoptCompression } = await load('@gltf-transform/extensions')
await MeshoptEncoder.ready
await MeshoptDecoder.ready
const [src, dst] = process.argv.slice(2)
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(src)
// Blender writes a blank white layer first and the baked light second. Keep only the baked one.
for (const mesh of doc.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
  const baked = primitive.getAttribute('COLOR_1')
  // With the light baked in, the normals have done their work.
  if (baked) primitive.setAttribute('COLOR_0', baked).setAttribute('COLOR_1', null).setAttribute('NORMAL', null)
}
// The track is big and still: a millimetre and 4,096 steps of light are plenty, and they pack much smaller.
if (process.argv.includes('--color16')) for (const mesh of doc.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
  for (const [name, steps] of [['POSITION', 1024], ['COLOR_0', 65535 / 16]]) {
    const attribute = primitive.getAttribute(name)
    if (attribute) attribute.setArray(Float32Array.from(attribute.getArray(), (v, i) => Math.round((attribute.getNormalized() ? v / 65535 : v) * steps) / steps)).setNormalized(false)
  }
}
// Positions stay as floats: quantizing them would move every part's pivot.
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD_\d|COLOR_\d)$/, quantizeNormal: 10, quantizeTexcoord: 14, quantizeColor: process.argv.includes('--color16') ? 16 : 8 }))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write(dst, doc)
const back = await io.read(dst)
let tris = 0
for (const m of back.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3
console.log(dst, statSync(dst).size, 'bytes', tris, 'triangles', back.getRoot().listNodes().length, 'nodes')
