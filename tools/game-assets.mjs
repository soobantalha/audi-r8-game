// Group the processed meshes into runtime resource banks. Keep editable GLB
// files in the owner's workspace and out of the generated static directory.
import { readFileSync, writeFileSync, cpSync, mkdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
const banks = {
  shared: ['car/r8.glb', 'car/tourer.glb'],
  touring: ['car/defender.glb', 'models/gas_station.glb'],
  compact: ['car/defender-mobile.glb', 'models/gas_station-drive.glb'],
}
export function gameAssets() {
  return {
    name: 'aurevolt-runtime-resources',
    apply: 'build',
    writeBundle(output) {
      const root = resolve('public'),
        dest = resolve(output.dir)
      const packed = new Set([...Object.values(banks).flat(),'hero-landing.jpg','hero-landing.webp',...['altis','veloce','montclair'].map(n=>'thumbs/'+n+'.png')])
      cpSync(root, dest, {
        recursive: true,
        filter: (file) => !packed.has(relative(root, file).replaceAll('\\', '/')),
      })
      mkdirSync(join(dest, 'resources'), { recursive: true })
      for (const [key, files] of Object.entries(banks)) {
        const pieces = [],
          entries = []
        let length = 0
        for (const name of files) {
          const buf = readFileSync(join(root, name))
          const n = buf.readUInt32LE(12)
          const doc = JSON.parse(buf.toString('utf8', 20, 20 + n))
          const bytes = buf.subarray(28 + n)
          if (doc.buffers[0].byteLength !== bytes.length) throw Error('Invalid buffer in ' + name)
          entries.push({ offset: length, length: bytes.length, doc })
          length += bytes.length
          pieces.push(bytes)
        }
        const metadata = Buffer.from(JSON.stringify(entries))
        const head = Buffer.alloc(4)
        head.writeUInt32LE(metadata.length)
        writeFileSync(join(dest, 'resources', key + '.bin'), Buffer.concat([head, metadata, ...pieces]))
      }
    },
  }
}
