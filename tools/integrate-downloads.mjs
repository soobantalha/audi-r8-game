// Optimize owner-supplied GLB assets from Downloads into public/ without modifying originals.
// Produces:
//   public/car/defender.glb (+ defender-mobile.glb)
//   public/models/toll_plaza.glb
//   public/models/gas_station.glb
// Usage: node tools/integrate-downloads.mjs [source-dir]
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import {
  dedup,
  joinPrimitives,
  meshopt,
  prune,
  simplify,
  transformPrimitive,
  weld,
} from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const dir = (process.argv[2] || homedir() + '/Downloads').replace(/[\\/]?$/, '/')
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready])

mkdirSync('public/models', { recursive: true })
mkdirSync('public/car', { recursive: true })

function triCount(doc) {
  let n = 0
  for (const m of doc.getRoot().listMeshes())
    for (const p of m.listPrimitives())
      n += (p.getIndices()?.getCount() || p.getAttribute('POSITION')?.getCount() || 0) / 3
  return Math.round(n)
}
function fileSize(path) {
  return (statSync(path).size / 1048576).toFixed(2) + ' MB'
}
function compressWebP(doc, max, quality) {
  let count = 0
  for (const texture of doc.getRoot().listTextures()) {
    const raw = texture.getImage()
    if (!raw || raw.length === 0) continue
    try {
      const im = execFileSync(
        process.execPath,
        [
          '-e',
          `require('sharp')(require('node:fs').readFileSync(0)).resize(${max},${max},{fit:'inside',withoutEnlargement:true}).webp({quality:${quality},alphaQuality:95,smartSubsample:true}).toBuffer().then(b=>process.stdout.write(b))`,
        ],
        { input: Buffer.from(raw), maxBuffer: 64 * 1024 * 1024, windowsHide: true },
      )
      texture.setImage(new Uint8Array(im)).setMimeType('image/webp')
      count++
    } catch (err) {
      console.warn('  WebP skip texture', texture.getName(), err.message)
    }
  }
  if (count > 0) doc.createExtension(EXTTextureWebP).setRequired(true)
  return count
}

// Compute triangle-split primitive for Defender wheels so each of the 4 road wheels
// and the rear spare wheel gets its own local pivot without modifying the source GLB.
function splitPrimitiveByQuadrant(doc, prim, classify) {
  const pos = prim.getAttribute('POSITION')
  if (!pos) return new Map()
  const idx = prim.getIndices()
  const nTris = (idx ? idx.getCount() : pos.getCount()) / 3
  const buckets = new Map()
  const p0 = [], p1 = [], p2 = []
  for (let t = 0; t < nTris; t++) {
    const i0 = idx ? idx.getScalar(t * 3) : t * 3
    const i1 = idx ? idx.getScalar(t * 3 + 1) : t * 3 + 1
    const i2 = idx ? idx.getScalar(t * 3 + 2) : t * 3 + 2
    pos.getElement(i0, p0)
    pos.getElement(i1, p1)
    pos.getElement(i2, p2)
    const cx = (p0[0] + p1[0] + p2[0]) / 3
    const cy = (p0[1] + p1[1] + p2[1]) / 3
    const cz = (p0[2] + p1[2] + p2[2]) / 3
    const key = classify(cx, cy, cz)
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(i0, i1, i2)
  }
  const out = new Map()
  const semantics = prim.listSemantics()
  for (const [key, triIndices] of buckets) {
    const remap = new Map()
    const newIdx = new Uint32Array(triIndices.length)
    const oldVerts = []
    for (let k = 0; k < triIndices.length; k++) {
      const oi = triIndices[k]
      let ni = remap.get(oi)
      if (ni === undefined) {
        ni = oldVerts.length
        remap.set(oi, ni)
        oldVerts.push(oi)
      }
      newIdx[k] = ni
    }
    const np = doc.createPrimitive()
    np.setMaterial(prim.getMaterial())
    np.setMode(prim.getMode())
    for (const sem of semantics) {
      const src = prim.getAttribute(sem)
      const es = src.getElementSize()
      const arr = new Float32Array(oldVerts.length * es)
      const tmp = new Array(es)
      for (let v = 0; v < oldVerts.length; v++) {
        src.getElement(oldVerts[v], tmp)
        for (let c = 0; c < es; c++) arr[v * es + c] = tmp[c]
      }
      np.setAttribute(sem, doc.createAccessor().setType(src.getType()).setArray(arr))
    }
    np.setIndices(doc.createAccessor().setType('SCALAR').setArray(newIdx))
    out.set(key, np)
  }
  return out
}

