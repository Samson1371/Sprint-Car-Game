// Puts new marker tires into a finished track without baking the rest again. Everything else keeps its exact numbers.
// ART_TOOLS=<folder with node_modules> node tools/blender/swap_tires.mjs track-raw.glb tires-raw.glb out.glb
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const { NodeIO } = await import(pathToFileURL(createRequire(join(resolve(process.env.ART_TOOLS ?? '.'), 'x.js')).resolve('@gltf-transform/core')).href)
const [src, tires, dst] = process.argv.slice(2)
const io = new NodeIO()
const track = await io.read(src), fresh = await io.read(tires)
const only = (doc, name) => doc.getRoot().listNodes().find((node) => node.getName() === name).getMesh().listPrimitives()[0]
const props = only(track, 'props'), added = only(fresh, 'marker_tires')

// Where the tires stand, as in track/infield.py.
const spots = [[42, 0], [-42, Math.PI]].flatMap(([x, start]) => Array.from({ length: 9 }, (_, i) => {
  const a = start + ((18 + i * 18) * Math.PI) / 180
  return [x + Math.sin(a) * 24.3, Math.cos(a) * 24.3]
}))
const position = props.getAttribute('POSITION'), old = props.getIndices().getArray(), at = [0, 0, 0]
const isTire = Array.from({ length: position.getCount() }, (_, i) => {
  position.getElement(i, at)
  return at[1] < 1 && spots.some(([x, z]) => Math.hypot(at[0] - x, at[2] - z) < 0.9)
})
const kept = []
for (let i = 0; i < old.length; i += 3) if (![0, 1, 2].every((k) => isTire[old[i + k]])) kept.push(old[i], old[i + 1], old[i + 2])

const count = position.getCount()
for (const name of props.listSemantics()) {
  const into = props.getAttribute(name), from = added.getAttribute(name)
  if (!from || from.getElementSize() !== into.getElementSize() || from.getComponentType() !== into.getComponentType()) throw new Error(`${name} does not match`)
  const all = new (into.getArray().constructor)(into.getArray().length + from.getArray().length)
  all.set(into.getArray())
  all.set(from.getArray(), into.getArray().length)
  into.setArray(all)
}
const indices = Uint32Array.from([...kept, ...Array.from(added.getIndices().getArray(), (i) => i + count)])
props.getIndices().setArray(indices)
console.log('triangles out', (old.length - kept.length) / 3, 'in', added.getIndices().getCount() / 3)
await io.write(dst, track)
