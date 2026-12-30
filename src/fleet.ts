import type { Driver } from './traffic'
import * as T from 'three'
import { mat, box } from './car'

export type AgentKind = 'car' | 'suv' | 'van' | 'truck' | 'bus' | 'moto'
export type TrafficData = Driver & {
  s: number
  dir: number
  started: boolean
  speed: number
  kind: AgentKind
  length: number
  pace: number
  head: T.MeshBasicMaterial
  tail: T.MeshBasicMaterial
  ind: T.MeshBasicMaterial
}

const quad = new T.PlaneGeometry(1, 1)
const wheelGeo = new T.CylinderGeometry(0.52, 0.52, 0.36, 14).rotateZ(Math.PI / 2)
const bikeWheel = new T.CylinderGeometry(0.32, 0.32, 0.14, 14).rotateZ(Math.PI / 2)
const helmetGeo = new T.SphereGeometry(0.19, 12, 10)

function lamp(
  group: T.Group,
  material: T.Material,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  forward: boolean,
) {
  const m = new T.Mesh(quad, material)
  m.scale.set(w, h, 1)
  m.position.set(x, y, z)
  if (forward) m.rotation.y = Math.PI
  group.add(m)
}

function wheel(
  group: T.Group,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  geometry = wheelGeo,
) {
  const m = new T.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.castShadow = true
  group.add(m)
}

