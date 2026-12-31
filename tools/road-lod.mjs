// Make lighter drive-time meshes. Retain the supplied full-detail assets.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, simplify, weld, dedup, prune } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
for (const [file, ratio, error] of [
  ['models/toll_plaza', 0.19, 0.0028],
  ['models/gas_station', 0.35, 0.0025],
  // Fortuner variants are generated from the original in user-assets.mjs.
]) {
  const doc = await io.read('public/' + file + '.glb')
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio, error }),
    prune(),
    dedup(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16 }),
  )
  const name = 'public/' + file + '-drive.glb'
  await io.write(name, doc)
  console.log(
    file,
    doc
      .getRoot()
      .listMeshes()
      .flatMap((m) => m.listPrimitives())
      .reduce((t, p) => t + p.getIndices().getCount() / 3, 0),
  )
}
