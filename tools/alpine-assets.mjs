// Offline asset preparation. See public/ALPINE-CREDITS.txt for provenance.
import sharp from 'sharp'
import fs from 'node:fs/promises'
const get = async (url) => {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'Aurevolt Drive offline texture preparation' },
  })
  if (!r.ok) throw Error(r.status + ' ' + url)
  return r
}
await fs.mkdir('.qa', { recursive: true })
async function preparePanorama(raw) {
  for (const [size, suffix] of [
    [6800, ''],
    [3584, '_s'],
  ])
    await sharp(raw)
      .extract({ left: 477, top: 0, width: 7146, height: 901 })
      .resize(size)
      .webp({ quality: 94 })
      .toFile('public/gornergrat' + suffix + '.webp')
}
for (const asset of process.argv.slice(2)) {
  if (asset === 'brienz' || asset === 'lake-local') {
    const input =
      asset === 'lake-local'
        ? '.qa/brienz.jpg'
        : Buffer.from(
            await (
              await get('https://upload.wikimedia.org/wikipedia/commons/b/be/Panorama_of_Brienzersee.jpg')
            ).arrayBuffer(),
          )
    await sharp(input)
      .extract({ left: 2410, top: 388, width: 3300, height: 1100 })
      .webp({ quality: 94 })
      .toFile('public/brienz.webp')
    continue
  }
  if (asset === 'panorama-8k') {
    // Retain the source horizon at native density, including additional peaks to the east.
    await sharp('.qa/gornergrat.jpg').extract({left:0, top:0, width:8192, height:901})
      .webp({quality:96}).toFile('public/gornergrat_8k.webp')
    continue
  }
  if (asset === 'local') {
    await preparePanorama('.qa/gornergrat.jpg')
    continue
  }
  try {
    if (asset === 'gornergrat') {
      const url =
        'https://upload.wikimedia.org/wikipedia/commons/d/d8/Gornergrat_-_360%C2%B0-Panorama.JPG'
      const raw = Buffer.from(await (await get(url)).arrayBuffer())
      await fs.writeFile('.qa/' + asset + '.jpg', raw)
      await preparePanorama(raw)
      await sharp(raw)
        .resize(1700)
        .jpeg({ quality: 92 })
        .toFile('.qa/' + asset + '-thumb.jpg')
      continue
    }
    const meta = await (await get('https://api.polyhaven.com/files/' + asset)).json()
    for (const type of ['Diffuse', 'nor_gl']) {
      const file = meta[type][type === 'Diffuse' ? '2k' : '1k'].jpg
      const raw = Buffer.from(await (await get(file.url)).arrayBuffer())
      if (raw.length !== file.size) throw Error('Incomplete download')
      const key = 'public/' + asset + '_' + type
      await sharp(raw)
        .webp({ quality: 90 })
        .toFile(key + '.webp')
      await sharp(raw)
        .resize(512)
        .webp({ quality: 86 })
        .toFile(key + '_s.webp')
      if (type === 'Diffuse')
        await sharp(raw)
          .resize(320)
          .jpeg()
          .toFile('.qa/' + asset + '.jpg')
      console.log(asset, type, raw.length)
    }
  } catch (e) {
    console.error(asset, e.message, e.cause?.code)
  }
}
