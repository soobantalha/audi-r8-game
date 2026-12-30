// Convert embedded GLB textures to resized WebP in a separate process.
// Usage: node tools/webp-glb.mjs <file.glb> <maxWidth> <maxHeight> <quality>
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

const [file, w = '1024', h = '1024', q = '80'] = process.argv.slice(2)
if (!file) throw Error('Pass a GLB path')
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(file)
let ok = 0
for (const t of doc.getRoot().listTextures()) {
  try {
    const mime = t.getMimeType()
    if (mime === 'image/webp' && t.getSize()?.[0] <= Number(w)) continue
    const out = await sharp(Buffer.from(t.getImage()))
      .resize(Number(w), Number(h), { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: Number(q) })
      .toBuffer()
    t.setImage(new Uint8Array(out)).setMimeType('image/webp')
    ok++
  } catch (e) {
    console.log('texture kept:', e.message)
  }
}
await io.write(file, doc)
console.log(file, 'converted', ok, 'textures')
