import sharp from 'sharp'
import { encodeToKTX2 } from 'ktx2-encoder'
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
await mkdir('public/basis', { recursive: true })
for (const path of ['basis_transcoder.wasm', 'basis_transcoder.js', 'README.md'])
  await copyFile('node_modules/three/examples/jsm/libs/basis/' + path, 'public/basis/' + path)
for (const name of ['pine', 'asphalt_02_Diffuse', 'grass_path_2_Diffuse', 'aerial_rocks_02_Diffuse']) {
  const bytes = await encodeToKTX2(await readFile('public/' + name + '.webp'), {
    imageDecoder: async (input) => {
      const { data, info } = await sharp(input)
        .flip()
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      return { data: new Uint8Array(data), width: info.width, height: info.height }
    },
    isUASTC: name === 'pine',
    needSupercompression: name === 'pine',
    qualityLevel: 170,
    compressionLevel: 2,
    generateMipmap: true,
    isPerceptual: true,
    isSetKTX2SRGBTransferFunc: true,
  })
  await writeFile('public/' + name + '.ktx2', bytes)
  console.log(name, bytes.byteLength)
}
