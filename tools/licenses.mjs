import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
const sources = process.argv[2] || join(homedir(), 'Downloads')
const edits = [
  [
    'toyota_fortuner_2021.glb',
    'Altis',
    'Reduced mesh detail, compressed textures, fitted wheel pivots, paint and badges.',
  ],
  [
    'indian_highway_toll_plaza__3d_environment.glb',
    'Péage de la Rivière',
    'Optimised geometry, removed original road and signs, realigned the booths, animated barriers and added new lane signs.',
  ],
  [
    'land_rover_defender_130_outbound_custom_2024.glb',
    'Montclair 130',
    'Optimised geometry and textures, rigged wheels, adjusted paint, lights and badges.',
  ],
  [
    'gas_station_5.glb',
    'Aurévolt Fuel',
    'Scaled, compressed and fitted to roadside forecourts with new fascia.',
  ],
]
const notes = []
const models = edits.map(([file, name, change]) => {
  const b = readFileSync(join(sources, file))
  const a = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))).asset.extras
  const [, author, profile] = a.author.match(/^(.+) \((https:\/\/sketchfab\.com\/[^)]+)\)$/)
  const [, label, terms] = a.license.match(/^(.+) \((https?:\/\/[^)]+)\)$/)
  notes.push([a.title, a.author, a.source, a.license, change].join('\n'))
  return {
    name,
    title: a.title,
    author,
    profile,
    source: a.source,
    label,
    terms: terms.replace('http:', 'https:'),
    change,
  }
})
writeFileSync('public/model-credits.json', JSON.stringify(models, null, 2) + '\n')
const credits = readFileSync('public/ALPINE-CREDITS.txt', 'utf8')
  .replaceAll('\r', '')
  .split('\nSketchfab models\n')[0]
writeFileSync(
  'public/ALPINE-CREDITS.txt',
  credits.trimEnd() +
    '\n\nSketchfab models\n\n' +
    notes.join('\n\n') +
    '\n\nVéloce V10 and derived traffic mesh\nSupplied KeyShot R8 OBJ. Creator and redistribution rights unverified. Converted to GLB with revised materials, badges and wheel rig.\n',
)
writeFileSync(
  'public/software-notices.txt',
  [
    'three',
    'meshoptimizer',
    'lucide',
    '@fontsource-variable/inter',
    '@fontsource/barlow-condensed',
    'react',
    'react-dom',
    'scheduler',
  ]
    .map((lib) => {
      const folder = join('node_modules', lib)
      const license = readdirSync(folder).find((s) => /^license(\.md)?$/i.test(s))
      return lib + '\n\n' + readFileSync(join(folder, license), 'utf8')
    })
    .join('\n\n-----------------------\n\n'),
)