// ------------------------------------------------------------
// 1. LAND ROVER DEFENDER 130 OUTBOUND 2024
// ------------------------------------------------------------
async function buildDefender(outPath, ratio, error, maxTex, webpQ) {
  console.log(`\n[Defender] -> ${outPath}`)
  const doc = await io.read(dir + 'land_rover_defender_130_outbound_custom_2024.glb')
  const root = doc.getRoot()
  const scene = root.listScenes()[0]

  // Known world wheel centers from source inspection (+Z forward, metres):
  // FL (+0.847, 0.386, +1.840), FR (-0.847, 0.386, +1.840)
  // RL (+0.839, 0.388, -1.181), RR (-0.839, 0.388, -1.181)
  const wheelCenters = {
    WHEEL_FL: [0.847, 0.386, 1.84],
    WHEEL_FR: [-0.847, 0.386, 1.84],
    WHEEL_RL: [0.839, 0.388, -1.181],
    WHEEL_RR: [-0.839, 0.388, -1.181],
  }
  const calCenters = {
    CAL_FL: wheelCenters.WHEEL_FL,
    CAL_FR: wheelCenters.WHEEL_FR,
    CAL_RL: wheelCenters.WHEEL_RL,
    CAL_RR: wheelCenters.WHEEL_RR,
  }
  const wheelMeshNodes = new Set(['Object_134', 'Object_132', 'Object_140', 'Object_142', 'Object_144', 'Object_146'])
  const calMeshNodes = new Set(['Object_136'])
  const skipNodes = new Set(['Object_128', 'Object_159']) // baked flat ground/roof shadow planes

  const parts = new Map()
  const addTo = (partName, center, prim) => {
    if (!parts.has(partName)) parts.set(partName, { center, batches: new Map() })
    const m = prim.getMaterial()
    const batches = parts.get(partName).batches
    if (!batches.has(m)) batches.set(m, [])
    batches.get(m).push(prim)
  }

  for (const n of [...root.listNodes()]) {
    const mesh = n.getMesh()
    if (!mesh) continue
    const nodeName = n.getName()
    if (skipNodes.has(nodeName)) continue
    const mat4 = n.getWorldMatrix()
    for (const prim of [...mesh.listPrimitives()]) {
      // Transform into world metres (+Z forward) first
      transformPrimitive(prim, mat4)
      if (wheelMeshNodes.has(nodeName)) {
        const split = splitPrimitiveByQuadrant(doc, prim, (x, _y, z) =>
          z < -2.0 ? 'Body' : x > 0 ? (z > 0 ? 'WHEEL_FL' : 'WHEEL_RL') : z > 0 ? 'WHEEL_FR' : 'WHEEL_RR',
        )
        for (const [k, sp] of split) {
          const c = wheelCenters[k] ?? [0, 0, 0]
          if (k !== 'Body') {
            transformPrimitive(sp, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -c[0], -c[1], -c[2], 1])
          }
          addTo(k, c, sp)
        }
      } else if (calMeshNodes.has(nodeName)) {
        const split = splitPrimitiveByQuadrant(doc, prim, (x, _y, z) =>
          x > 0 ? (z > 0 ? 'CAL_FL' : 'CAL_RL') : z > 0 ? 'CAL_FR' : 'CAL_RR',
        )
        for (const [k, sp] of split) {
          const c = calCenters[k]
          transformPrimitive(sp, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -c[0], -c[1], -c[2], 1])
          addTo(k, c, sp)
        }
      } else {
        addTo('Body', [0, 0, 0], prim)
      }
    }
  }

  for (const c of scene.listChildren()) scene.removeChild(c)
  for (const [name, { center, batches }] of parts) {
    const mesh = doc.createMesh(name)
    for (const list of batches.values()) {
      mesh.addPrimitive(list.length === 1 ? list[0] : joinPrimitives(list))
    }
    scene.addChild(doc.createNode(name).setMesh(mesh).setTranslation(center))
  }

  await doc.transform(prune({ keepSolidTextures: true }), weld())
  if (ratio < 0.99) {
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error }))
  }
  await doc.transform(dedup())
  // Strip unused animations if any
  for (const a of root.listAnimations()) a.dispose()
  const tc = compressWebP(doc, maxTex, webpQ)
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 }))
  await io.write(outPath, doc)
  console.log(`  done: ${triCount(doc)} tris, ${tc} textures, ${root.listMaterials().length} mats, ${fileSize(outPath)}`)
}

