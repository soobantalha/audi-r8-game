import fs from 'node:fs/promises'
import sharp from 'sharp'
import { NodeIO } from '@gltf-transform/core'
import { MeshoptSimplifier } from 'meshoptimizer'

const get = async (url) => {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'Velocity Alpine Elite offline asset preparation' },
  })
  if (!r.ok) throw Error(r.status + ' ' + url)
  return r
}
await fs.mkdir('.qa/nature/textures', { recursive: true })
const dir = '.qa/nature/'
if (!process.argv.includes('--local'))
  for (const name of ['fir_tree_01', 'rock_07']) {
    const data = await (await get('https://api.polyhaven.com/files/' + name)).json()
    if (name === 'fir_tree_01') {
      for (const m of ['twig_diff', 'twig_alpha', 'bark_diff']) {
        const choices = data[m]['1k']
        const file = choices.png || choices.jpg
        if (!file) {
          console.log(m, Object.keys(choices))
          continue
        }
        const raw = Buffer.from(await (await get(file.url)).arrayBuffer())
        await fs.writeFile(dir + m + '.img', raw)
        await sharp(raw)
          .resize(440)
          .jpeg()
          .toFile('.qa/' + m + '.jpg')
      }
      continue
    }
    const meta = data.gltf['1k'].gltf,
      gl = await (await get(meta.url)).json()
    console.log(
      name,
      gl.nodes.map((n) => n.name),
      gl.meshes.map((m) => m.name),
    )
    await fs.writeFile(dir + name + '.gltf', JSON.stringify(gl))
    for (const [path, info] of Object.entries(meta.include)) {
      if (!/^(textures\/)?\w+\.(bin|jpg)$/.test(path)) throw Error('bad file name')
      const raw = Buffer.from(await (await get(info.url)).arrayBuffer())
      if (raw.length !== info.size) throw Error('short download')
      await fs.writeFile(dir + path, raw)
    }
  }
const alpha = await sharp(dir + 'twig_alpha.img')
  .greyscale()
  .raw()
  .toBuffer()
const rgb = await sharp(dir + 'twig_diff.img')
  .removeAlpha()
  .raw()
  .toBuffer()
await sharp(rgb, { raw: { width: 1024, height: 1024, channels: 3 } })
  .joinChannel(alpha, { raw: { width: 1024, height: 1024, channels: 1 } })
  .webp({ quality: 91 })
  .toFile('public/twigs.webp')
await sharp(dir + 'bark_diff.img')
  .resize(512)
  .webp()
  .toFile('public/bark.webp')
const io = new NodeIO()
await MeshoptSimplifier.ready
for (const name of ['rock_07']) {
  const doc = await io.read(dir + name + '.gltf')
  const p = doc.getRoot().listMeshes()[0].listPrimitives()[0]
  const weld = new Map()
  const merged = new Uint32Array(p.getIndices().getArray()).map((i) => {
    const key = [
      ...p.getAttribute('POSITION').getElement(i, []),
      ...p.getAttribute('TEXCOORD_0').getElement(i, []),
    ]
      .map((v) => Math.round(v * 10000))
      .join('/')
    if (!weld.has(key)) weld.set(key, i)
    return weld.get(key)
  })
  const [indices] = MeshoptSimplifier.simplify(
    merged,
    p.getAttribute('POSITION').getArray(),
    3,
    1200,
    0.16,
    ['Prune'],
  )
  const [map, count] = MeshoptSimplifier.compactMesh(indices)
  console.log(name, indices.length / 3, 'triangles', count, 'points')
  for (const a of p.listAttributes()) {
    const array = a.getArray(),
      k = a.getElementSize(),
      out = new Float32Array(count * k)
    for (let j = 0; j < array.length / k; j++)
      if (map[j] < count) out.set(array.subarray(j * k, j * k + k), map[j] * k)
    a.setArray(out)
  }
  p.getIndices().setArray(new Uint16Array(indices))
  for (const t of doc.getRoot().listTextures()) {
    t.setImage(
      await sharp(t.getImage())
        .resize(t.getURI().includes('arm') ? 256 : 768)
        .jpeg({ quality: 87 })
        .toBuffer(),
    )
  }
  await io.write('public/' + name + '.glb', doc)
}
