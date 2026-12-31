import { branchGrade, plazaWidth, viewpoint } from './grading'
import { meshHeight } from './terrain'
import { TOLL_STATIONS, gasForecourt, hasMountainExit, queryMountainSD, tollBulge, villagePlateau } from './mountainNet'
import {
  strand,
  district,
  activeHome,
  driveHalf,
  driveway,
  lane,
  pad,
  surfaceKind,
  turnout,
  villageWidth,
  yard,
} from './places'
import { bridge, clamp, isSnow, local, mix, road, spur, tunnel, width } from './route'
import { beachAccess, meadow, sandRoute, elevated, ramp, trail } from './network'

export function surfaceAt(s: number, d: number) {
  const w = width(s)
  if (Math.abs(d) <= w || (d > w && d < w + turnout(s) + 0.25 && turnout(s)))
    return !tunnel(s) && isSnow(s) > 0.65 ? 'snow' : 'asphalt'
  if (tollBulge(s) > 0.05 && Math.abs(d) < 15.5) return 'asphalt'
  if (gasForecourt(s) > 0.05 && d < 0 && d > -42) return 'stone'
  if (d > w && d < 62 && meadow(s) > 0.7) return d < w + 1.3 ? 'gravel' : 'grass'
  if (d > 5.6 && beachAccess(s)) return 'sand'
  const b = spur(s),
    r = ramp(s),
    t = trail(s)
  if ((b && Math.abs(d - b) < 3.76) || (r && Math.abs(d - r) < 3.65)) return 'asphalt'
  if (t && Math.abs(d - t) < 2.35) return local(s) > 30000 ? 'mud' : 'gravel'
  const mt = queryMountainSD(s, d, 12)
  if (mt && mt.dist <= mt.hw + 1.1) return mt.surface
  if (viewpoint(s,d)?.weight===1) return 'stone'
  if (villagePlateau(s, d)) return 'grass'
  const l = lane(s),
    h = activeHome(s, d)
  if (h && Math.abs(d - driveway(s, h)) <= driveHalf(s, h) + 5.7 * yard(s, h)) return 'stone'
  if (l && d >= l - villageWidth(s) - pad(s) && d <= l + villageWidth(s))
    return surfaceKind(s) === 'gravel' ? 'gravel' : 'stone'
  if (Math.abs(d) < w + 1.6) return 'gravel'
  if (Math.abs(d) < w + 4.8 && !isSnow(s)) return 'grass'
  return Math.abs(d) > 36 && !district(s) && isSnow(s) < 0.35 ? 'rock' : 'dirt'
}
export function heightAt(s: number, d: number) {
  const p = road(s, d),
    w = width(s)
  if (
    Math.abs(d) < w + 1.53 ||
    elevated(s) ||
    bridge(s) ||
    tunnel(s) ||
    (spur(s) && Math.abs(d-spur(s))<4) ||
    (ramp(s) && Math.abs(d - ramp(s)) < 4)
  )
    return p.y
  if (tollBulge(s) > 0.05 && Math.abs(d) < plazaWidth(s, tollBulge(s))) return p.y + 0.02
  if (gasForecourt(s) > 0.05 && d < 0 && d > -w - 38 * gasForecourt(s)) return p.y + 0.02
  const padLevel=viewpoint(s,d)
  if(padLevel && padLevel.weight===1)return padLevel.height+.026
  const mt = queryMountainSD(s, d, 16)
  if(mt && mt.dist<mt.hw+1.8){
    const u=clamp((mt.dist-mt.hw*.94)/(mt.hw*.06+1.8))
    const y=branchGrade(s,d,mt.dy)+.026
    return u===0 ? y : mix(y,meshHeight(p.x,p.z),u*u*(3-2*u))
  }
  if (d > 0 && beachAccess(s)) return p.y + (Math.abs(d - sandRoute(s)) < 2.46 ? 0.013 : -0.1)
  if (d > 0 && turnout(s) && d < w + turnout(s) + 1.65) return p.y + 0.015
  const t = trail(s)
  if (t && Math.abs(t - d) < 2.8) return p.y + 0.014
  const l = lane(s),
    h = activeHome(s, d)
  if (
    l &&
    ((d >= l - villageWidth(s) - pad(s) - 0.32 && d <= l + villageWidth(s) + 0.32) ||
      (h && Math.abs(d - driveway(s, h)) < driveHalf(s, h) + 0.28 + 5.7 * yard(s, h)))
  )
    return p.y + 0.042
  return mix(p.y, meshHeight(p.x, p.z), clamp((Math.abs(d) - w - 1.53) / 1.8))
}
export function fixedBarrier(s: number, d: number, _prior: number) {
  const w = width(s),
    b = spur(s),
    r = ramp(s),
    u = local(s)
  if (tunnel(s)) return Math.abs(d) > w + 0.58
  // Raised toll booth islands sit only beside the actual booths (±7.2 m) with generous 3.6 m clear lanes.
  if (TOLL_STATIONS.some((ts) => Math.abs(u - ts) < 7.2) && Math.abs(d) < 15.2 && Math.abs(d - 4.7 * Math.round(d / 4.7)) < 0.55)
    return true
  if (Math.abs(d) > w - 0.4) {
    const mt = queryMountainSD(s, d, 7)
    if (mt && mt.dist < mt.hw + 2.2) return false
    if (villagePlateau(s, d)) return false
  }
  if (b && d > 0 && b < 11) return d > Math.max(w + 0.6, b + 2.88)
  if (b > 10.4 && d > b * 0.5) return Math.abs(d - b) > 2.9
  if (r < -12 && d < (r - w) * 0.5) return Math.abs(d - r) > 2.85
  if (r < 0 && r >= -12 && d < 0) return d < Math.min(-w - 0.6, r - 2.85)
  if (elevated(s) && d < 0) return d < -w - 0.58
  if (bridge(s)) return Math.abs(d) > w - 0.06
  if (u > 1760 && u < 4600 && d < -w - 0.58 && !hasMountainExit(s, -1)) return true
  if (d > 0 && meadow(s) > 0.7) return false
  if (d > 0 && beachAccess(s)) return d > strand(s) - 1.15
  if (tollBulge(s) > 0.05) return Math.abs(d) > plazaWidth(s, tollBulge(s)) + 0.35
  if (gasForecourt(s) > 0.05 && d < 0) return false
  const edge = w + 1.55
  // Open-world driving freedom: only block steep coastal cliff drops & highway toll curbs, not meadows/hillsides!
  if (d < -edge + 0.92 && hasMountainExit(s, -1)) return false
  if (d > edge - 0.92 && hasMountainExit(s, 1)) return false
  if (d > edge + 2 && (u > 18400 && u < 26400)) return d > strand(s) - 1.15
  if (Math.abs(d) > edge && Math.abs(d) < 110) return false
  return false
}
type Solid = {
  x: number
  z: number
  y: number
  top: number
  w: number
  l: number
  c: number
  a: number
  section: number
}
export class Obstacles {
  // Transient obstructions share the same fixed-step queries as static scenery.
  moving: { s: number; d: number; half: number }[] = []
  blocked(s: number, d: number, prevS: number, prevD: number) {
    for (const o of this.moving) {
      const delta = Math.abs(o.s - s),
        side = Math.abs(o.d - d)
      if (delta >= o.half || side >= 1.98) continue
      if (
        (delta < Math.abs(o.s - prevS) - 0.0001 && side <= Math.abs(prevD - o.d) + 0.05) ||
        (side < Math.abs(prevD - o.d) - 0.001 && delta <= Math.abs(o.s - prevS))
      )
        return true
    }
    return false
  }
  private bins = new Map<number, Solid[]>()
  private cells = new Map<number, Set<number>>()
  remove(id: number) {
    for (const key of this.cells.get(id) ?? []) {
      const rest = this.bins.get(key)!.filter((o) => o.section !== id)
      if (rest.length) this.bins.set(key, rest)
      else this.bins.delete(key)
    }
    this.cells.delete(id)
  }
  add(section: number, props: Record<string, number[][]>) {
    this.remove(section)
    const cells = new Set<number>()
    this.cells.set(section, cells)
    for (const kind of [
      'pearl',
      'masonry',
      'timber',
      'brick',
      'plaster',
      'lodge',
      'wall',
      'rock',
      'tollPost',
      'tollBooth',
      'tourer',
      'trunk',
      'tree',
    ]) {
      for (let [x, y, z, a, w, h, l] of props[kind] ?? []) {
        if (kind === 'tourer') {
          w = 1.83
          l = 4.38
          h = 1.48
          y += 0.74
        } else if (kind === 'tree' || kind === 'trunk') {
          w = l = 0.42
          y += h * 0.5
        } else if (kind === 'rock') {
          if (w < 0.82) continue
          w *= 1.3
          l *= 1.3
          h *= 1.6
        } else if (h < 0.76 || w < 0.46 || l < 0.46) continue
        const r = Math.hypot(w, l) * 0.5 + 2.7
        const item = {
          x,
          z,
          y: y - h / 2,
          top: y + h / 2,
          w: w / 2,
          l: l / 2,
          c: Math.cos(a),
          a: Math.sin(a),
          section,
        }
        for (let i = Math.floor((x - r) / 16); i <= Math.floor((x + r) / 16); i++)
          for (let j = Math.floor((z - r) / 16); j <= Math.floor((z + r) / 16); j++) {
            const key = i * 1000000 + j
            cells.add(key)
            if (!this.bins.has(key)) this.bins.set(key, [])
            this.bins.get(key)!.push(item)
          }
      }
    }
  }
  penetration(x: number, y: number, z: number, angle: number, suv: boolean) {
    const items = this.bins.get(Math.floor(x / 16) * 1000000 + Math.floor(z / 16))
    if (!items) return 0
    const dx = Math.sin(angle) * (suv ? 1.4 : 1.26),
      dz = -Math.cos(angle) * (suv ? 1.4 : 1.26)
    let depth = 0
    for (const o of items) {
      if (y + 0.21 > o.top || y + (suv ? 1.69 : 1.21) < o.y) continue
      for (let i = -1; i <= 1; i++) {
        const xx = x + dx * i - o.x,
          zz = z + dz * i - o.z
        const a = Math.max(0, Math.abs(xx * o.c - zz * o.a) - o.w),
          b = Math.max(0, Math.abs(xx * o.a + zz * o.c) - o.l)
        depth = Math.max(depth, 0.81 - a * a - b * b)
      }
    }
    return depth
  }
}