// ------------------------------------------------------------
// 2. INDIAN HIGHWAY TOLL PLAZA (NH 32 VIKRAVANDI)
// ------------------------------------------------------------
async function buildTollPlaza(outPath) {
  console.log(`\n[Toll Plaza] -> ${outPath}`)
  const doc = await io.read(dir + 'indian_highway_toll_plaza__3d_environment.glb')
  const root = doc.getRoot()
  const scene = root.listScenes()[0]
  // Remove drawer animations and heavy invisible LED dot-sphere arrays (282k tris!)
  for (const a of root.listAnimations()) a.dispose()
  const removePattern = /SM_LED_(Green|Red)_Dots|SM_Keyboard|SM_Mouse|SM_CPU|SM_Printer|SM_Dustbin|SM_Desk_Drawer/i
  for (const n of [...root.listNodes()]) {
    if (removePattern.test(n.getName())) {
      n.dispose()
      continue
    }
    for (const c of [...n.listChildren()]) {
      if (removePattern.test(c.getName())) c.dispose()
    }
  }
  // Keep each boom barrier arm as its own pivoted node named BARRIER_0..BARRIER_5!
  const barrierMap = new Map()
  let bIdx = 0
  for (const n of root.listNodes()) {
    if (/SM_BoomBarrierArm/i.test(n.getName())) {
      // Find world center of the cabinet/arm hinge
      const parent = n.getParentNode()
      const m = n.getWorldMatrix()
      const hinge = [m[12], m[13], m[14]]
      barrierMap.set(n, { name: `BARRIER_${bIdx++}`, hinge, parent })
    }
  }

  const staticBatches = new Map()
  const barrierBatches = new Map()
  for (const n of root.listNodes()) {
    const mesh = n.getMesh()
    if (!mesh) continue
    // Check if inside a barrier arm
    let bNode = null
    let p = n
    while (p) {
      if (barrierMap.has(p)) {
        bNode = p
        break
      }
      p = p.getParentNode()
    }
    const mat4 = n.getWorldMatrix()
    for (const prim of mesh.listPrimitives()) {
      transformPrimitive(prim, mat4)
      if (bNode) {
        const info = barrierMap.get(bNode)
        // Compute local offset relative to the barrier hinge
        transformPrimitive(prim, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -info.hinge[0], -info.hinge[1], -info.hinge[2], 1])
        if (!barrierBatches.has(info.name)) barrierBatches.set(info.name, { hinge: info.hinge, list: [] })
        barrierBatches.get(info.name).list.push(prim)
      } else {
        const mat = prim.getMaterial()
        if (!staticBatches.has(mat)) staticBatches.set(mat, [])
        staticBatches.get(mat).push(prim)
      }
    }
  }

  for (const c of scene.listChildren()) scene.removeChild(c)
  const plazaMesh = doc.createMesh('TollPlazaStatic')
  for (const list of staticBatches.values()) {
    plazaMesh.addPrimitive(list.length === 1 ? list[0] : joinPrimitives(list))
  }
  scene.addChild(doc.createNode('TollPlazaStatic').setMesh(plazaMesh))
  for (const [bName, { hinge, list }] of barrierBatches) {
    const bm = doc.createMesh(bName)
    bm.addPrimitive(list.length === 1 ? list[0] : joinPrimitives(list))
    scene.addChild(doc.createNode(bName).setMesh(bm).setTranslation(hinge))
  }

  await doc.transform(
    prune({ keepSolidTextures: true }),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.002 }),
    dedup(),
  )
  const tc = compressWebP(doc, 2048, 86)
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 }))
  await io.write(outPath, doc)
  console.log(`  done: ${triCount(doc)} tris, ${barrierBatches.size} barriers, ${tc} textures, ${fileSize(outPath)}`)
}

// ------------------------------------------------------------
// 3. GAS STATION (center around actual forecourt pad, drop stray 174m slab)
// ------------------------------------------------------------
async function buildGasStation(outPath) {
  console.log(`\n[Gas Station] -> ${outPath}`)
  const doc = await io.read(dir + 'gas_station_5.glb')
  const root = doc.getRoot()
  const scene = root.listScenes()[0]

  // Drop Rectangle001 (huge 174x171m stray slab) and Rectangle129 (huge 75x75m surrounding backdrop wall).
  // Keep Layer:002 (station building, canopy, pumps, forecourt pad 41x46m), Layer:002.001 (pylon sign), Text*.
  const cx = 68.2, cz = -27.2
  const batches = new Map()
  for (const n of root.listNodes()) {
    const mesh = n.getMesh()
    if (!mesh) continue
    const nm = n.getName()
    if (nm.startsWith('Rectangle001') || nm.startsWith('Rectangle129')) continue
    const mat4 = n.getWorldMatrix()
    for (const prim of mesh.listPrimitives()) {
      transformPrimitive(prim, mat4)
      // Re-center horizontally at (0, 0, 0), bottom at y = 0
      transformPrimitive(prim, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -cx, 0, -cz, 1])
      const mat = prim.getMaterial()
      if (!batches.has(mat)) batches.set(mat, [])
      batches.get(mat).push(prim)
    }
  }

  for (const c of scene.listChildren()) scene.removeChild(c)
  const stationMesh = doc.createMesh('GasStation')
  for (const list of batches.values()) {
    stationMesh.addPrimitive(list.length === 1 ? list[0] : joinPrimitives(list))
  }
  scene.addChild(doc.createNode('GasStation').setMesh(stationMesh))

  await doc.transform(
    prune({ keepSolidTextures: true }),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.22, error: 0.0025 }),
    dedup(),
  )
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 }))
  await io.write(outPath, doc)
  console.log(`  done: ${triCount(doc)} tris, ${root.listMaterials().length} mats, ${fileSize(outPath)}`)
}

const only = process.argv[3]
if (!only || only === 'defender') {
  await buildDefender('public/car/defender.glb', 0.62, 0.00045, 2048, 90)
  await buildDefender('public/car/defender-mobile.glb', 0.26, 0.0014, 1024, 82)
}
if (!only || only === 'toll') {
  await buildTollPlaza('public/models/toll_plaza.glb')
}
if (!only || only === 'gas') {
  await buildGasStation('public/models/gas_station.glb')
}
