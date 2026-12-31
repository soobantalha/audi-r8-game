// Read the shipped GLBs without modifying them. Record the actual accessor
// ranges and decoded image dimensions, including repeating UV coordinates.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
await MeshoptDecoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const profile = {}
for (const name of [
  'car/fortuner',
  'car/fortuner-mobile',
  'car/fortuner-traffic',
  'car/fortuner-mobile-drive',
  'car/tourer',
  'car/tourer-far',
  'car/utility-far',
  'models/gas_station-drive',
  'models/toll_plaza-drive',
  'rock_07',
  'car/defender',
  'car/defender-mobile',
  'models/toll_plaza',
  'models/gas_station',
  'car/r8',
]) {
  const root = (await io.read('public/' + name + '.glb')).getRoot()
  const slot = (profile[name] = {
    triangles: 0,
    normals: 0,
    shortNormals: 0,
    uvRange: [Infinity, -Infinity],
    materials: [],
    images: [],
    pivots: {},
  })
  const a = []
  for (const t of root.listTextures()) {
    const m = await sharp(Buffer.from(t.getImage())).metadata()
    slot.images.push({ name: t.getName(), width: m.width, height: m.height, format: m.format })
  }
  for (const mat of root.listMaterials())
    slot.materials.push({
      name: mat.getName(),
      roughness: mat.getRoughnessFactor(),
      metallic: mat.getMetallicFactor(),
      alpha: mat.getAlphaMode(),
      colorMap: !!mat.getBaseColorTexture(),
      normalMap: !!mat.getNormalTexture(),
    })
  for (const n of root.listNodes()) {
    if (n.getName().startsWith('WHEEL_')) slot.pivots[n.getName()] = n.getWorldTranslation()
    for (const prim of n.getMesh()?.listPrimitives() ?? []) {
      const count = prim.getAttribute('POSITION').getCount()
      const normal = prim.getAttribute('NORMAL'),
        uv = prim.getAttribute('TEXCOORD_0')
      if (prim.getMaterial()?.getBaseColorTexture()) assert.ok(uv, 'missing UVs in ' + name)
      slot.triangles += (prim.getIndices()?.getCount() ?? count) / 3
      if (normal) {
        assert.equal(normal.getCount(), count)
        for (let i = 0; i < count; i++) {
          normal.getElement(i, a)
          const r = Math.hypot(a[0], a[1], a[2])
          assert.ok(Number.isFinite(r))
          slot.normals++
          if (r < 0.97) slot.shortNormals++
        }
      }
      if (uv) {
        assert.equal(uv.getCount(), count)
        for (let j = 0; j < count; j++)
          for (const v of uv.getElement(j, [])) {
            assert.ok(Number.isFinite(v))
            slot.uvRange[0] = Math.min(slot.uvRange[0], v)
            slot.uvRange[1] = Math.max(slot.uvRange[1], v)
          }
      }
    }
  }
  if (name.startsWith('car/fortuner')) {
    if (!name.includes('traffic'))
      for (const group of ['STEER_HR', 'ARROW_RPM', 'ARROW_SPEED'])
        assert.ok(root.listNodes().some((n) => n.getName() === group))
    assert.equal(slot.images.length, name.endsWith("-traffic")?8:12)
    assert.equal(slot.materials.length, name.endsWith("-traffic")?26:40)
    assert.equal(Object.keys(slot.pivots).length, 4)
    for (const [, y, z] of Object.values(slot.pivots)) {
      assert.ok(Math.abs(y - 0.366) < 0.02)
      assert.ok(Math.abs(Math.abs(z + 0.23) - 1.347) < 0.011)
    }
  }
  console.log(
    name,
    slot.triangles,
    'triangles',
    slot.images.length,
    'images',
    slot.shortNormals,
    'short normals out of',
    slot.normals,
  )
}
for (const asset of ['gravel_road', 'forest_floor'])
  for (const map of ['Diffuse', 'nor_gl', 'arm'])
    for (const [suffix, size] of [
      ['_s', 512],
      ['', 2048],
      ['_4k', 4096],
    ]) {
      const f = asset + '_' + map + suffix + '.webp'
      const m = await sharp('public/' + f).metadata()
      assert.equal(m.width, size)
      assert.equal(m.height, size)
      profile[f] = { width: m.width, height: m.height, channels: m.channels }
    }
await mkdir('.qa', { recursive: true })
await writeFile('.qa/asset-inspection.json', JSON.stringify(profile, null, 2))
