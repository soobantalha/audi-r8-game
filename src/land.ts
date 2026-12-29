import { road, width, bridge, tunnel, local, isSnow, random, clamp, mix, spur } from './route'
export const size = 160
const hash = (x: number, y: number) => {
  const v = Math.sin(127.1 * x + 311.7 * y) * 43758.5453
  return v - Math.floor(v)
}
function noise(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = x - a,
    v = y - b,
    s = u * u * (3 - 2 * u),
    t = v * v * (3 - 2 * v)
  return mix(mix(hash(a, b), hash(a + 1, b), s), mix(hash(a, b + 1), hash(a + 1, b + 1), s), t)
}
function ridge(x: number, y: number) {
  let h = 0,
    f = 0.54
  x += noise(x * 0.72, y * 0.72) * 0.85
  for (let i = 0; i < 5; i++) {
    h += f * (1 - Math.abs(noise(x, y) * 2 - 1))
    f *= 0.49
    x *= 2.11
    y *= 2.11
  }
  return h
}
// Bound each roadside strip by the bisectors of nearby road samples.
// Inside a switchback, the hillside must end before the next carriageway.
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
  const extent = reach(s, Math.sign(d)),
    skirt = Math.abs(d) > 155
  d = clamp(d, -extent, extent)
  const p = road(s, d),
    l = local(s),
    u = Math.max(0, Math.abs(d) - width(s) - 1.6)
  if (u > 0) {
    const cliff = d < 0 ? 1 : -1
    const amount = ridge(s * 0.024, d * 0.057)
    let h = cliff > 0 ? u * (0.12 + amount * 0.84) : u * (-0.7 + 0.8 * amount)
    if ((l >= 930 && l <= 1740) || l > 4670) h = u * (amount - 0.41) * 0.6
    if (d < 0) {
      const approach = clamp((Math.abs(l - 760) - 88) / 72)
      h = mix(-u * 0.68, h, approach * approach * (3 - 2 * approach))
    }
    if (u > 19) h *= 0.75 + 0.25 * Math.cos(clamp((u - 19) / 66) * Math.PI)
    if (d > 0 && l > 1800 && l < 4700) h -= 0.23 * u
    if (l > 1400 && l < 1650 && Math.abs(d) < 38) h = 0
    if ((l < 970 || l > 5490) && d > 0) h = -u * 0.68
    if (bridge(s)) h = -u * 0.68
    // Taper distant ridges down into the backdrop before the closing skirt.
    if (extent > 48) {
      const fade = clamp((u - 28) / (extent - 36))
      h = mix(h, -13, fade * fade * (3 - 2 * fade))
    }
    if (skirt) h -= 26
    p.y += h + clamp(u / 3) * (noise(s * 0.62, d * 0.92) - 0.5) * 0.64
  }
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
                    : kind === 'terrain'
                      ? u + w
                      : kind === 'rail'
                        ? w + (bridge(s) ? 0.86 : 1.55) - (u === 0.5 || u === 0.7 ? 0.09 : 0)
                        : u) * side
        const p = kind === 'terrain' ? surface(s, d) : road(s, d),
          index = part.p.length / 3
        part.p.push(p.x, p.y + dy + (kind === 'rail' || kind === 'outer' ? u : 0), p.z)
        part.uv.push(d / 5.4, s / 5.4)
        if (kind === 'terrain')
          part.colors.push(
            clamp((Math.abs(d) - 6.5) * 0.19 + noise(s * 0.1, d * 0.2) * 0.4),
            isSnow(s),
            noise(s * 0.17, d * 0.23),
          )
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
    if (side === -1) strip('stripe', first, end, 2, [-0.36, -0.2], 'edge', 0.027, side)
    strip('grit', first, end, 2, [-0.01, 1.65], 'edge', -0.012, side)
    strip(
      'land',
      first,
      end,
      detail ? 2.5 : 5,
      [1.57, 2.1, 3.3, 5, 7, 10, 14, 19, 25, 33, 42, 55, 76, 100, 160],
      'terrain',
      -0.025,
      side,
    )
    for (let s = first; s < end; s += 8) {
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
      if ((side > 0 || bridge(s) || (local(s) > 1760 && local(s) < 4600)) && !tunnel(s)) {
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
        prop('wall', p.x, p.y + 3, p.z, -p.a, 1, 6.5, 8.5)
        const q = road(s + 4)
        if (side > 0) prop('wall', q.x, q.y + 6, q.z, -p.a, 15, 1, 8.6)
        const t = road(s + 4, side * 3)
        prop('tube', t.x, t.y + 5.35, t.z, -p.a, 0.16, 0.12, 5)
      }
      if (bridge(s) && s % 32 === 0) {
        const p = road(s, side * 4)
        prop('wall', p.x, p.y - 6, p.z, -p.a, 1.8, 12, 3)
      }
    }
    const points: number[][] = []
    for (let n = 0; n < 420 * density; n++) {
      const s = first + rand() * size,
        l = local(s),
        d = (10 + rand() ** 1.5 * 46) * side
      if (
        Math.abs(d) > Math.min(43, reach(s, side) - 3) ||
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
      if (r < 0.22 || (d < 0 && d > -12)) {
        const k = 0.22 + rand() ** 2 * 2.45
        prop('rock', p.x, p.y - 0.17 * k, p.z, s, k * 1.3, k, k * 0.86)
      } else if (rand() > 0.67 * isSnow(s) && !(side > 0 && l < 135)) {
        const h = (6 + rand() * 11) * (1 - 0.28 * isSnow(s))
        prop(
          'tree',
          p.x,
          p.y - 1.3,
          p.z,
          rand() * Math.PI,
          h * (0.5 + 0.17 * rand()),
          h,
          1,
          0.6 + 0.4 * rand(),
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
