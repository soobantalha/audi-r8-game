import type { Driver } from './traffic'
import * as T from 'three'
import { mat } from './car'

export type AgentKind = 'car' | 'suv'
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

// Quality-first traffic fleet: only real GLB passenger cars (tourer.glb) and
// smooth Fortuner SUVs (fortuner-mobile-drive.glb). Primitive trucks, coaches,
// motorcycles, stretched vans, and floating lamp quads have been removed so
// every vehicle on the road matches the hero cars' visual realism.
export function buildTraffic(tourer: T.Object3D, fortuner?: T.Object3D | null) {
  const agents: T.Group[] = []
  const palette = ['#8f3326', '#2e5872', '#dedcd5', '#1d2228', '#c6a244', '#395a46', '#6d7782', '#47344f']
  const glass = mat('#14202b', 0.45, 0.1)
  const cache = new Map<string, T.MeshStandardMaterial>()
  const paint = (color: string) => {
    let m = cache.get(color)
    if (!m) {
      m = mat(color, 0.48, 0.28)
      cache.set(color, m)
    }
    return m
  }
  // 12 well-spaced, high-quality vehicles (also reduces draw calls & shadow cost on laptops)
  const kinds: AgentKind[] = fortuner
    ? ['car', 'suv', 'car', 'suv', 'car', 'car', 'suv', 'car', 'suv', 'car', 'suv', 'car']
    : ['car', 'car', 'car', 'car', 'car', 'car', 'car', 'car', 'car', 'car']

  kinds.forEach((kind, i) => {
    const g = new T.Group()
    const color = palette[i % palette.length]
    // Retained material handles for traffic.ts brake/headlight/indicator state updates
    const head = new T.MeshBasicMaterial({ color: '#fff2cc', toneMapped: false })
    const tail = new T.MeshBasicMaterial({ color: '#4a0808', toneMapped: false })
    const ind = new T.MeshBasicMaterial({ color: '#ff8a00', toneMapped: false })
    let half = 2.34

    if (kind === 'suv' && fortuner) {
      const holder = new T.Group()
      holder.rotation.y = Math.PI
      holder.position.set(0, 0.01, -0.25)
      const model = fortuner.clone(true)
      model.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        o.castShadow = true
        o.receiveShadow = true
        const m = o.material as T.MeshStandardMaterial
        if (m.name === 'body' || m.name === 'carpaint') o.material = paint(color)
        else if (m.name === 'windows_glass') o.material = glass
        else if (m.name && /head|light|drl/i.test(m.name)) {
          o.material = new T.MeshStandardMaterial({
            color: '#e8f4ff',
            emissive: '#fff0cc',
            emissiveIntensity: 0.65,
            roughness: 0.18,
          })
        } else if (m.name && /tail|brake|stop/i.test(m.name)) {
          o.material = new T.MeshStandardMaterial({
            color: '#6e0d0d',
            emissive: '#cc1414',
            emissiveIntensity: 0.5,
            roughness: 0.25,
          })
        } else {
          m.side = T.DoubleSide
        }
      })
      holder.add(model)
      g.add(holder)
      half = 2.48
    } else {
      const model = tourer.clone(true)
      // Lift slightly so low-profile tires sit flush on asphalt without sinking
      model.position.y = 0.025
      model.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        o.castShadow = true
        o.receiveShadow = true
        const m = o.material as T.MeshStandardMaterial
        if (m.name === 'body') o.material = paint(color)
        else if (m.name && /head|lamp|light/i.test(m.name)) {
          o.material = head
        } else if (m.name && /tail|brake/i.test(m.name)) {
          o.material = tail
        }
      })
      g.add(model)
      half = 2.34
    }

    const pace = 0.88 + (i % 5) * 0.035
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
