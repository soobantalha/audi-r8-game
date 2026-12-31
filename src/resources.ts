import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mobile } from './state'
const banks = {
  shared: ['car/r8.glb', 'car/tourer.glb'],
  compact: ['car/defender-mobile.glb', 'models/gas_station-drive.glb'],
  touring: ['car/defender.glb', 'models/gas_station.glb'],
} as const
type Bank = keyof typeof banks
type SceneEntry = { offset: number; length: number; doc: { buffers: { uri?: string }[] } }
const pending = new Map<Bank, Promise<{ data: ArrayBuffer; start: number; entries: SceneEntry[] }>>()
async function readBank(key: Bank) {
  const response = await fetch('./resources/' + key + '.bin')
  if (!response.ok) throw Error('Missing game data ' + key)
  const data = await response.arrayBuffer()
  const size = new DataView(data).getUint32(0, true)
  const entries: SceneEntry[] = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)))
  return { data, start: 4 + size, entries }
}
export async function loadPart(loader: GLTFLoader, kind: 'shared' | 'regional', part: 0 | 1) {
  const key = kind === 'shared' ? 'shared' : mobile ? 'compact' : 'touring'
  if (import.meta.env.DEV) return loader.loadAsync('./' + banks[key][part])
  if (!pending.has(key)) pending.set(key, readBank(key))
  const { data, start, entries } = await pending.get(key)!
  const { offset, length, doc } = entries[part]
  const url = URL.createObjectURL(new Blob([new Uint8Array(data, start + offset, length)]))
  try {
    doc.buffers[0].uri = url
    return await loader.parseAsync(JSON.stringify(doc), '')
  } finally {
    URL.revokeObjectURL(url)
    if (entries.every((entry) => entry.doc.buffers[0].uri)) pending.delete(key)
  }
}