// Builds the mixed traffic fleet: cars, SUVs and vans from the game's tourer
// model, plus block-built trucks, coaches and motorcycles. Every vehicle gets
// its own emissive head, tail and indicator lamps.
export function buildTraffic(tourer: T.Object3D, fortuner?: T.Object3D | null) {
  const agents: T.Group[] = []
  const palette = ['#8c2f24', '#2f5973', '#d9d8d2', '#23272c', '#c9a43a', '#41684a', '#7c8791', '#5a3a6b']
  const glass = mat('#16232e', 0.5, 0.1)
  const rubber = mat('#121518', 0.02, 0.86)
  const steel = mat('#8e959b', 0.72, 0.35)
  const jacket = mat('#1c2026', 0.05, 0.7)
  const helmet = mat('#e9e7e1', 0.2, 0.35)
  const skin = mat('#b98c6c', 0.02, 0.7)
  const cache = new Map<string, T.MeshStandardMaterial>()
  const paint = (color: string) => {
    let m = cache.get(color)
    if (!m) {
      m = mat(color, 0.45, 0.34)
      cache.set(color, m)
    }
    return m
  }
  const kinds: AgentKind[] = [
    'car',
    'suv',
    'truck',
    'car',
    'van',
    'bus',
    'moto',
    'car',
    'suv',
    'truck',
    'car',
    'van',
    'bus',
    'moto',
    'car',
    'suv',
    'truck',
    'car',
    'van',
    'bus',
    'car',
    'suv',
  ]
  kinds.forEach((kind, i) => {
    const g = new T.Group()
    const color = palette[i % palette.length]
    const head = new T.MeshBasicMaterial({ color: '#fff2cc', toneMapped: false })
    const tail = new T.MeshBasicMaterial({ color: '#4a0808', toneMapped: false })
    const ind = new T.MeshBasicMaterial({ color: '#ff8a00', toneMapped: false })
    let half = 2.3
    if (kind === 'car' || kind === 'suv' || kind === 'van') {
      if (kind === 'suv' && fortuner) {
        // Real Toyota Fortuner model for SUV traffic. Its source faces +Z.
        const holder = new T.Group()
        holder.rotation.y = Math.PI
        holder.position.set(0, -0.01, -0.25)
        const model = fortuner.clone(true)
        model.traverse((o) => {
          if (!(o instanceof T.Mesh)) return
          o.castShadow = o.receiveShadow = true
          const m = o.material as T.MeshStandardMaterial
          if (m.name === 'body' || m.name === 'carpaint') o.material = paint(color)
          else if (m.name === 'windows_glass') o.material = glass
          else m.side = T.DoubleSide
        })
        holder.add(model)
        g.add(holder)
      } else {
        const model = tourer.clone()
        const s = kind === 'car' ? [1, 1, 1] : kind === 'suv' ? [1.06, 1.22, 1.04] : [1.07, 1.4, 1.16]
        model.scale.set(s[0], s[1], s[2])
        model.traverse((o) => {
          if (!(o instanceof T.Mesh)) return
          o.castShadow = o.receiveShadow = true
          const m = o.material as T.MeshStandardMaterial
          if (m.name === 'body') o.material = paint(color)
        })
        g.add(model)
      }
      half = kind === 'car' ? 2.3 : kind === 'suv' ? 2.42 : 2.68
      const yH = kind === 'car' ? 0.6 : kind === 'suv' ? 0.9 : 0.84,
        yT = kind === 'car' ? 0.76 : kind === 'suv' ? 1.08 : 0.98
      for (const side of [-1, 1]) {
        lamp(g, head, 0.42, 0.14, side * 0.62, yH, -(half - 0.02), true)
        lamp(g, tail, 0.46, 0.12, side * 0.58, yT, half - 0.02, false)
        lamp(g, ind, 0.15, 0.1, side * 0.8, yT - 0.12, half + 0.005, false)
        lamp(g, ind, 0.14, 0.09, side * 0.8, yH + 0.08, -(half + 0.005), true)
      }
    } else if (kind === 'truck') {
      half = 5.1
      box(g, paint(color), 2.44, 2.55, 2.4, 0, 1.68, -3.78).castShadow = true
      box(g, glass, 2.1, 0.82, 0.08, 0, 2.28, -4.99)
      box(g, steel, 2.5, 0.3, 10.0, 0, 0.86, 0)
      box(g, paint(i % 4 ? '#d8d6cf' : '#aeb6bd'), 2.5, 2.95, 7.5, 0, 2.35, 1.35).castShadow = true
      for (const z of [-4.4, -2.9, 2.4, 3.9])
        for (const side of [-1, 1]) wheel(g, rubber, side * 1.14, 0.52, z)
      for (const side of [-1, 1]) {
        lamp(g, head, 0.46, 0.17, side * 0.78, 1.02, -4.99, true)
        lamp(g, tail, 0.4, 0.16, side * 0.92, 1.05, 5.11, false)
        lamp(g, ind, 0.16, 0.1, side * 1.08, 0.8, 5.115, false)
      }
    } else if (kind === 'bus') {
      half = 5.45
      box(g, paint(color), 2.56, 2.9, 10.6, 0, 1.95, 0).castShadow = true
      box(g, glass, 2.6, 0.95, 9.0, 0, 2.55, 0.2)
      box(g, paint('#d9d8d2'), 2.6, 0.28, 10.6, 0, 3.5, 0)
      box(g, steel, 2.4, 0.35, 10.2, 0, 0.78, 0)
      for (const z of [-3.6, 3.4]) for (const side of [-1, 1]) wheel(g, rubber, side * 1.2, 0.5, z)
      box(g, glass, 2.2, 1.15, 0.08, 0, 2.35, -5.32)
      for (const side of [-1, 1]) {
        lamp(g, head, 0.5, 0.17, side * 0.82, 1.0, -5.32, true)
        lamp(g, tail, 0.44, 0.16, side * 0.96, 1.12, 5.31, false)
        lamp(g, ind, 0.16, 0.1, side * 1.12, 0.86, 5.315, false)
      }
    } else {
      half = 1.12
      const b = paint(color)
      wheel(g, rubber, 0, 0.32, -0.74, bikeWheel)
      wheel(g, rubber, 0, 0.32, 0.74, bikeWheel)
      box(g, b, 0.42, 0.5, 1.35, 0, 0.86, 0).castShadow = true
      box(g, glass, 0.34, 0.34, 0.06, 0, 1.16, -0.68)
      box(g, jacket, 0.46, 0.72, 0.42, 0, 1.4, 0.18).castShadow = true
      box(g, skin, 0.3, 0.16, 0.14, 0, 1.08, -0.32)
      const helm = new T.Mesh(helmetGeo, helmet)
      helm.position.set(0, 1.92, 0.12)
      helm.castShadow = true
      g.add(helm)
      lamp(g, head, 0.2, 0.16, 0, 0.98, -1.07, true)
      lamp(g, tail, 0.18, 0.1, 0, 0.92, 1.08, false)
      lamp(g, ind, 0.1, 0.08, 0, 0.84, 1.085, false)
    }
    const pace =
      kind === 'truck' || kind === 'bus' ? 0.76 : kind === 'moto' ? 1.08 : 0.92 + (i % 5) * 0.035
    const data: TrafficData = {
      s: 0,
      dir: i % 2 ? -1 : 1,
      started: false,
      speed: 0,
      kind,
      length: half * 2,
      pace,
      head,
      tail,
      ind,
    }
    g.userData = data
    agents.push(g)
  })
  return agents
}
