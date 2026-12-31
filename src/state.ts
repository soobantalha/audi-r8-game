import { newID,validID } from './driver'
import { clamp, modes, locations } from './route'
export const mobile =
  matchMedia('(pointer:coarse)').matches ||
  (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 1000)
export const cameras = ['Chase', 'Close chase', 'Cockpit', 'Hood', 'Front', 'Cinematic', 'Drone']
export const weather = [
  'Clear',
  'Cloudy',
  'Light rain',
  'Heavy rain',
  'Thunderstorm',
  'Fog',
  'Light snow',
  'Heavy snow',
  'Blizzard',
  'Windy',
  'Morning mist',
]
export const levels = [
  'Battery Saver',
  'Mobile Performance',
  'Mobile Medium',
  'Mobile High',
  'Mobile Ultra',
  'Low',
  'Medium',
  'High',
  'Very High',
  'Ultra',
  'Cinematic',
  'Mobile Cinematic',
]
export const bindings = {
  gas: 'KeyW',
  brake: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  hand: 'Space',
  boost: 'ShiftLeft',
  camera: 'KeyC',
  reset: 'KeyR',
  lights: 'KeyF',
  leftSignal: 'KeyQ',
  rightSignal: 'KeyE',
  map: 'KeyM',
  pause: 'KeyP',
  photo: 'KeyT',
  up: 'KeyX',
  down: 'KeyZ',
  horn: 'KeyH',
}
export const stock = {
  model: 2,
  paint: '#8e897f',
  finish: 0,
  wheels: 0,
  rims: '#43474a',
  leather: '#783c29',
  tint: 0.42,
  brakes: '#ff2720',
  plate: 'AURÉVOLT',
  led: '#e2f7ff',
}
export const modelPaint=['#aa1426','#235777','#797267']
export const factory=(model:number)=>({...stock,model,paint:modelPaint[model]})
const defaults = {
  designs:{coupe:factory(0),altis:factory(1),montclair:factory(2)},
  version: 2,
  geography: 3,
  setup: false,
  playerId: '',
  album: '',
  prefCat: 'all',
  prefStyle: 'cruise',
  name: 'Driver 01',
  lang: 0,
  quality: mobile
    ? navigator.hardwareConcurrency < 6
      ? 1
      : navigator.hardwareConcurrency >= 8 &&
          ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 6) >= 6
        ? 3
        : 2
    : navigator.hardwareConcurrency >= 12 &&
        ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) >= 16
      ? 7
      : 6,
  camera: 0,
  control: 0,
  steering: 1,
  smoothing: 9,
  deadzone: 0.14,
  abs: true,
  tc: true,
  esc: true,
  manual: false,
  mph: false,
  hud: true,
  shake: true,
  contrast: false,
  scale: 1,
  master: 0.75,
  music: 0.4,
  engine: 0.62,
  environment: 0.55,
  ui: 0.4,
  muted: false,
  fps: 0,
  res: 1,
  adaptive: true,
  shadows: true,
  traffic: true,
  density: 0.45,
  cycle: true,
  dynamic: false,
  weather: 0,
  hour: 16.5,
  car: { ...stock },
  keys: { ...bindings },
  xp: 0,
  distance: 0,
  high: 0,
  wins: 0,
  photos: 0,
  discovered: [] as number[],
  best: Array(modes.length).fill(0) as number[],
  achieved: [] as number[],
  completed: [] as number[],
  run: { valid: false, s: 0, d: 1.85, angle: 0, mode: 0, time: 0, gate: 0, penalty: 0 },
}
export type Data = typeof defaults
const key = 'aurevolt-drive'
function validate<T extends object>(target: T, value: any): T {
  if (!value || typeof value !== 'object') throw Error('Not a save file')
  for (const k in target) {
    const def = target[k],
      v = value[k]
    if (typeof def !== typeof v || v == null) continue
    if (Array.isArray(def)) {
      if (Array.isArray(v) && v.length <= 100 && v.every((n) => Number.isFinite(n) && n >= 0))
        target[k] = v as typeof def
    } else if (typeof def === 'object') validate(def as object, v)
    else if ((typeof v === 'string' && v.length < 40) || typeof v === 'boolean' || Number.isFinite(v))
      target[k] = v
  }
  return target
}
export function parse(raw: string) {
  const obj = JSON.parse(raw)
  if (![1, 2].includes(obj?.version)) throw Error('Unsupported save')
  const v = validate(structuredClone(defaults), obj)
  v.version = 2
  if(!validID(v.playerId)){v.playerId=newID();v.album='alpine-photos'}
  if(v.album!=='alpine-photos')v.album=''
  if (v.car.plate === String.fromCharCode(86, 69, 76, 79, 67, 73, 84, 89)) v.car.plate = stock.plate
  for (const k of ['camera', 'quality', 'weather', 'lang', 'control', 'fps'] as const) {
    const max = { camera: 6, quality: 11, weather: 10, lang: 1, control: 2, fps: 3 }[k]
    v[k] = Math.round(clamp(v[k], 0, max))
  }
  for (const k of ['ui', 'master', 'environment', 'engine', 'music', 'deadzone', 'density'] as const)
    v[k] = clamp(v[k])
  v.scale = clamp(v.scale, 0.8, 1.2)
  v.res = clamp(v.res, 0.5, 1.35)
  v.hour = clamp(v.hour, 0, 24)
  v.smoothing = clamp(v.smoothing, 3, 20)
  v.steering = clamp(v.steering, 0.4, 1.6)
  for (const k of ['paint', 'rims', 'leather', 'brakes', 'led'] as const)
    if (!/^#[0-9a-f]{6}$/i.test(v.car[k])) v.car[k] = stock[k]
  // Retired destination modes resume at the same spot in the shared world.
  if ([7, 8, 9].includes(v.run.mode)) {
    Object.assign(v.run, { mode: 0, gate: 0, penalty: 0, time: 0 })
  }
  v.completed = v.completed.filter((i) => Number.isInteger(i) && modes[i]?.end)
  v.achieved = v.achieved.filter((i) => i < 6)
  if (
    !Number.isInteger(v.run.mode) ||
    !modes[v.run.mode] ||
    Math.abs(v.run.s) > 1e7 ||
    Math.abs(v.run.d) > 320 ||
    Math.abs(v.run.angle) > 10 ||
    !Number.isInteger(v.run.gate) ||
    v.run.gate < 0 ||
    v.run.gate > 6
  )
    v.run = structuredClone(defaults.run)
  v.car.tint = clamp(v.car.tint, 0.12, 0.94)
  v.car.wheels = Math.round(clamp(v.car.wheels))
  v.car.finish = Math.round(clamp(v.car.finish, 0, 3))
  v.car.model = Math.round(clamp(v.car.model, 0, 2))
  for (const [model,c] of Object.values(v.designs).entries()){
    c.model=model
    for (const k of ['paint','rims','leather','brakes','led'] as const)if(!/^#[0-9a-f]{6}$/i.test(c[k]))c[k]=factory(model)[k]
    c.tint=clamp(c.tint,.12,.94)
    c.wheels=Math.round(clamp(c.wheels))
    c.finish=Math.round(clamp(c.finish,0,3))
    c.plate=c.plate.slice(0,9)
  }
  if (!obj.geography) {
    const added = new Set([4674, 9060, 15200, 15680, 18532, 20268, 26890, 31114])
    const previous = locations.map(([s], i) => ({ s, i })).filter((p) => !added.has(p.s))
    v.discovered = v.discovered.map((i) => previous[i]?.i ?? -1)
  }
  v.geography = 3
  v.discovered = v.discovered.filter((i) => Number.isInteger(i) && locations[i])
  v.best = modes.map((_, i) => v.best[i] || 0)
  return v
}
function load() {
  for (const id of [key, key + '-backup', ['alpine', 'elite'].join('-')])
    try {
      return parse(localStorage.getItem(id) || '')
    } catch {}
  return structuredClone(defaults)
}
export const data = load()
if(!validID(data.playerId)) data.playerId=newID()
if(data.setup) save()
export function chooseModel(index:number) {
  if(index===data.car.model||![0,1,2].includes(index))return
  const cars=Object.values(data.designs)
  Object.assign(cars[data.car.model],data.car)
  data.car={...cars[index]}
}
export const level = () => 1 + Math.floor(data.xp / 300)
export const touch = () => data.control === 1 || (data.control === 0 && mobile)
export function save() {
  try {
    const value = JSON.stringify(data)
    localStorage.setItem(key, value)
    localStorage.setItem(key + '-backup', value)
    return true
  } catch {
    return false
  }
}
// Each local driver keeps a complete save. Store only inactive slots here.
const slotsKey=key+'-drivers'
function slots():Data[]{
  try {
    const raw=JSON.parse(localStorage.getItem(slotsKey)||'[]')
    return raw.map((p:unknown)=>parse(JSON.stringify(p))).filter((p:Data)=>p.setup && p.playerId!==data.playerId)
  } catch{return []}
}
export function profiles(){return data.setup?[structuredClone(data),...slots()]:slots()}
export function selectProfile(profile:Data) {
  const list=profiles().filter(p=>p.playerId!==profile.playerId)
  try{
    localStorage.setItem(slotsKey,JSON.stringify(list))
    localStorage.removeItem('av-share-v2')
    localStorage.removeItem('av-outbox-v2')
  }catch{return}
  Object.assign(data,profile)
  save()
}
export function newProfile(){
  selectProfile({...structuredClone(defaults),playerId:newID()})
}
export function restore() {
  Object.assign(data, structuredClone(defaults),{playerId:newID()})
  save()
}
export function download(url: string, name: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
export function exportData() {
  download(
    URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })),
    'aurevolt-drive-save.json',
  )
}
function openPhotos() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(data.album || ('av-photos-'+data.playerId),1)
    req.onupgradeneeded = () => req.result.createObjectStore('photos', { autoIncrement: true })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function gallery(action: 'read' | 'add' | 'clear', file?: Blob) {
  const db = await openPhotos()
  return new Promise<Blob[]>((resolve, reject) => {
    const store = db.transaction('photos', 'readwrite').objectStore('photos')
    const req = action === 'read' ? store.getAll() : action === 'clear' ? store.clear() : store.add(file)
    req.onsuccess = () => resolve(action === 'read' ? (req.result as Blob[]) : [])
    req.onerror = () => reject(req.error)
    db.close()
  })
}
export function preset() {
  const rank = Math.min(mobile?4:6,[0, 1, 2, 3, 4, 1, 2, 3, 4, 5, 6, 5][data.quality])
  return {
    rank,
    ratio: [0.68, 0.86, 1, 1.23, 1.47, 1.65, 1.8][rank],
    radius: mobile ? 2 : [2, 2, 3, 3, 4, 4, 4][rank],
    fps: [data.quality === 0 ? 24 : mobile && rank < 3 ? 30 : 60, 30, 45, 60][data.fps],
    trees: mobile ? [0.17,.22,.33,.47,.60][rank] : [0.22, 0.38, 0.55, 0.72, 0.86, 0.95, 1][rank],
  }
}
