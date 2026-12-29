// Convert the KeyShot R8 export without altering the source OBJ.
import { readFileSync } from 'node:fs'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { weld, meshopt } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
const group = new OBJLoader().parse(readFileSync(process.argv[2] || 'art/r8.obj', 'utf8'))
if (group.children.length !== 167 || group.children[2].name !== 'tyre')
  throw Error('Expected the 167-group R8 export')
const doc = new Document(),
  scene = doc.createScene('R8'),
  buffer = doc.createBuffer(),
  sets = new Map()
const names = {
  'body color': 'Paint',
  'metal 1': 'Under',
  'metal 2': 'Under',
  'interior 1': 'Cabin',
  'interior 2': 'Leather',
  'interior roof': 'Cabin',
  trim: 'Blade',
  'black gloss': 'Gloss',
  'glass window': 'Glass',
  'glass lamp': 'Lens',
  'glass projector': 'Chrome',
  light: 'Head',
  'tail light red 1': 'Tail',
  'tail light red 2': 'Ruby',
  'tail light red 3': 'Ruby',
  chrome: 'Chrome',
  'logo red': 'Ruby',
  grille: 'Grille',
  'Aluminium 1': 'Steel',
  'Aluminum 2': 'Steel',
}
for (const [i, m] of group.children.entries()) {
  let name = names[m.name] ?? 'Black',
    offset = [0, 0, 0],
    wheel = ''
  if (i < 16 || i >= 151) {
    let j = i < 16 ? i : i - 151
    wheel = (j < 8 ? 'F' : 'R') + (i < 16 ? 'L' : 'R')
    offset = [i < 16 ? -0.819 : 0.819, 0.313, j < 8 ? -1.217 : 1.426]
    name = ['Rotor', 'Caliper', 'Tyre', 'Hub', 'Badge', 'Badge', 'Rim', 'Hub'][j % 8]
  }
  if (i === 34) {
    name = 'Steering'
    offset = [0.351, 0.71, -0.55]
  }
  const id = wheel + name
  if (!sets.has(id)) sets.set(id, { name, offset, p: [], n: [], uv: [] })
  const dst = sets.get(id),
    { position: p, normal: n, uv } = m.geometry.attributes
  for (let j = 0; j < p.count; j++) {
    dst.p.push(
      -p.getX(j) * 0.001 - offset[0],
      p.getY(j) * 0.001 - offset[1],
      -p.getZ(j) * 0.001 - offset[2],
    )
    dst.n.push(-n.getX(j), n.getY(j), -n.getZ(j))
    dst.uv.push(uv?.getX(j) ?? 0, 1 - (uv?.getY(j) ?? 0))
  }
}
const mats = new Map()
for (const [id, { offset, name, p, n, uv }] of sets) {
  if (!mats.has(name)) mats.set(name, doc.createMaterial(name).setDoubleSided(true))
  const prim = doc.createPrimitive().setMaterial(mats.get(name))
  for (const [sem, data] of [
    ['POSITION', p],
    ['NORMAL', n],
    ['TEXCOORD_0', uv],
  ])
    prim.setAttribute(
      sem,
      doc
        .createAccessor()
        .setType(sem === 'TEXCOORD_0' ? 'VEC2' : 'VEC3')
        .setArray(new Float32Array(data))
        .setBuffer(buffer),
    )
  const mesh = doc.createMesh(id).addPrimitive(prim)
  scene.addChild(doc.createNode(id).setTranslation(offset).setMesh(mesh))
}
await MeshoptEncoder.ready
await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 }))
await new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  .write('public/car/r8.glb', doc)
console.log('R8', doc.getRoot().listMeshes().length, 'draw groups')
