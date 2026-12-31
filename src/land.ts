import { branchGrade } from './grading'
import { villagePlateau } from './mountainNet'
import { beachAccess, meadow, trailClear, trail, ramp, elevated, express, freeway } from './network'
import {
  MOUNTAIN_BRANCHES,
  MOUNTAIN_POIS,
  VILLAGE_HOUSES,
  gasForecourt,
  hasMountainExit,
  queryMountainSD,
  sampleBranchSD,
  tollBulge,
} from './mountainNet'
import { populate } from './settlement'
import { extendRoads } from './roads'
import { highwayProps } from './highway'
import { turnout, lane, district, river, coast } from './places'
import { meshHeight, noise } from './terrain'
import { road, width, bridge, tunnel, local, isSnow, random, mix, spur } from './route'
export const size = 160
// Limit vegetation to each bend's side of the nearest centreline bisector.
const bounds = new Map<number, number>()
function reach(s: number, side: number) {
  const key = Math.round(local(s)) * 2 + Number(side > 0)
  let r = bounds.get(key)
  if (r !== undefined) return r
  r = 97
  const a = road(s),
    cs = Math.cos(a.a) * side,
    sn = Math.sin(a.a) * side
  for (let j = -680; j <= 680; j += 10) {
    if (!j) continue
    const p = road(s + j),
      dx = p.x - a.x,
      dz = p.z - a.z
    const projection = cs * dx + sn * dz
    if (projection > 0.01) r = Math.min(r, (dx * dx + dz * dz) / (2 * projection))
  }
  r = Math.max(15, r)
  bounds.set(key, r)
  return r
}
export function surface(s: number, d: number) {
  const p = road(s, d)
  p.y = meshHeight(p.x, p.z)
  return p
}
function groundMin(s: number, d: number, r: number) {
  return Math.min(
    surface(s, d).y,
    surface(s + r, d).y,
    surface(s - r, d).y,
    surface(s, d + r).y,
    surface(s, d - r).y,
  )
}
function groundSlope(s: number, d: number, r = 1.8) {
  const dyS = Math.abs(surface(s + r, d).y - surface(s - r, d).y) / (2 * r)
  const dyD = Math.abs(surface(s, d + r).y - surface(s, d - r).y) / (2 * r)
  return Math.hypot(dyS, dyD)
}
type Shape = { p: number[]; uv: number[]; idx: number[]; colors: number[] }
type Attr = { positions: Float32Array; uvs: Float32Array; indices: Uint16Array; colors: Float32Array }
export type Section = {
  id: number
  detail: boolean
  parts: Record<string, Attr>
  props: Record<string, number[][]>
}
export function buildSection(id: number, detail: boolean, density: number): Section {
  const first = id * size,
    end = first + size,
    rand = random(73465 + id),
    geo: Record<string, Shape> = {},
    props: Record<string, number[][]> = {}
  function prop(k: string, ...params: number[]) {
    ;(props[k] ??= []).push(params)
  }
  function strip(
    name: string,
    start: number,
    stop: number,
    ds: number,
    offsets: number[],
    kind = 'road',
    dy = 0,
    side = 1,
  ) {
    const part = (geo[name] ??= { p: [], uv: [], idx: [], colors: [] }),
      count = offsets.length
    const n = Math.ceil((stop - start) / ds)
    for (let i = 0; i <= n; i++) {
      const s = mix(start, stop, i / n),
        w = width(s)
      for (let j = 0; j < count; j++) {
        const u = offsets[j],
          d =
            (kind === 'spur'
              ? spur(s) + u
              : kind === 'outer'
                ? side * spur(s) + 3.83
                : kind === 'road'
                  ? u * w
                  : kind === 'edge'
                    ? w + u
                    : kind === 'rail'
                      ? w + (bridge(s) ? 0.86 : 1.55) - (u === 0.5 || u === 0.7 ? 0.09 : 0)
                      : u) * side
        const p = road(s, d),
          index = part.p.length / 3
        const skirt=name==='grit' && j===count-1 && !bridge(s)
        const height=skirt ? Math.min(p.y-.18,meshHeight(p.x,p.z)-.08) : p.y + dy + (kind === 'rail' || kind === 'outer' ? u : 0)
        part.p.push(p.x, height, p.z)
        part.uv.push(d / 5.4, s / 5.4)
        if (i > 0 && j > 0) {
          const a = index - count - 1,
            b = index - count,
            c = index - 1
          if (side === 1) part.idx.push(a, b, index, a, index, c)
          else part.idx.push(a, index, b, a, c, index)
        }
      }
    }
  }
  strip('road', first, end, detail ? 1.25 : 4, [-1, -0.65, 0, 0.65, 1])
  for (let j = first; j < end; j += 10) strip('stripe', j, j + 4.8, 1.6, [-0.08, 0.08], 'center', 0.024)
  for (const side of [-1, 1]) {
    if (side === -1)
      for (let a = first; a < end; a += 8)
        if (tollBulge(a+4)<.015 && gasForecourt(a+4)<.015 && (!district(a + 4) || lane(a + 4) < -9))
          strip('stripe', a, a + 8, 2, [-0.36, -0.2], 'edge', 0.027, side)
    strip('grit', first, end, 2, [-0.01, 1.47, 1.76], 'edge', -0.012, side)
    for (let s = first; s < end; s += 8) {
      if (side < 0 && (lane(s + 4) < -0.01 || trail(s + 4) || ramp(s + 4))) {
        if (ramp(s + 4) || trail(s + 4)) {
          const r = ramp(s + 4)
          if (r)
            for (const edge of [-1, 1]) {
              if ((edge > 0 && r > -13) || (edge < 0 && r > -5)) continue
              for (let k = 0; k < 8; k += 2) {
                const a = road(s + k, ramp(s + k) + edge * 3.75),
                  b = road(s + k + 2, ramp(s + k + 2) + edge * 3.75)
                prop(
                  'wall',
                  (a.x + b.x) / 2,
                  (a.y + b.y) / 2 - 0.42,
                  (a.z + b.z) / 2,
                  Math.atan2(a.x - b.x, a.z - b.z),
                  0.36,
                  2.36,
                  Math.hypot(b.x - a.x, b.z - a.z) + 0.06,
                  Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)),
                )
              }
            }
          if (!r || r < -13) strip('stripe', s, s + 8, 1, [-0.36, -0.2], 'edge', 0.026, -1)
        }
        if (!ramp(s + 4) || ramp(s + 4) > -13) continue
      }
      if (side === 1 && (turnout(s + 4) || beachAccess(s + 4) || hasMountainExit(s + 4, 1) || tollBulge(s + 4) > 0.05)) continue
      if (side === -1 && (hasMountainExit(s + 4, -1) || gasForecourt(s + 4) > 0.05 || tollBulge(s + 4) > 0.05)) continue
      const b = spur(s + 4)
      if (side === 1 && (!b || b > 10.4)) strip('stripe', s, s + 8, 2, [-0.36, -0.2], 'edge', 0.027)
      if (b) {
        if (side > 0) {
          strip('bypass', s, s + 8, 1, [-3.75, 0, 3.75], 'spur', 0.016)
          strip('stripe', s, s + 8, 1, [3.39, 3.56], 'spur', 0.04)
          if (b > 10.4) strip('stripe', s, s + 8, 1, [-3.56, -3.39], 'spur', 0.04)
        }
        if (b > 10.4 || side === 1) {
          strip('rail', s, s + 8, 1, [-0.6, 0.02], 'outer', 0, side)
          strip('rail', s, s + 8, 1, [0.44, 0.76], 'outer', 0, side)
          for (const a of [s, s + 4]) {
            const p = road(a, spur(a) + side * 3.83)
            prop('post', p.x, p.y + 0.41, p.z, -p.a, 0.14, 0.91, 0.16)
          }
          if (b > 5.0 && side > 0) {
            // Solid deck girder underside prevents the scenic viaduct from looking like a floating paper strip.
            const gp = road(s + 4, spur(s + 4))
            const grade = Math.atan((road(s + 8, spur(s + 8)).y - road(s, spur(s)).y) / 8)
            prop('masonry', gp.x, gp.y - 0.85, gp.z, -gp.a, 7.6, 1.15, 8.6, grade)
          }
          if (s % 24 === 0 && b > 5.2) {
            const p = road(s, b + side * 2.55)
            prop('wall', p.x, p.y - 12.2, p.z, -p.a, 1.05, 24, 1.25)
          }
        }
        if (side === 1 && b <= 10.4) continue
      }
      if (((side > 0 && meadow(s+4)<.63) || elevated(s) || bridge(s) || (local(s) > 1760 && local(s) < 4600)) && !tunnel(s)) {
        strip('rail', s, s + 8, 2, [0.42, 0.5, 0.59, 0.7, 0.79], 'rail', 0, side)
        for (let a = s; a < s + 8; a += 4) {
          const p = road(a, (width(a) + (bridge(a) ? 0.86 : 1.55)) * side)
          prop('post', p.x, p.y + 0.4, p.z, -p.a, 0.13, 0.84, 0.16)
          if (a % 16 === 0) prop('reflect', p.x, p.y + 0.66, p.z, -p.a, 0.18, 0.11, 0.17)
        }
      } else if (!tunnel(s) && s % 24 === 0) {
        const p = road(s, (width(s) + 0.88) * side)
        prop('marker', p.x, p.y + 0.55, p.z, -p.a, 0.15, 1.1, 0.15)
        prop('reflect', p.x, p.y + 0.92, p.z, -p.a, 0.16, 0.19, 0.16)
      }
      const curve = road(s + 20).a - road(s - 2).a
      if (Math.abs(curve) > 0.29 && side * curve < 0 && s % 24 === 0) {
        const p = road(s, (width(s) + 1.88) * side)
        prop('post', p.x, p.y + 0.94, p.z, -p.a, 0.11, 1.88, 0.09)
        prop(curve > 0 ? 'rightTurn' : 'leftTurn', p.x, p.y + 1.93, p.z, -p.a, 0.92, 0.85, 0.08)
      }
      if (tunnel(s)) {
        const p = road(s + 4, side * (width(s) + 1.65))
        const grade = Math.atan((road(s + 8).y - road(s).y) / 8)
        prop('masonry', p.x, p.y + 3, p.z, -p.a, 1, 6.5, 8.55, grade)
        const q = road(s + 4)
        if (side > 0) prop('wall', q.x, q.y + 6, q.z, -p.a, 15, 1, 8.6, grade)
        const t = road(s + 4, side * 3)
        prop('iron', t.x, t.y + 5.35, t.z, -p.a, 0.46, 0.33, 8.24, grade)
        prop('tube', t.x, t.y + 5.16, t.z, -p.a, 0.23, 0.11, 5.4, grade)
        const foot = road(s + 4, side * (width(s + 4) + 0.95))
        prop('curb', foot.x, foot.y + 0.28, foot.z, -p.a, 0.54, 0.63, 8.42, grade)
        prop('reflect', foot.x, foot.y + 0.64, foot.z, -p.a, 0.25, 0.09, 0.47, grade)
        const rim = road(s + 4, side * (width(s + 4) + 1.08))
        prop('brass', rim.x, rim.y + 1.21, rim.z, -p.a, 0.16, 0.107, 8.39, grade)
        prop('iron', rim.x, rim.y + 2.69, rim.z, -p.a, 0.25, 5.59, 0.21)
        const arch = road(s + 4, side * (width(s + 4) + 0.22))
        prop('masonry', arch.x, arch.y + 4.9, arch.z, -p.a, 2.32, 0.59, 8.43, grade, -side * 0.81)
      }
      if (elevated(s) && s % 32 === 0) {
        for (const d of side > 0 ? [width(s) - 1] : [1 - width(s), ramp(s)]) {
          const q = road(s, d)
          prop('wall', q.x, q.y - 18, q.z, -q.a, 1.25, 35.8, 1.35)
        }
      }
      if (bridge(s)) {
        if (side > 0) {
          const bp = road(s + 4)
          const grade = Math.atan((road(s + 8).y - road(s).y) / 8)
          prop('masonry', bp.x, bp.y - 0.92, bp.z, -bp.a, width(s + 4) * 2 + 1.4, 1.25, 8.6, grade)
        }
        if (s % 24 === 0) {
          const p = road(s, side * 4)
          prop('wall', p.x, p.y - 11.5, p.z, -p.a, 1.8, 22, 3)
        }
      }
    }
    if (detail) {
      const scatter = random(id * 221 + side * 83)
      for (let i = 0; i < density * 680; i++) {
        const s = first + scatter() * size
        if (elevated(s) || (side < 0 && trail(s)) || express(s) || freeway(s)) continue
        if ((side < 0 && district(s)) || (side > 0 && (coast(s) || river(s)))) continue
        if (bridge(s) || tunnel(s) || isSnow(s) > 0.79 || (side > 0 && spur(s))) continue
        const d = side * (width(s) + 1.79 + scatter() ** 2 * 5.2)
        if (queryMountainSD(s,d,4)||gasForecourt(s)) continue
        const p = surface(s, d)
        if (noise(p.x * 0.46, p.z * 0.43) < 0.41) continue
        const k = 0.19 + 0.54 * scatter()
        prop('verge', p.x, p.y - 0.05, p.z, scatter() * 6.28, k * 1.5, k, k * 1.5)
      }
      for (let i = 0; i < density * 32; i++) {
        const s = first + scatter() * size,
          d = (9.3 + scatter() * 12) * side
        if (
          elevated(s) ||
          trailClear(s, d) ||
          (ramp(s) && Math.abs(d - ramp(s)) < 6.5) ||
          !!queryMountainSD(s, d, 10) || !!villagePlateau(s,d) ||
          (tollBulge(s) > 0.05 && Math.abs(d) < 22) ||
          (gasForecourt(s) > 0.05 && d < 2 && d > -46) ||
          Math.abs(d) < width(s) + 3 ||
          (d>0&&d<37&&meadow(s)>.55) ||
          district(s) ||
          coast(s) ||
          (side > 0 && river(s)) ||
          tunnel(s) ||
          bridge(s) ||
          (local(s) > 1390 && local(s) < 1640) ||
          (side > 0 && local(s) < 960) ||
          Math.abs(d) > reach(s, side) - 3
        )
          continue
        if (groundSlope(s, d, 2.2) > 0.85) continue
        const p = surface(s, d)
        const gy = groundMin(s, d, 2.4)
        const h = 2.2 + scatter() * 4.3
        const a = scatter() * 6.28
        for (const type of ['spruce', 'trunk']) prop(type, p.x, gy - 1.25, p.z, a, h, h, h)
        prop('tree', p.x, gy - 1.35, p.z, a, h * 0.47, h * 1.02, 1, 0.78)
      }
    }
    const points: number[][] = []
    for (let n = 0; n < 420 * density; n++) {
      const s = first + rand() * size,
        l = local(s),
        d = (10 + rand() ** 1.38 * 54) * side
      if (
        elevated(s) ||
        trailClear(s, d) ||
        (ramp(s) && Math.abs(d - ramp(s)) < 6.5) ||
        !!queryMountainSD(s,d,10) || !!villagePlateau(s,d) ||
        (tollBulge(s) > 0.05 && Math.abs(d) < 22) ||
        (gasForecourt(s) > 0.05 && d < 2 && d > -46) ||
        Math.abs(d) < width(s) + 3 ||
        (d>0&&d<37&&meadow(s)>.55) ||
        (district(s) && side < 0) ||
        coast(s) ||
        (side > 0 && (river(s) || Math.abs(l - 7340) < 540)) ||
        Math.abs(d) > Math.min(60, reach(s, side) - 2) ||
        tunnel(s) ||
        bridge(s) ||
        (l > 1410 && l < 1640) ||
        (d > 0 && l < 940)
      )
        continue
      if (points.some(([a, b]) => (a - s) ** 2 + (b - d) ** 2 < 10)) continue
      points.push([s, d])
      const p = surface(s, d),
        slope = groundSlope(s, d, 2.0),
        r = rand()
      if (slope > 1.45) continue
      if (r < 0.21 || (d < 0 && d > -12)) {
        const k = 0.33 + rand() ** 2 * (d < -15 ? 4.6 : 2.3)
        const ry = groundMin(s, d, Math.max(1.1, k * 0.85))
        prop(
          'rock',
          p.x,
          ry - 0.56 * k,
          p.z,
          s,
          k * (1.14 + rand() * 0.55),
          k * (0.67 + rand() * 0.51),
          k * 0.86,
        )
      } else if (
        slope <= 0.82 &&
        rand() > 0.68 * isSnow(s) &&
        noise(p.x * 0.048, p.z * 0.05) > 0.27 &&
        !(side > 0 && (l < 135 || (l > 1780 && l < 4650 && d < 26 && rand() < 0.63)))
      ) {
        const h = (5 + rand() * 13) * (1 - 0.28 * isSnow(s))
        const ty = groundMin(s, d, Math.max(2.6, h * 0.25))
        prop(
          'tree',
          p.x,
          ty - 1.35,
          p.z,
          rand() * Math.PI,
          h * (0.5 + 0.17 * rand()),
          h,
          1,
          0.7 + 0.53 * rand(),
        )
      }
    }
  }
  for (let s = first; s < end; s += 40) {
    if (local(s) < 1440 || local(s) > 1600) continue
    const p = road(s, -19)
    prop('lodge', p.x, p.y + 2.1, p.z, -p.a, 11, 7.7, 17)
    for (const y of [0.69, 3.29]) {
      prop('roof', p.x, p.y + y, p.z, -p.a, 12.9, 0.22, 18.6)
      for (let k = -9; k <= 9; k++)
        prop(
          'post',
          p.x + 6.31 * Math.cos(p.a) - k * Math.sin(p.a),
          p.y + y + 0.43,
          p.z + 6.31 * Math.sin(p.a) + k * Math.cos(p.a),
          -p.a,
          0.077,
          0.86,
          0.09,
        )
      prop(
        'post',
        p.x + 6.31 * Math.cos(p.a),
        p.y + y + 0.87,
        p.z + 6.31 * Math.sin(p.a),
        -p.a,
        0.09,
        0.08,
        18.5,
      )
    }
    for (const y of [1.92, 4.57])
      for (let j = -1; j < 2; j++)
        prop(
          'window',
          p.x + j * 2.85 * Math.cos(p.a) - 8.51 * Math.sin(p.a),
          p.y + y,
          p.z + j * 2.85 * Math.sin(p.a) + 8.51 * Math.cos(p.a),
          -p.a,
          2.17,
          1.72,
          0.13,
        )
    prop('roof', p.x, p.y + 6.1, p.z, -p.a, 13.74, 0.53, 20)
    for (const floor of [1.75, 4.45])
      for (let i = -3; i <= 3; i++) {
        prop(
          'window',
          p.x + 5.51 * Math.cos(p.a) - i * 2.27 * Math.sin(p.a),
          p.y + floor,
          p.z + 5.51 * Math.sin(p.a) + i * 2.27 * Math.cos(p.a),
          -p.a,
          0.12,
          1.83,
          1.94,
        )
      }
  }
  if (detail) {
    const scatter = random(id * 735 + 98)
    for (let j = first; j < end; j++) {
      const center = trail(j)
      if (center > -10) continue
      for (const side of [-1, 1]) {
        if (scatter() > density + 0.18) continue
        const d = center + side * (2.48 + scatter() * 3.5),
          p = surface(j, d)
        const w = 0.32 + scatter() * 0.5
        prop('verge', p.x, p.y - 0.085, p.z, scatter() * 6.28, w * 1.66, w, w * 1.66)
        if (j % 4 === 0)
          prop('rock', p.x, groundMin(j, d, 0.7) - 0.16, p.z, scatter() * 6, 0.16 + scatter() * 0.2, 0.19, 0.26)
      }
      if (j % 7 === 0 && center < -22) {
        const p = surface(j, center * 0.53),
          gy = groundMin(j, center * 0.53, 1.3),
          h = 2.1 + scatter() * 4.3
        if (groundSlope(j, center * 0.53, 1.6) <= 1.25)
          for (const type of ['spruce', 'trunk']) prop(type, p.x, gy - 0.55, p.z, j, h, h, h)
      }
    }
  }
  for (let j = first; j < end; j += 16)
    if (beachAccess(j)) {
      const p = road(j, 6.4)
      if (j % 64 === 0) prop('reflect', p.x, p.y + 0.09, p.z, -p.a, 0.17, 0.13, 0.2)
    }
  extendRoads(geo, first, end)
  populate(first, end, detail, prop)
  // Build Mountain-Top Village (Hameau des Cimes), wooden directional signs, viewpoints & camp sites!
  const lap = Math.floor(first / 32000) * 32000
  const uFirst = local(first),
    uEnd = uFirst + (end - first)
  // 1. Directional wooden trailhead signposts right beside highway junctions!
  for (const b of MOUNTAIN_BRANCHES) {
    const firstPt = b.points[0]
    const anchor = b.anchorS + firstPt[0]
    if (!b.openStart || anchor < uFirst || anchor >= uEnd) continue
    const side = b.openStart === 'left' ? -1 : 1
    const p = road(lap + anchor - 8, side * (width(lap + anchor - 8) + 2.6))
    prop('timber', p.x, p.y + 1.5, p.z, -p.a, 0.16, 3.1, 0.16)
    prop('timber', p.x + Math.cos(p.a) * side * 0.55, p.y + 2.55, p.z + Math.sin(p.a) * side * 0.55, -p.a, 1.85, 0.38, 0.09)
    prop('timber', p.x + Math.cos(p.a) * side * 0.45, p.y + 2.08, p.z + Math.sin(p.a) * side * 0.45, -p.a, 1.55, 0.32, 0.09)
    prop('brass', p.x, p.y + 3.08, p.z, -p.a, 0.22, 0.1, 0.22)
    // Rustic wooden split-rail approach fence flanking the dirt road entry
    for (let k = 0; k < 3; k++) {
      const fs=lap+anchor+6+k*4, fd=side*(width(fs)+5.8+k*2.1)
      const access=queryMountainSD(fs,fd,7)
      if(access && access.dist<access.hw+1.7)continue
      const fp = surface(fs,fd)
      prop('timber', fp.x, fp.y + 0.5, fp.z, -fp.a, 0.14, 1.15, 0.14)
      prop('timber', fp.x, fp.y + 0.72, fp.z, -fp.a + side * 0.42, 0.1, 0.11, 2.5)
    }
  }
  // 2. Mountain-Top Village houses (Hameau des Cimes) with real driveways, balconies, flower boxes, fences, lamps & parked SUVs!
  for (let hi = 0; hi < VILLAGE_HOUSES.length; hi++) {
    const vh = VILLAGE_HOUSES[hi]
    const br = MOUNTAIN_BRANCHES.find((x) => x.id === vh.branchId)
    if (!br) continue
    const pt = sampleBranchSD(br, vh.sOff)
    if (pt.s < uFirst || pt.s >= uEnd) continue
    const side = vh.side

    const p = road(lap + pt.s, pt.d + side * (vh.driveLen + 5.8))
    const groundY = branchGrade(lap+pt.s,pt.d,pt.dy)
    const yaw = -p.a
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw)
    const addLocal = (k: string, lx: number, ly: number, lz: number, w: number, h: number, l: number, pitch = 0, roll = 0) =>
      prop(k, p.x + lx * cs + lz * sn, groundY + ly, p.z - lx * sn + lz * cs, yaw, w, h, l, pitch, roll)
    const wallMat = vh.style === 'stone' ? 'masonry' : vh.style === 'timber' ? 'timber' : 'plaster'
    const H = vh.stories * 3.1 + 0.35
    const W = 8.4 + (hi % 2) * 1.4
    const L = 10.6 + (hi % 3) * 1.5
    // Stone foundation terrace anchored deeply into hillside + accessible gravel driveway connecting cleanly to road
    addLocal('pavers', -side * (vh.driveLen * 0.5 + 1.1), -0.077, 0, vh.driveLen + 4.4, 0.16, 6.4)
    addLocal('masonry', 0, -2.5, 0, W + 0.6, 5.9, L + 0.6)
    addLocal(wallMat, 0, H * 0.5 + 0.25, 0, W, H, L)
    if (vh.stories === 2) {
      // Timber upper story + full wooden alpine balcony + railing!
      addLocal('timber', 0, H - 1.35, 0, W + 0.16, 2.75, L + 0.16)
      addLocal('timber', -side * (W * 0.5 + 0.85), 3.15, 0, 1.7, 0.2, L + 0.4)
      addLocal('timber', -side * (W * 0.5 + 1.6), 4.05, 0, 0.12, 0.12, L + 0.3)
      for (let z = -L * 0.45; z <= L * 0.45; z += 0.9)
        addLocal('timber', -side * (W * 0.5 + 1.6), 3.6, z, 0.1, 0.92, 0.1)
    }
    // Pitched chalet roof with deep eaves + chimney
    const rise = 2.6
    for (const dir of [-1, 1]) {
      addLocal('tile', 0, H + 0.5 + rise * 0.45, dir * (L * 0.27), W + 2.2, 0.3, L * 0.6 + 1.4, dir * 0.39)
    }
    addLocal('masonry', 1.6, H + 1.75, L * 0.26, 0.85, 3.2, 0.85)
    // Glowing warm alpine windows + wooden shutters + red/pink flower boxes!
    for (let fl = 0; fl < vh.stories; fl++) {
      for (const z of [-L*.29,0,L*.29]) {
        const wy = 1.7 + fl * 3.05
        const isDoor = fl === 0 && Math.abs(z) < 0.8
        for(const k of [-1,1]){
          addLocal('timber',-side*(W*.5+.18),wy,z+k*.82,.13,1.76,.095)
          addLocal('timber',-side*(W*.5+.17),wy+k*.81,z,.14,.10,1.75)
        }
        if(!isDoor)addLocal('pearl',-side*(W*.5+.16),wy,z,.09,1.6,.05)
        addLocal(isDoor ? 'timber' : 'warmGlass', -side * (W * 0.5 + 0.08), wy - (isDoor ? 0.35 : 0), z, 0.12, isDoor ? 2.3 : 1.55, isDoor ? 1.4 : 1.6)
        if (!isDoor) {
          addLocal('shutter', -side * (W * 0.5 + 0.11), wy, z - 0.95, 0.1, 1.55, 0.34)
          addLocal('shutter', -side * (W * 0.5 + 0.11), wy, z + 0.95, 0.1, 1.55, 0.34)
          addLocal('hedge', -side * (W * 0.5 + 0.34), wy - 0.82, z, 0.45, 0.38, 1.4)
          addLocal('red', -side * (W * 0.5 + 0.42), wy - 0.58, z, 0.28, 0.24, 0.9)
        } else {
          addLocal('lightbox', -side * (W * 0.5 + 0.35), 2.55, z + 0.95, 0.22, 0.3, 0.22)
        }
      }
    }
    // Garden fence, gate posts, warm driveway lamp, low alpine shrubs & parked car outside select houses
    for (const end of [-1, 1]) {
      addLocal('masonry', -side * (W * 0.5 + 3.8), 0.52, end * 3.8, 0.56, 1.38, 0.56)
      addLocal('lightbox', -side * (W * 0.5 + 3.8), 1.35, end * 3.8, 0.3, 0.3, 0.3)
      addLocal('timber', -side * (W * 0.5 + 3.8), 0.72, end * (L * 0.5 + 0.2), 0.14, 0.12, 3.0)
      addLocal('timber', -side * (W * 0.5 + 3.8), 0.38, end * (L * 0.5 + 0.2), 0.14, 0.12, 3.0)
      addLocal('hedge', -side * (W * 0.5 + 1.5), 0.08, end * (L * 0.5 + 1.1), 1.35, 0.88, 1.35)
    }
    if (hi === 0 || hi===5) {
      const carP = road(lap + pt.s+2.1, pt.d + side * (vh.driveLen * .84))
      prop('tourer', carP.x, groundY + 0.003, carP.z, -carP.a + (side > 0 ? Math.PI : 0), 1, 1, 1, 0, 0)
    }
    // Window frames and shutters on the two elevations seen on approach.
    for(const end of [-1,1]){
      for(let fl=0;fl<vh.stories;fl++){
        const wy=1.78+3.02*fl
        for(const lx of [-W*.25,W*.25]){
          const face=(z:number)=>end*(L*.5+z)
          addLocal('timber',lx,wy,face(.12),1.89,1.86,.16)
          addLocal((hi+fl)%3?'pane':'warmGlass',lx,wy,face(.213),1.53,1.51,.07)
          for(const k of [-1,1])addLocal(hi%2?'shutter':'timber',lx+k*1.15,wy,face(.22),.42,1.82,.16)
          addLocal('linen',lx,wy,face(.265),.065,1.54,.04)
          addLocal('linen',lx,wy+.16,face(.265),1.55,.066,.04)
          addLocal('masonry',lx,wy-.94,face(.21),2.12,.16,.48)
        }
      }
      addLocal('timber',0,H+.08,end*(L*.5+.15),W+.51,.27,.37)
      for(let j=0;j<6;j++){
        const vx=(j-2.5)*1.15
        addLocal('hedge',vx,.31,end*(L*.5+1.3),1.42,.72+.18*Math.cos(j*2),1.04)
        addLocal(j%2?'red':'linen',vx,.73,end*(L*.5+1.31),.28,.23,.28)
      }
    }
    // Pine trees framing the cottage
    const tp = surface(lap + pt.s + 9, pt.d + side * (vh.driveLen + 11))
    prop('tree', tp.x, groundMin(lap + pt.s + 9, pt.d + side * (vh.driveLen + 11), 1.4) - 0.8, tp.z, hi * 1.4, 6.2, 11.5, 1, 0.85)
  }
  // Windbreaks and alpine grasses between the two streets.
  for(let s=first;s<end;s+=2){
    if(local(s)<9480||local(s)>9670)continue
    for(const d of [51+4*rand(),81+5*rand(),112+rand()*5]){
      if(queryMountainSD(s,d,6.5))continue
      const p=surface(s,d)
      const h=4.5+rand()*10
      if(rand()<.42){
        if(groundSlope(s,d,1.8)<=1.2)prop('tree',p.x,groundMin(s,d,1.4)-0.85,p.z,rand()*Math.PI,h*.51,h,1,.72+rand()*.24)
      }
      else prop('verge',p.x,p.y-.04,p.z,rand()*6,1.8,.83,1.52)
    }
  }
  // 3. Scenic Viewpoints (wooden deck, railing, bench, coin binocular) & Camp Sites (tents + glowing fire pit)!
  for (const poi of MOUNTAIN_POIS) {
    if (poi.s < uFirst || poi.s >= uEnd) continue

    const side = poi.d < 0 ? -1 : 1
    const pd = poi.d + side * (poi.kind === 'Camp' ? 8 : 7.5)
    const p = road(lap + poi.s, pd)
    const gy = poi.kind==='Viewpoint'?road(lap+poi.s).y+poi.dy : groundMin(lap + poi.s, pd, 4.0)
    const yaw = -p.a
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    const addP = (k: string, lx: number, ly: number, lz: number, w: number, h: number, l: number, pitch = 0, roll = 0, extraYaw = 0) =>
      prop(k, p.x + lx * cs + lz * sn, gy + ly, p.z - lx * sn + lz * cs, yaw + extraYaw, w, h, l, pitch, roll)
    if (poi.kind === 'Viewpoint') {
      // Grand panoramic summit terrace with flat vehicle parking pad, timber deck, balustrade, bench, twin binoculars & lanterns
      addP('pavers', -side * 1.8, -.091, 0, 8.1, 0.21, 11.5)
      addP('masonry', -side * 4.5, -3.1, 0, 13.1, 6.2, 11.1)
      addP('masonry', 0, -3.2, 0, 10.6, 6.4, 9.2)
      addP('timber', 0, 0.06, 0, 11.0, 0.28, 9.6)
      for (let x = -4.8; x <= 4.8; x += 2.4)
        addP('timber', x, 0.68, 4.3, 0.16, 1.2, 0.16)
      addP('timber', 0, 1.25, 4.3, 10.4, 0.14, 0.16)
      addP('timber', 0, 0.72, 4.3, 10.4, 0.1, 0.1)
      for (const bx of [-2.3, 2.3]) {
        addP('iron', bx, 0.88, 3.1, 0.13, 1.48, 0.13)
        addP('brass', bx, 1.64, 3.1, 0.34, 0.22, 0.48)
      }
      addP('timber', 0, 0.48, -2.3, 3.2, 0.12, 0.65)
      addP('masonry', -1.3, 0.25, -2.3, 0.35, 0.5, 0.55)
      addP('masonry', 1.3, 0.25, -2.3, 0.35, 0.5, 0.55)
      for (const lx of [-4.8, 4.8]) {
        addP('iron', lx, 1.45, -4.0, 0.12, 2.8, 0.12)
        addP('lightbox', lx, 2.95, -4.0, 0.38, 0.42, 0.38)
      }
    } else if (poi.kind === 'Camp') {
      // Grounded alpine camp terrace anchored deeply into hillside with pitched A-frame tents, ridge poles, stone fire pit & benches
      addP('masonry', 0, -3.2, 0, 12.6, 6.4, 10.6)
      addP('pavers', 0, 0.02, 0, 12.8, 0.18, 10.8)
      const tent = (tx: number, tz: number, extraRot: number, matKey: string) => {
        const lc = Math.cos(extraRot), ls = Math.sin(extraRot)
        const tw = 2.6, tl = 3.2
        addP(matKey, tx + lc * 0.68, 0.88, tz - ls * 0.68, 1.55, 0.09, tl, 0, 0.82, extraRot)
        addP(matKey, tx - lc * 0.68, 0.88, tz + ls * 0.68, 1.55, 0.09, tl, 0, -0.82, extraRot)
        addP('timber', tx, 1.48, tz, 0.1, 0.1, tl + 0.25, 0, 0, extraRot)
        addP('timber', tx + ls * (tl * 0.5), 0.72, tz + lc * (tl * 0.5), 0.09, 1.5, 0.09, 0, 0, extraRot)
        addP('timber', tx - ls * (tl * 0.5), 0.72, tz - lc * (tl * 0.5), 0.09, 1.5, 0.09, 0, 0, extraRot)
        addP('timber', tx, 0.08, tz, tw * 0.9, 0.12, tl * 0.96, 0, 0, extraRot)
      }
      tent(-3.4, -2.0, 0.25, 'timber')
      tent(3.4, -1.6, -0.35, 'awning')
      // Stone campfire ring + warm lantern + log benches flush on camp deck
      addP('masonry', 0, 0.18, 2.1, 1.35, 0.28, 1.35)
      addP('lightbox', 0, 0.42, 2.1, 0.46, 0.36, 0.46)
      addP('timber', -1.9, 0.26, 2.1, 1.7, 0.32, 0.36, 0, 0, 0.12)
      addP('timber', 1.9, 0.26, 2.1, 1.7, 0.32, 0.36, 0, 0, -0.12)
    } else if (poi.kind === 'Cabin') {
      addP('masonry', 0, -2.0, 0, 7.2, 4.4, 8.8)
      addP('timber', 0, 2.0, 0, 6.8, 3.6, 8.2)
      addP('tile', 0, 4.3, -2.1, 8.0, 0.26, 4.9, -0.38)
      addP('tile', 0, 4.3, 2.1, 8.0, 0.26, 4.9, 0.38)
      addP('warmGlass', 3.45, 1.8, 0, 0.1, 1.5, 2.2)
      addP('lightbox', 3.65, 2.35, 1.6, 0.28, 0.32, 0.28)
    }
  }
  highwayProps(prop, first, end)
  const parts: Record<string, Attr> = {}
  for (const [k, v] of Object.entries(geo))
    parts[k] = {
      positions: new Float32Array(v.p),
      uvs: new Float32Array(v.uv),
      indices: new Uint16Array(v.idx),
      colors: new Float32Array(v.colors),
    }
  return { id, parts, props, detail }
}
