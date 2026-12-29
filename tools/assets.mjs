// One-time offline preparation of selected Poly Haven CC0 materials.
import fs from 'node:fs/promises'
import sharp from 'sharp'
async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Velocity Alpine Elite asset preparation' } })
  if (!r.ok) throw Error(r.status + ' ' + url)
  return r
}
for (const [asset, types] of Object.entries({
  asphalt_02: ['Diffuse', 'nor_gl', 'arm', 'Displacement'],
  aerial_rocks_02: ['Diffuse', 'nor_gl'],
  grass_path_2: ['Diffuse'],
  snow_02: ['Diffuse'],
  kloppenheim_06_puresky: ['hdri'],
})) {
  if (process.argv[2] && asset !== process.argv[2]) continue
  try {
    const metadata = await (await get('https://api.polyhaven.com/files/' + asset)).json()
    for (const type of types) {
      const hdri = type === 'hdri',
        name = 'public/' + asset + '_' + type
      const k = type === 'Diffuse' && asset === 'asphalt_02' ? '4k' : '1k'
      const file = metadata[type][k][hdri ? 'hdr' : 'jpg']
      const raw = Buffer.from(await (await get(file.url)).arrayBuffer())
      if (raw.length !== file.size) throw Error('incomplete')
      if (hdri) await fs.writeFile(name + '.hdr', raw)
      else {
        if (k === '4k')
          await sharp(raw)
            .webp({ quality: 86 })
            .toFile(name + '_4k.webp')
        await sharp(raw)
          .resize(1024)
          .webp({ quality: 87 })
          .toFile(name + '.webp')
        await sharp(raw)
          .resize(384)
          .webp({ quality: 80 })
          .toFile(name + '_s.webp')
      }
      console.log(asset, type, raw.length)
    }
  } catch (e) {
    console.error(asset, e.message)
  }
}
