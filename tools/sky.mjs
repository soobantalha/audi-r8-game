import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
import sharp from 'sharp'
const get = async (url) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'Aurevolt Drive asset preparation' } })
  if (!r.ok) throw Error(r.status + ' ' + url)
  return r
}
const files = await (await get('https://api.polyhaven.com/files/alkantstrand_sunset')).json()
const raw = await (await get(files.hdri['4k'].hdr.url)).arrayBuffer()
const { width, height, data } = new HDRLoader().setDataType(FloatType).parse(raw)
const rgb = new Uint8Array(width * height * 3)
for (let i = 0; i < width * height; i++)
  for (let j = 0; j < 3; j++) {
    const a = data[i * 4 + j] * 1.2
    rgb[i * 3 + j] = Math.round((a / (0.84 + a)) ** 0.45 * 255)
  }
await sharp(rgb, { raw: { width, height, channels: 3 } })
  .webp({ quality: 90 })
  .toFile('public/riviera.webp')
await sharp('public/riviera.webp').resize(860).toFile('.qa/riviera.jpg')
