import { beachAccess, trailClear, trail, ramp, elevated, express, freeway } from './network'
import { populate } from './settlement'
import { extendRoads } from './roads'
import { highwayProps } from './highway'
import { turnout, lane, district, river, coast } from './places'
import { terrainHeight, noise } from './terrain'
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
  p.y = terrainHeight(p.x, p.z)
  return p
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
        part.p.push(p.x, p.y + dy + (kind === 'rail' || kind === 'outer' ? u : 0), p.z)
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
        if (!district(a + 4) || lane(a + 4) < -9)
          strip('stripe', a, a + 8, 2, [-0.36, -0.2], 'edge', 0.027, side)
    strip('grit', first, end, 2, [-0.01, 1.65], 'edge', -0.012, side)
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
      if (side === 1 && (turnout(s + 4) || beachAccess(s + 4))) continue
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
          if (s % 32 === 0 && b > 10.4) {
            const p = road(s, b + side * 2.75)
            prop('wall', p.x, p.y - 9, p.z, -p.a, 0.91, 17, 1.1)
          }
        }
        if (side === 1 && b <= 10.4) continue
      }
      if ((side > 0 || elevated(s) || bridge(s) || (local(s) > 1760 && local(s) < 4600)) && !tunnel(s)) {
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
      if (bridge(s) && s % 32 === 0) {
        const p = road(s, side * 4)
        prop('wall', p.x, p.y - 6, p.z, -p.a, 1.8, 12, 3)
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
          Math.abs(d) < width(s) + 3 ||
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
        const p = surface(s, d)
        const h = 2.2 + scatter() * 4.3
        const a = scatter() * 6.28
        for (const type of ['spruce', 'trunk']) prop(type, p.x, p.y - 0.31, p.z, a, h, h, h)
        prop('tree', p.x, p.y - 0.42, p.z, a, h * 0.47, h * 1.02, 1, 0.78)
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
        Math.abs(d) < width(s) + 3 ||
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
        r = rand()
      if (r < 0.21 || (d < 0 && d > -12)) {
        const k = 0.33 + rand() ** 2 * (d < -15 ? 4.6 : 2.3)
        prop(
          'rock',
          p.x,
          p.y - 0.26 * k,
          p.z,
          s,
          k * (1.14 + rand() * 0.55),
          k * (0.67 + rand() * 0.51),
          k * 0.86,
        )
      } else if (
        rand() > 0.68 * isSnow(s) &&
        noise(p.x * 0.048, p.z * 0.05) > 0.27 &&
        !(side > 0 && (l < 135 || (l > 1780 && l < 4650 && d < 26 && rand() < 0.63)))
      ) {
        const h = (5 + rand() * 13) * (1 - 0.28 * isSnow(s))
        prop(
          'tree',
          p.x,
          p.y - 1.12,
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
          prop('rock', p.x, p.y - 0.14, p.z, scatter() * 6, 0.16 + scatter() * 0.2, 0.19, 0.26)
      }
      if (j % 7 === 0 && center < -22) {
        const p = surface(j, center * 0.53),
          h = 2.1 + scatter() * 4.3
        for (const type of ['spruce', 'trunk']) prop(type, p.x, p.y - 0.2, p.z, j, h, h, h)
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
