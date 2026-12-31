import { meshHeight } from './terrain'
import { branchGrade, plazaWidth } from './grading'
import { sandRoute, trail, ramp, freeway, express } from './network'
import { BRANCH_SEGMENTS, TOLL_STATIONS, gasForecourt, tollBulge } from './mountainNet'
import { local, road, width } from './route'
import {
  driveAt,
  driveway,
  driveHalf,
  yard,
  homeAt,
  overlooks,
  turnout,
  district,
  lane,
  villageWidth,
  surfaceKind,
  pad,
  nearby,
  bay,
  river,
  riverEdge,
} from './places'

type Shape = { p: number[]; uv: number[]; idx: number[]; colors: number[] }
// Continuous metre-sampled road edges used at every LOD, including the joins.
export function extendRoads(geo: Record<string, Shape>, start: number, end: number) {
  function ribbon(name: string, s: number, edges: (u: number) => number[], rise: number, water = false) {
    const g = (geo[name] ??= { p: [], uv: [], idx: [], colors: [] })
    for (let u = s; u <= s + 1; u++) {
      const row = edges(u),
        n = row.length
      for (let j = 0; j < n; j++) {
        const d = row[j],
          p = road(u, d),
          k = g.p.length / 3
        g.p.push(p.x, water ? road(u).y + rise : p.y + rise, p.z)
        if (name==='road' || name==='bypass') g.uv.push(d/5.4,u/5.4)
        else g.uv.push(water ? j / (n - 1) : (d - lane(u)) * 0.28, u * 0.28)
        if (j && u > s) g.idx.push(k - n - 1, k - n, k, k - n - 1, k, k - 1)
      }
    }
  }
  const lap = Math.floor(start / 32000) * 32000
  const uStart = local(start),
    uEnd = uStart + (end - start)

  // Both ribbon edges share the tangent at a spline knot. Each strip belongs
  // to one section only. UV distance stays continuous over section seams.
  let length = 0
  for (let i = 0; i < BRANCH_SEGMENTS.length; i++) {
    const a = BRANCH_SEGMENTS[i],
      prev = BRANCH_SEGMENTS[i - 1],
      next = BRANCH_SEGMENTS[i + 1]
    if (prev?.id !== a.id) length = 0
    const startUV = length
    length += Math.sqrt(a.len2)
    const mid = (a.s0 + a.s1) * 0.5
    if (mid < uStart || mid >= uEnd) continue
    const name =
      a.surface === 'mud'
        ? 'mudTrack'
        : a.surface === 'rock'
          ? 'rockTrack'
          : a.surface === 'stone'
            ? 'setts'
            : a.surface === 'dirt'
              ? 'forestBed'
              : 'trail'
    const g = (geo[name] ??= { p: [], uv: [], idx: [], colors: [] })
    const widths = [-1.26,-1.16,-0.94,-0.6,0,0.6,0.94,1.16,1.26]
    const n = widths.length
    for (let row = 0; row < 2; row++) {
      const s = lap + (row ? a.s1 : a.s0),
        d = row ? a.d1 : a.d0
      const left = !row && prev?.id === a.id ? prev : a,
        right = row && next?.id === a.id ? next : a
      const ds = right.s1 - left.s0,
        dd = right.d1 - left.d0,
        inv = 1 / (Math.hypot(ds, dd) || 1)
      for (let j = 0; j < n; j++) {
        const u = widths[j],
          off = u * a.hw
        const station = s - dd * inv * off,
          lateral = d + ds * inv * off
        const p = road(station, lateral)
        const grade = branchGrade(station, lateral, row ? a.dy1 : a.dy0)
        const verge = Math.abs(u)>1
        const crown = .041-.033*u*u
        const edgeY = verge ? meshHeight(p.x,p.z) : grade
        const y = Math.abs(lateral)<width(station)+.06 ? Math.min(grade+crown,p.y-.04)
          : !verge ? grade+crown
          : Math.abs(u)>1.2 ? Math.min(grade-.12,edgeY-.12) : Math.min(grade-.02,edgeY+.045)
        const k = g.p.length / 3
        g.p.push(p.x, y, p.z)
        g.uv.push(u * 0.72 + 0.5, (row ? length : startUV) * 0.205)
        if (row && j) g.idx.push(k - n - 1, k - n, k, k - n - 1, k, k - 1)
      }
    }
  }
  for (let s = start; s < end; s++) {
    if (gasForecourt(s + 0.5) > 0.001)
      ribbon('parkingLot', s, (u) => [-width(u) - 38 * gasForecourt(u), -width(u) + 0.06], 0.019)
    if (tollBulge(s + 0.5) > 0.0001) {
      const half = (u: number) => plazaWidth(u, tollBulge(u))
      // Extend only the shoulders. Keeping two asphalt meshes over the same lanes caused flicker.
      for (const side of [-1,1]) ribbon('road', s, (u) => {
        const a = width(u)-.04, b = half(u)
        return side===1?[a,(a+b)/2,b]:[-b,-(a+b)/2,-a]
      }, .002)
      if (TOLL_STATIONS.every((ts) => Math.abs(local(s) - ts) > 15) && s % 6 < 3) {
        for (const lx of [-9.4, -4.7, 4.7, 9.4])
          if (Math.abs(lx) < half(s) - 1.4) ribbon('stripe', s, () => [lx - 0.075, lx + 0.075], 0.043)
      }
    }
  }

  if (local(start) < 4480) return
  for (let s = start; s < end; s++) {
    const t = trail(s + 0.5),
      r = ramp(s + 0.5)
    if (sandRoute(s + 0.5) > width(s) + 0.12) {
      ribbon(
        'beachRoad',
        s,
        (u) =>
          [-2.5, -1, 0, 1, 2.5].map((v) =>
            Math.max(width(u) + 0.03, sandRoute(u) + v + 0.095 * Math.sin(0.87 * u + v)),
          ),
        0.013,
      )
      if (sandRoute(s) > width(s) + 1.3)
        for (const side of [-1, 1])
          ribbon(
            'ruts',
            s,
            (u) => [-0.125, 0.125].map((v) => sandRoute(u) + side * 0.84 + v + 0.17 * Math.sin(u * 0.172)),
            0.04,
          )
    }
    if (t < -width(s) - 0.12) {
      for (const side of [-1, 1]) {
        ribbon(
          'forestBed',
          s,
          (u) =>
            [trail(u) + side * 2.2 - 0.63, trail(u) + side * 2.2 + 0.63].map((x) =>
              Math.min(x, -width(u) - 0.02),
            ),
          -0.011,
        )
      }
      ribbon(
        local(s) > 30000 ? 'forestBed' : 'trail',
        s,
        (u) =>
          [-2.18, -1.13, 0, 1.13, 2.18].map((k) =>
            Math.min(-width(u) - 0.02, trail(u) + k + 0.11 * Math.sin(0.7 * u + k)),
          ),
        0.016,
      )
    }
    if (r) {
      ribbon('bypass', s, (u) => [-3.6, -1.84, 0, 1.84, 3.6].map((k) => ramp(u) + k), 0.021)
      if (r < -5) ribbon('stripe', s, (u) => [ramp(u) - 3.26, ramp(u) - 3.12], 0.047)
      if (r < -12) ribbon('stripe', s, (u) => [ramp(u) + 3.12, ramp(u) + 3.26], 0.047)
    }
    if (tollBulge(s) < 0.35 && (freeway(s) > 0.51 || express(s) > 0.42) && s % 10 < 5)
      for (const side of [-1, 1])
        for (let i = 1; i <= (express(s) > 0.86 ? 2 : 1); i++)
          ribbon('stripe', s, () => [side * i * 3.5 - 0.07, side * i * 3.5 + 0.07], 0.029)
    if (district(s + 0.5) && gasForecourt(s + 0.5) < 0.01 && tollBulge(s + 0.5) < 0.01) {
      const edge = (u: number) => villageWidth(u) + 0.18
      ribbon(
        surfaceKind(s + 0.5),
        s,
        (u) => [lane(u) - edge(u), lane(u) - 1, lane(u), lane(u) + 1, lane(u) + edge(u)],
        0.046,
      )
      const h = driveAt(s + 0.5)
      if (h) {
        // Lay continuous curved stone drives, wide at the gate and across the
        // house terrace. Sample the cross-slope so the car follows the paving.
        const edges = (u: number) => {
          const d = driveway(u, h),
            w = driveHalf(u, h),
            open = yard(u, h)
          return [d - w - 5.7 * open, d + w + 3.9 * open]
        }
        ribbon(
          h.summit ? 'setts' : 'pavers',
          s,
          (u) => {
            const [a, b] = edges(u)
            return Array.from({ length: 11 }, (_, i) => a + ((b - a) * i) / 10)
          },
          0.035,
        )
        if (lane(s + 0.5) - driveway(s + 0.5, h) > 6) {
          for (const i of [0, 1])
            ribbon(
              'curb',
              s,
              (u) => {
                const d = edges(u)[i]
                return [d - 0.13, d + 0.13]
              },
              0.078,
            )
        }
      }
      if (lane(s) < -8) {
        for (const side of [-1, 1]) {
          if (side === -1 && (h ? lane(s + 0.5) - driveway(s + 0.5, h) < 7 : nearby(s + 0.5, 27))) continue
          ribbon('curb', s, (u) => [lane(u) + side * edge(u) - 0.13, lane(u) + side * edge(u) + 0.13], 0.085)
        }
      }
      const site = nearby(s + 0.5, 27)
      if (site && !homeAt(site[0])) {
        ribbon('parkingLot', s, (u) => [lane(u) - edge(u) - pad(u), lane(u) - edge(u) + 0.05], 0.037)
        const spot = nearby(s + 0.5, 13)
        if (spot) {
          const delta = local(s) - spot[0]
          for (const side of [-1, 1])
            ribbon('stripe', s, (u) => [bay(u) + 1.61 * side - 0.048, bay(u) + 1.61 * side + 0.048], 0.066)
          if (delta === -4 || delta === 3 || delta === 12) {
            const g = geo.stripe,
              k = g.p.length / 3
            for (const u of [s + 0.4, s + 0.51])
              for (const side of [-1, 1]) {
                const p = road(u, bay(u) + 1.62 * side)
                g.p.push(p.x, p.y + 0.076, p.z)
                g.uv.push(side, u)
              }
            g.idx.push(k, k + 1, k + 3, k, k + 3, k + 2)
          }
        }
      }
    }
    if (turnout(s + 0.5)) {
      ribbon('parkingLot', s, (u) => [width(u) - 0.14, width(u) + turnout(u) + 1.56], 0.014)
      ribbon('curb', s, (u) => [width(u) + turnout(u) + 1.23, width(u) + turnout(u) + 1.54], 0.124)
      const point = overlooks.find(([a]) => Math.abs(local(s) - a) <= 13)
      if (point) {
        for (const side of [2.4, 5.7])
          ribbon('stripe', s, (u) => [width(u) + side, width(u) + side + 0.105], 0.038)
      }
    }
    if (river(s + 0.5)) {
      ribbon(
        'current',
        s,
        (u) => {
          const cut = Math.max(0, 1 - Math.max(0, Math.abs(local(u) - 13390) - 18) / 29)
          const left = riverEdge(u) - 4 - 16 * cut,
            right = riverEdge(u) + 25
          return Array.from({ length: 10 }, (_, i) => left + ((right - left) * i) / 9)
        },
        -2.12,
        true,
      )
    }
    if (Math.abs(local(s + 0.5) - 7340) < 495) ribbon('current', s, () => [11, 28, 52, 78, 107], -3.1, true)
  }
}
