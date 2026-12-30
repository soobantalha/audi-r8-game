// Bake a shared, reduced-detail traffic mesh from the project's playable car.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  dedup,
  join,
  meshopt,
  prune,
  simplify,
  weld,
  dequantize,
  flatten,
} from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read('public/car/r8.glb')
await doc.transform(dequantize(), flatten())
const swatches = {
  body: [0.16, 0.21, 0.28],
  trim: [0.018, 0.023, 0.028],
  rim: [0.32, 0.36, 0.38],
  glass: [0.033, 0.057, 0.086],
  tail: [0.62, 0.023, 0.012],
}
const materials = Object.fromEntries(
  Object.entries(swatches).map(([k, color]) => [
    k,
    doc
      .createMaterial(k)
      .setDoubleSided(true)
      .setBaseColorFactor([...color, 1])
      .setMetallicFactor(k === 'trim' ? 0.08 : 0.64)
      .setRoughnessFactor(k === 'trim' ? 0.71 : 0.25),
  ]),
)
for (const mesh of doc.getRoot().listMeshes())
  for (const p of mesh.listPrimitives()) {
    const name = p.getMaterial().getName()
    const k =
      name === 'Paint'
        ? 'body'
        : ['Glass', 'Lens'].includes(name)
          ? 'glass'
          : ['Chrome', 'Head', 'Badge', 'Rim', 'Steel'].includes(name)
            ? 'rim'
            : ['Tail', 'Ruby'].includes(name)
              ? 'tail'
              : 'trim'
    p.setMaterial(materials[k])
    p.setAttribute('TEXCOORD_0', null)
  }
await doc.transform(
  prune(),
  dedup(),
  join(),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.12, error: 0.015 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
)
await io.write('public/car/tourer.glb', doc)
console.log(
  doc
    .getRoot()
    .listMeshes()
    .map((m) => m.listPrimitives().map((p) => p.getIndices().getCount() / 3)),
)
