// Prepare the owner-supplied Toyota Fortuner model (overpass GLB was removed)
// Keep the owner originals outside the web root. Run node tools/user-assets.mjs [source-directory].
import { homedir } from 'node:os'
import { EXTTextureWebP } from '@gltf-transform/extensions'
import { joinPrimitives, transformPrimitive } from '@gltf-transform/functions'
import { execFileSync } from 'node:child_process'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, simplifyPrimitive, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { statSync } from 'node:fs'

const dir = (process.argv[2] || homedir() + '/Downloads').replace(/\/?$/, '/')
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready])

function tris(doc) {
  let n = 0
  for (const m of doc.getRoot().listMeshes())
    for (const p of m.listPrimitives())
      n += (p.getIndices()?.getCount() || p.getAttribute('POSITION').getCount()) / 3
  return Math.round(n)
}
function size(path) {
  return (statSync(path).size / 1048576).toFixed(2) + ' MB'
}

// Bake source hierarchy in metres into one body and four local wheel spaces.
// The source has ten UV channels. All texture slots reference channel zero.
function assemble(doc, cockpit) {
  const root = doc.getRoot(),
    scene = root.listScenes()[0],
    parts = new Map()
  for (const n of root.listNodes()) {
    if (!n.getMesh()) continue
    let pivot = n
    while (
      pivot &&
      !/^WHEEL_[LR][FR]$/.test(pivot.getName()) &&
      !(cockpit && ['STEER_HR', 'ARROW_SPEED', 'ARROW_RPM'].includes(pivot.getName()))
    )
      pivot = pivot.getParentNode()
    if (n.getName().includes('STEERING_COLUMN_MESH')) pivot = null
    const name = pivot?.getName() ?? 'Cabin'
    const center = pivot?.getWorldTranslation() ?? [0, 0, 0]
    if (!parts.has(name)) parts.set(name, { center, batches: new Map() })
    const batches = parts.get(name).batches
    for (const prim of n.getMesh().listPrimitives()) {
      const m = prim.getMaterial()
      for (const k of prim.listSemantics()) if (/^TEXCOORD_[1-9]/.test(k)) prim.setAttribute(k, null)
      const matrix = n.getWorldMatrix()
      for (let j = 0; j < 3; j++) matrix[12 + j] -= center[j]
      transformPrimitive(prim, matrix)
      if (!batches.has(m)) batches.set(m, [])
      batches.get(m).push(prim)
    }
  }
  if (parts.size !== (cockpit ? 8 : 5)) throw Error('unexpected wheel hierarchy')
  for (const c of scene.listChildren()) scene.removeChild(c)
  for (const [name, { center, batches }] of parts) {
    const mesh = doc.createMesh(name)
    for (const list of batches.values())
      mesh.addPrimitive(list.length === 1 ? list[0] : joinPrimitives(list))
    scene.addChild(doc.createNode(name).setMesh(mesh).setTranslation(center))
  }
}
async function prepare(source, out, ratio, error, max, quality, car) {
  const doc = await io.read(dir + source)
  const root = doc.getRoot()
  if (car) assemble(doc, !out.includes('traffic'))
  await doc.transform(
    prune({ keepSolidTextures: true }),
    weld(),
  )
  // Weight the original vertex normals during decimation. A geometric tolerance
  // alone flattens doors and produces large lighting discontinuities on paint.
  for (const mesh of root.listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      const name = p.getMaterial()?.getName()
      const metal = name === 'carpaint' || name === 'windows_glass'
      const normal = p.getAttribute('NORMAL')?.getArray()
      const traffic = out.includes('traffic')
      if (traffic && /_int$|leather|seatbelt|stitch|plastic_egg|chrome_only/.test(name)) {
        mesh.removePrimitive(p)
        continue
      }
      const simplifier = metal && normal ? {
        ...MeshoptSimplifier,
        simplify: (idx, pos, stride, count, tolerance, flags) =>
          MeshoptSimplifier.simplifyWithAttributes(idx,pos,stride,normal,3,
            [0.22,0.22,0.22],null,count,tolerance,flags)
      } : MeshoptSimplifier
      simplifyPrimitive(p, {
        simplifier,
        ratio: metal ? Math.max(ratio,traffic ? .092 : out.includes('drive') ? .128 : .18) : ratio,
        error: metal ? Math.min(error,traffic ? .002 : .0012) : error,
      })
    }
  }
  await doc.transform(prune({ keepSolidTextures:true }),dedup())
  for (const texture of root.listTextures()) {
    const im = execFileSync(
      process.execPath,
      [
        '-e',
        `require('sharp')(require('node:fs').readFileSync(0)).resize(${max},${max},{fit:'inside',withoutEnlargement:true}).webp({quality:${quality},alphaQuality:100,smartSubsample:true}).toBuffer().then(b=>process.stdout.write(b))`,
      ],
      { input: Buffer.from(texture.getImage()), maxBuffer: 64 * 1024 * 1024, windowsHide: true },
    )
    texture.setImage(new Uint8Array(im)).setMimeType('image/webp')
  }
  doc.createExtension(EXTTextureWebP).setRequired(true)
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 12 }))
  await io.write(out, doc)
  console.log(
    out,
    tris(doc),
    'triangles',
    root.listTextures().length,
    'textures',
    root.listMaterials().length,
    'materials',
    size(out),
  )
}
for (const [key, out, ratio, error, max, q] of [
  ['desktop', 'car/fortuner', 0.36, 0.00048, 2048, 93],
  ['mobile', 'car/fortuner-mobile', 0.105, 0.0015, 1024, 86],
  ['drive','car/fortuner-mobile-drive',0.039,0.003,768,86],
  ['traffic', 'car/fortuner-traffic', 0.022, 0.004, 512, 83],
]) {
  if (process.argv[3] && process.argv[3] !== key) continue
  await prepare(
    'toyota_fortuner_2021.glb',
    'public/' + out + '.glb',
    ratio,
    error,
    max,
    q,
    true,
  )
}
