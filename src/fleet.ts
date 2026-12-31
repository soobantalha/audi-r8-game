import type { Driver } from './traffic'
import * as T from 'three'
import { altisBadges, box, mat, tex } from './car'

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

// Reuse a simplified exterior derived from the same model for distant cars.
// The real car stays attached to the same traffic agent across both levels.
export function roadLod(near:T.Group,source:T.Group|null,paint:T.Material,utility=false,tail?:T.Material){
  if(!source)return near
  const far=source.clone()
  far.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals()
    if(o.material.name==='body')o.material=paint
    if(tail&&o.material.name==='tail')o.material=tail
    o.receiveShadow=true
  })
  if(utility){far.rotation.y=Math.PI;far.position.set(0,-.012,-.25)}
  else far.position.y=near.position.y
  const group=new T.Group(), lod=new T.LOD()
  lod.addLevel(near,0)
  lod.addLevel(far,utility?57:69,.16)
  group.add(lod)
  return group
}

// Shared exterior geometry and materials, individual brake and indicator states.
export function buildTraffic(tourer: T.Object3D, fortuner: T.Object3D | null, tourFar:T.Group|null, utilityFar:T.Group|null) {
  const agents: T.Group[] = []
  const palette = ['#8f3326', '#2e5872', '#dedcd5', '#1d2228', '#c6a244', '#395a46', '#6d7782', '#47344f']
  const glass = mat('#0e171e', 0.16, 0.26)
  const badge=tex.load('./crest.svg')
  badge.colorSpace=T.SRGBColorSpace
  const emblem=new T.MeshBasicMaterial({map:badge,alphaTest:.35,toneMapped:false})
  const plate=mat('#12161e',.23,.36)
  const cache = new Map<string, T.MeshStandardMaterial>()
  const paint = (color: string) => {
    let m = cache.get(color)
    if (!m) {
      m = mat(color, 0.42, 0.33)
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
      holder.position.set(0, -0.012, -0.25)
      const model = fortuner.clone(true)
      model.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        o.castShadow = true
        o.receiveShadow = true
        const m = o.material as T.MeshStandardMaterial
        if (m.name === 'body' || m.name === 'carpaint') o.material = paint(color)
        else if (m.name === 'windows_glass') o.material = glass
        else if(m.name==='r_tailight') o.material=tail
        else if(m.name==='ind_tailighjt'||m.name==='indicator_signal') o.material=ind
        else if(m.name==='tire'||m.name==='Material_18'){m.metalness=0;m.roughness=.85}
        else if(m.name==='chrome'){m.roughness=.21;m.metalness=.9}
        else if(m.transparent)m.depthWrite=false
      })
      altisBadges(g,emblem)
      box(g,plate,.53,.13,.023,0,.58,-2.366)
      box(g,plate,.56,.13,.024,0,1.045,2.34)
      holder.add(model)
      g.add(holder)
      const shadow=tourer.children.find(o=>o instanceof T.Mesh && o.material.depthWrite===false && o.geometry.type==='PlaneGeometry')
      if(shadow) g.add(shadow.clone())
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
        else if (m.name && /head|lamp|light/i.test(m.name) && !/tail|brake/i.test(m.name)) {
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
    const unit=roadLod(g,kind==='suv'?utilityFar:tourFar,paint(color),kind==='suv',tail)
    unit.userData = data
    agents.push(unit)
  })
  return agents
}
