import { sandRoute, trail, ramp, freeway, express } from './network'
import {
  BRANCH_SEGMENTS,
  GAS_STATIONS,
  MOUNTAIN_BRANCHES,
  MOUNTAIN_POIS,
  VILLAGE_HOUSES,
  gasForecourt,
  sampleBranchSD,
  tollBulge,
} from './mountainNet'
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
        g.uv.push(water ? j / (n - 1) : (d - lane(u)) * 0.28, u * 0.28)
        if (j && u > s) g.idx.push(k - n - 1, k - n, k, k - n - 1, k, k - 1)
      }
    }
  }
  const lap = Math.floor(start / 32000) * 32000
  const uStart = local(start),
    uEnd = uStart + (end - start)

  // Render smooth branching mountain dirt/gravel/mud/rock roads directly from mountainNet!
  const addQuadStrip = (name: string, s0: number, d0: number, dy0: number, s1: number, d1: number, dy1: number, hw: number, uOff: number) => {
    const ds = s1 - s0,
      dd = d1 - d0,
      len = Math.hypot(ds, dd) || 1
    const nx = -dd / len,
      nz = ds / len
    const g = (geo[name] ??= { p: [], uv: [], idx: [], colors: [] })
    const k = g.p.length / 3
    const rows: [number, number, number][] = [
      [s0, d0, dy0],
      [s1, d1, dy1],
    ]
    const mults = [-1.18, -0.78, 0, 0.78, 1.18]
    const n = mults.length
    for (let r = 0; r < 2; r++) {
      const [ss, ddC, dy] = rows[r]
      const base = road(lap + ss)
      for (let j = 0; j < n; j++) {
        const off = mults[j] * hw
        const p = road(lap + ss + nx * off, ddC + nz * off)
        // Crown slightly in middle, dip outer edges smoothly into hillside to eliminate hard strips!
        const crown = j === 2 ? 0.09 : j === 1 || j === 3 ? 0.05 : -0.14
        g.p.push(p.x, base.y + dy + crown, p.z)
        g.uv.push(mults[j] * 0.75 + 0.5, (uOff + r * len) * 0.24)
        if (j && r) g.idx.push(k - n + j - 1 + n, k - n + j + n, k + j + n, k - n + j - 1 + n, k + j + n, k + j - 1 + n)
      }
    }
    // Clean index fix: emit triangles directly using base index k
    g.idx.length -= (n - 1) * 6
    for (let j = 1; j < n; j++) {
      const a = k + j - 1,
        b = k + j,
        c = k + n + j - 1,
        e = k + n + j
      g.idx.push(a, b, e, a, e, c)
    }
  }
  for (let i = 0; i < BRANCH_SEGMENTS.length; i++) {
    const seg = BRANCH_SEGMENTS[i]
    const midS = (seg.s0 + seg.s1) * 0.5
    if (midS < uStart - 16 || midS > uEnd + 16) continue
    const matName =
      seg.surface === 'mud'
        ? 'mudTrack'
        : seg.surface === 'rock'
          ? 'rockTrack'
          : seg.surface === 'stone'
            ? 'setts'
            : seg.surface === 'dirt'
              ? 'forestBed'
              : 'trail'
    addQuadStrip(matName, seg.s0, seg.d0, seg.dy0, seg.s1, seg.d1, seg.dy1, seg.hw, i * 2)
  }

  // Flagship AURÉVOLT FUEL station forecourt apron connected seamlessly to highway (step 1m, no stripes!)
  const st = GAS_STATIONS[0]
  if (st.s >= uStart - 60 && st.s <= uEnd + 60) {
    for (let s = Math.max(start, lap + st.s - 52); s < Math.min(end, lap + st.s + 52); s++) {
      const f = gasForecourt(s + 0.5)
      if (f <= 0.02) continue
      const leftEdge = -width(s) - 38 * Math.max(0.35, f)
      ribbon('parkingLot', s, (u) => [leftEdge, -width(u) + 0.5], 0.028)
    }
  }
  // Smooth extra-wide asphalt plaza deck at Indian Highway Toll Plaza (TOLL = 13640)
  for (let s = start; s < end; s++) {
    if (tollBulge(s + 0.5) > 0.05) {
      const half = 15.2 * Math.max(0.35, tollBulge(s + 0.5))
      ribbon('parkingLot', s, () => [-half, -half * 0.5, 0, half * 0.5, half], 0.018)
      if (Math.abs(local(s) - 13640) > 12 && s % 6 < 3) {
        for (const lx of [-9.4, -4.7, 0, 4.7, 9.4])
          if (Math.abs(lx) < half - 1.2) ribbon('stripe', s, () => [lx - 0.08, lx + 0.08], 0.036)
      }
    }
  }
  void MOUNTAIN_BRANCHES; void MOUNTAIN_POIS; void VILLAGE_HOUSES; void sampleBranchSD

  if (local(start) < 4480) return
  for (let s = start; s < end; s++) {
    const t = trail(s + 0.5),
      r = ramp(s + 0.5)
    if (sandRoute(s + 0.5) > 2.55) {
      ribbon(
        'beachRoad',
        s,
        (u) => [-2.5, -1, 0, 1, 2.5].map((v) => sandRoute(u) + v + 0.095 * Math.sin(0.87 * u + v)),
        0.013,
      )
      for (const side of [-1, 1])
        ribbon(
          'ruts',
          s,
          (u) => [-0.125, 0.125].map((v) => sandRoute(u) + side * 0.84 + v + 0.17 * Math.sin(u * 0.172)),
          0.04,
        )
    }
    if (t < -2.1) {
      for (const side of [-1, 1]) {
        ribbon(
          'forestBed',
          s,
          (u) => [trail(u) + side * 2.2 - 0.63, trail(u) + side * 2.2 + 0.63],
          -0.011,
        )
      }
      ribbon(
        local(s) > 30000 ? 'forestBed' : 'trail',
        s,
        (u) => [-2.18, -1.13, 0, 1.13, 2.18].map((k) => trail(u) + k + 0.11 * Math.sin(0.7 * u + k)),
        0.016,
      )
    }
    if (r) {
      ribbon('bypass', s, (u) => [-3.6, -1.84, 0, 1.84, 3.6].map((k) => ramp(u) + k), 0.021)
      if (r < -5) ribbon('stripe', s, (u) => [ramp(u) - 3.26, ramp(u) - 3.12], 0.047)
      if (r < -12) ribbon('stripe', s, (u) => [ramp(u) + 3.12, ramp(u) + 3.26], 0.047)
    }
    if ((freeway(s) > 0.51 || express(s) > 0.42) && s % 10 < 5)
      for (const side of [-1, 1])
        for (let i = 1; i <= (express(s) > 0.86 ? 2 : 1); i++)
          ribbon('stripe', s, () => [side * i * 3.5 - 0.07, side * i * 3.5 + 0.07], 0.029)
    if (district(s + 0.5)) {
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
          if (side === -1 && (h ? lane(s + 0.5) - driveway(s + 0.5, h) < 7 : nearby(s + 0.5, 27)))
            continue
          ribbon(
            'curb',
            s,
            (u) => [lane(u) + side * edge(u) - 0.13, lane(u) + side * edge(u) + 0.13],
            0.085,
          )
        }
      }
      const site = nearby(s + 0.5, 27)
      if (site && !homeAt(site[0])) {
        ribbon('parkingLot', s, (u) => [lane(u) - edge(u) - pad(u), lane(u) - edge(u) + 0.05], 0.037)
        const spot = nearby(s + 0.5, 13)
        if (spot) {
          const delta = local(s) - spot[0]
          for (const side of [-1, 1])
            ribbon(
              'stripe',
              s,
              (u) => [bay(u) + 1.61 * side - 0.048, bay(u) + 1.61 * side + 0.048],
              0.066,
            )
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
          const cut = Math.max(0, 1 - Math.max(0, Math.abs(local(u) - 13360) - 35) / 46)
          const left = riverEdge(u) - 4 - 16 * cut,
            right = riverEdge(u) + 25
          return Array.from({ length: 10 }, (_, i) => left + ((right - left) * i) / 9)
        },
        -2.12,
        true,
      )
    }
    if (Math.abs(local(s + 0.5) - 7340) < 495)
      ribbon('current', s, () => [11, 28, 52, 78, 107], -3.1, true)
  }
}
