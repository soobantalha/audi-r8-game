// Unified off-road mountain network, Mountain-Top Village (Hameau des Cimes),
// scenic viewpoints, camping grounds, and highway turnout pads (Gas Station / Toll Plaza).
// Single source of truth used by terrain carving, road ribbons, vehicle physics,
// guard-rail openings, scenery placement, and the world map.

export type SurfaceKind = 'asphalt' | 'gravel' | 'dirt' | 'mud' | 'rock' | 'grass' | 'sand' | 'stone' | 'snow'
export type MountainRoadDef = {
  id: string
  name: string
  surface: 'gravel' | 'dirt' | 'mud' | 'rock' | 'stone'
  halfWidth: number
  /** Control points expressed relative to a highway anchor (s, d, dy) so every branch
   *  connects cleanly to the exact highway elevation and repeats cleanly per lap. */
  anchorS: number
  points: [ds: number, dd: number, dy: number][]
  /** Optional smooth junction flags where guardrail opens */
  openStart?: 'left' | 'right'
  openEnd?: 'left' | 'right'
  category: 'mountain' | 'offroad' | 'village' | 'trail' | 'scenic'
}

// Multiple 6-lane Toll Plazas across the 32 km loop (all using the Indian Highway Toll GLB)
export const TOLL_STATION = 13640
export const TOLL_STATIONS = [10500, 13640, 23200] as const
// 6 AURÉVOLT FUEL stations spaced across Alpine, River, Coast & Forest regions (all auto-refuel!)
export const GAS_STATIONS = [
  { s: 5300, side: -1 as const, d: -24, name: 'AURÉVOLT Fuel · Valley Run', length: 62, depth: 34, yaw: 0 },
  { s: 11480, side: -1 as const, d: -58.2, name: 'AURÉVOLT Fuel · Source Est', length: 58, depth: 34, yaw: 0 },
  { s: 13290, side: -1 as const, d: -24, name: 'AURÉVOLT Fuel · Rivière', length: 68, depth: 36, yaw: 0 },
  { s: 17300, side: -1 as const, d: -57.36, name: 'AURÉVOLT Fuel · Mont Olive', length: 58, depth: 34, yaw: 0 },
  { s: 22800, side: -1 as const, d: -24, name: 'AURÉVOLT Fuel · Port Azur', length: 62, depth: 34, yaw: 0 },
  { s: 28280, side: -1 as const, d: -48.89, name: 'AURÉVOLT Fuel · Aire du Bois', length: 48, depth: 24, yaw: 0 },
] as const

// Both station LODs have pump banks around local x=0 and x=±11.
// Put GPS arrivals in the open drive-through aisle with space behind for the chase camera.
export const forecourtScale=(offset:number)=>Math.abs(offset)<35?.62:.38
export const fuelAisle=(offset:number)=>offset+18.9*forecourtScale(offset)

export function tollBulge(s: number) {
  const u = ((s % 32000) + 32000) % 32000
  let best = 0
  for (let i = 0; i < TOLL_STATIONS.length; i++) {
    const dx = Math.abs(u - TOLL_STATIONS[i])
    if (dx >= 120) continue
    const t = Math.max(0, Math.min(1, (120 - dx) / 72))
    const v = t * t * (3 - 2 * t)
    if (v > best) best = v
  }
  return best
}

export function gasForecourt(s: number) {
  const u = ((s % 32000) + 32000) % 32000
  let best = 0
  for (const st of GAS_STATIONS) {
    // Highway-adjacent flagship pads carve right off the main carriageway
    if (Math.abs(st.d) > 35) continue
    const dx = Math.abs(u - st.s)
    if (dx >= 58) continue
    const t = Math.max(0, Math.min(1, (58 - dx) / 22))
    const v = t * t * (3 - 2 * t)
    if (v > best) best = v
  }
  return best
}

// Mountain-Top Village houses & scenic destinations anchored relative to their branch roads
export type VillageHouse = {
  id: string
  name: string
  branchId: string
  sOff: number // offset along branch (0..1)
  side: -1 | 1
  style: 'chalet' | 'stone' | 'timber' | 'balcony'
  stories: 1 | 2
  driveLen: number
}

export type MountainPOI = {
  id: string
  name: string
  kind: 'Village' | 'Viewpoint' | 'Camp' | 'Waterfall' | 'Cabin' | 'Parking'
  s: number
  d: number
  dy: number
}

// Rich interconnected mountain road network branching LEFT and RIGHT off the main highway!
// Kept clear of water basins (river/coast are on +d right side from 10080..26400, lake at 0..950).
export const MOUNTAIN_BRANCHES: MountainRoadDef[] = [
  // 1. Flagship RIGHT-side alpine climb on DEAD-STRAIGHT highway stretch (s=9220..9920, a=0.000)!
  // Leads via switchbacks to flat Mountain-Top Village plateau (Hameau des Cimes) with zero curve distortion.
  {
    id: 'summit-village-west',
    name: 'Route du Hameau',
    surface: 'stone',
    halfWidth: 3.15,
    anchorS: 9220,
    openStart: 'right',
    openEnd: 'right',
    category: 'mountain',
    points: [
      [0, 4.8, 0],
      [48, 20, 2.2],
      [100, 40, 6.2],
      [152, 58, 11.4],
      [205, 68, 16.5],
      [245, 72, 18.2],
      [280, 74, 19.7], // Village West Entry (s=9500)
      [355, 74, 23.0], // Village Square (Hameau des Cimes, s=9575)
      [430, 74, 26.0], // Village East Exit (s=9650)
      [475, 70, 22.8],
      [525, 60, 17.5],
      [575, 44, 11.4],
      [625, 24, 5.2],
      [670, 12, 1.8],
      [700, 4.8, 0],
    ],
  },
  // 2. RIGHT-side cliffside & forest dirt track overlooking Alpine Valley -> Lake & Camp
  {
    id: 'lake-camp-east',
    name: 'Piste du Lac & Camp',
    surface: 'dirt',
    halfWidth: 2.7,
    anchorS: 1090,
    openStart: 'right',
    openEnd: 'right',
    category: 'offroad',
    points: [
      [0, 5.2, 0],
      [55, 22, 3.2],
      [115, 48, 8.8],
      [175, 68, 13.5],
      [245, 72, 15.8], // Scenic Lake Viewpoint & Camp clearing
      [310, 58, 12.2],
      [365, 38, 6.6],
      [420, 18, 2.2],
      [470, 5.2, 0],
    ],
  },
  // 3. RIGHT-side rocky uphill trail branching cleanly East out of Hameau des Cimes to Eagle Summit Viewpoint
  {
    id: 'eagle-ridge-rock',
    name: 'Sentier de l’Aigle',
    surface: 'rock',
    halfWidth: 2.5,
    anchorS: 9220,
    category: 'offroad',
    points: [
      [430, 74, 26.0],
      [460, 88, 28.5],
      [490, 100, 31.2],
      [515, 104, 33.4], // High viewpoint summit pad (s=9735, d=104)
      [545, 92, 29.0],
      [560, 72, 22.2],
      [525, 60, 17.5], // Reconnects cleanly to Village descent!
    ],
  },
  // 4. LEFT-side muddy forest logging track before Péage (start-game discovery!)
  {
    id: 'river-mud-track',
    name: 'Chemin de Boue',
    surface: 'mud',
    halfWidth: 2.65,
    anchorS: 12840,
    openStart: 'left',
    openEnd: 'left',
    category: 'trail',
    points: [
      [0, -4.8, 0],
      [48, -22, 2.4],
      [104, -46, 6.2],
      [164, -56, 8.8],
      [226, -48, 6.0],
      [278, -26, 2.1],
      [318, -4.8, 0],
    ],
  },
  // 5. RIGHT-side mountain lookout near Alpine Valley start / Silver Pines
  {
    id: 'silver-ridge-east',
    name: 'Crête des Sapins',
    surface: 'gravel',
    halfWidth: 2.8,
    anchorS: 1580,
    openStart: 'right',
    openEnd: 'right',
    category: 'scenic',
    points: [
      [0, 5.1, 0],
      [45, 19, 4.1],
      [95, 44, 11.4],
      [150, 58, 18.2],
      [215, 52, 21.0], // Hilltop cabin & viewpoint
      [270, 34, 15.2],
      [320, 14, 6.4],
      [365, 5.1, 0],
    ],
  },
  // 6. RIGHT-side mountain forest loop above Bois Clair (26950..27480)
  {
    id: 'bois-clair-east',
    name: 'Boucle du Belvédère Est',
    surface: 'dirt',
    halfWidth: 2.7,
    anchorS: 26900,
    openStart: 'right',
    openEnd: 'right',
    category: 'mountain',
    points: [
      [0, 4.2, 0],
      [60, 20, 5.4],
      [125, 48, 13.2],
      [195, 74, 21.8],
      [265, 68, 25.0],
      [325, 48, 17.5],
      [385, 22, 6.9],
      [445, 4.2, 0],
    ],
  },
  // 7. RIGHT-side high alpine gravel spur overlooking Return Valley (30900..31450)
  {
    id: 'pine-crest-east',
    name: 'Route des Crêtes',
    surface: 'gravel',
    halfWidth: 2.8,
    anchorS: 30920,
    openStart: 'right',
    openEnd: 'right',
    category: 'scenic',
    points: [
      [0, 4.6, 0],
      [65, 22, 4.0],
      [135, 52, 11.2],
      [210, 62, 15.6],
      [285, 44, 10.4],
      [350, 20, 3.8],
      [410, 4.6, 0],
    ],
  },
  // 8. RIGHT-side forest mud track near Route des Alpes (5150..5650)
  {
    id: 'alpine-mud-east',
    name: 'Piste des Sources Est',
    surface: 'mud',
    halfWidth: 2.6,
    anchorS: 5160,
    openStart: 'right',
    openEnd: 'right',
    category: 'trail',
    points: [
      [0, 5.0, 0],
      [52, 22, 3.0],
      [115, 46, 7.6],
      [182, 54, 9.8],
      [246, 40, 6.4],
      [304, 18, 2.2],
      [356, 5.0, 0],
    ],
  },
  // 9. LEFT-side mountain pass overlook loop above Belvédère (8650..9220)
  {
    id: 'belvedere-pass-west',
    name: 'Chemin du Col',
    surface: 'rock',
    halfWidth: 2.6,
    anchorS: 8660,
    openStart: 'right',
    openEnd: 'right',
    category: 'mountain',
    points: [
      [0, 4.8, 0],
      [60, 24, 5.5],
      [125, 58, 15.0],
      [195, 78, 22.8],
      [265, 62, 19.2],
      [330, 34, 9.4],
      [395, 14, 2.6],
      [455, 4.8, 0],
    ],
  },
  // 10. Village internal cobblestone loop road inside Hameau des Cimes (s=9500..9650, d=74..94)
  {
    id: 'hameau-upper-lane',
    name: 'Hameau des Cimes',
    surface: 'stone',
    halfWidth: 2.85,
    anchorS: 9220,
    category: 'village',
    points: [
      [280, 74, 19.7],
      [305, 90, 20.8],
      [355, 94, 23.0],
      [405, 90, 25.0],
      [430, 74, 26.0],
    ],
  },
]

export const MOUNTAIN_POIS: MountainPOI[] = [
  { id: 'hameau', name: 'Hameau des Cimes', kind: 'Village', s: 9575, d: 74, dy: 23.0 },
  { id: 'eagle-vp', name: 'Eagle Summit Viewpoint', kind: 'Viewpoint', s: 9735, d: 104, dy: 31.0 },
  { id: 'lake-camp', name: 'Serein Lake & Camp', kind: 'Camp', s: 1335, d: 72, dy: 15.8 },
  { id: 'silver-cabin', name: 'Silver Ridge Cabin', kind: 'Cabin', s: 1795, d: 52, dy: 21.0 },
  { id: 'mud-hollow', name: 'Rivière Mud Track', kind: 'Parking', s: 13004, d: -56, dy: 8.8 },
  { id: 'bois-vp', name: 'East Valley Overlook', kind: 'Viewpoint', s: 27165, d: 68, dy: 25.0 },
  { id: 'crest-vp', name: 'Pine Crest Lookout', kind: 'Viewpoint', s: 31130, d: 62, dy: 15.6 },
  { id: 'col-vp', name: 'Belvédère High Pass', kind: 'Viewpoint', s: 8855, d: 78, dy: 22.8 },
  { id: 'alpine-camp', name: 'Alpine Stream Camp', kind: 'Camp', s: 5342, d: 54, dy: 9.8 },
]

export const VILLAGE_HOUSES: VillageHouse[] = [
  {
    id: 'hc-1',
    name: 'Chalet du Soleil',
    branchId: 'summit-village-west',
    sOff: 0.45,
    side: -1,
    style: 'chalet',
    stories: 2,
    driveLen: 7.5,
  },
  {
    id: 'hc-2',
    name: 'Maison Roche',
    branchId: 'summit-village-west',
    sOff: 0.51,
    side: -1,
    style: 'stone',
    stories: 2,
    driveLen: 7.5,
  },
  {
    id: 'hc-3',
    name: 'Refuge des Pins',
    branchId: 'summit-village-west',
    sOff: 0.57,
    side: -1,
    style: 'timber',
    stories: 1,
    driveLen: 7.5,
  },
  {
    id: 'hc-4',
    name: 'Auberge du Col',
    branchId: 'hameau-upper-lane',
    sOff: 0.25,
    side: 1,
    style: 'balcony',
    stories: 2,
    driveLen: 7.5,
  },
  {
    id: 'hc-5',
    name: 'Villa Alpine',
    branchId: 'hameau-upper-lane',
    sOff: 0.5,
    side: 1,
    style: 'stone',
    stories: 2,
    driveLen: 7.5,
  },
  {
    id: 'hc-6',
    name: 'Cabane Fleur',
    branchId: 'hameau-upper-lane',
    sOff: 0.75,
    side: 1,
    style: 'chalet',
    stories: 1,
    driveLen: 7.5,
  },
]

// Helper: Catmull-Rom interpolation in (ds, dd, dy)
function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t,
    t3 = t2 * t
  return (
    0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  )
}

export type BranchSample = {
  s: number // approx highway station
  d: number // offset from highway centreline
  dy: number // elevation above highway anchor
  hw: number // half width
  surface: MountainRoadDef['surface']
  id: string
}

// Fast lookup: check whether a highway station has a guardrail opening on left (-1) or right (+1)
const OPENINGS: { s: number; side: -1 | 1 }[] = []
for (const b of MOUNTAIN_BRANCHES) {
  const first = b.points[0]
  const last = b.points[b.points.length - 1]
  if (b.openStart) OPENINGS.push({ s: b.anchorS + first[0], side: b.openStart === 'left' ? -1 : 1 })
  if (b.openEnd) OPENINGS.push({ s: b.anchorS + last[0], side: b.openEnd === 'left' ? -1 : 1 })
}
for(const pump of GAS_STATIONS)if(Math.abs(pump.d)<35)
  for(const off of [-22,0,22])OPENINGS.push({s:pump.s+off,side:-1})

export function hasMountainExit(s: number, side: -1 | 1) {
  const u = ((s % 32000) + 32000) % 32000
  for (let i = 0; i < OPENINGS.length; i++) {
    const o = OPENINGS[i]
    if (o.side === side) {
      let dist = Math.abs(u - o.s)
      if (dist > 16000) dist = 32000 - dist
      if (dist < 30) return true
    }
  }
  return false
}

// Sample a mountain branch smoothly in (s, d, dy) space (parameter t in [0, 1])
export function sampleBranchSD(b: MountainRoadDef, t: number): { s: number; d: number; dy: number } {
  const pts = b.points
  const n = pts.length - 1
  const u = Math.max(0, Math.min(n, t * n))
  const i = Math.min(n - 1, Math.floor(u))
  const f = u - i
  const p0 = pts[Math.max(0, i - 1)]
  const p1 = pts[i]
  const p2 = pts[i + 1]
  const p3 = pts[Math.min(n, i + 2)]
  return {
    s: b.anchorS + catmull(p0[0], p1[0], p2[0], p3[0], f),
    d: catmull(p0[1], p1[1], p2[1], p3[1], f),
    dy: catmull(p0[2], p1[2], p2[2], p3[2], f),
  }
}

// The map uses the same sampled splines as the tyre contacts.
export function branchOffset(id: string, s: number): number {
  const u = ((s % 32000) + 32000) % 32000
  const b = MOUNTAIN_BRANCHES.find((b) => b.id === id)
  if (!b) return 0
  if (u < b.anchorS + b.points[0][0] || u > b.anchorS + Math.max(...b.points.map((p) => p[0]))) {
    return b.openStart ? 0 : branchOffset('summit-village-west', s)
  }
  let low = 0,
    high = b.id === 'eagle-ridge-rock' ? 5 / 6 : 1
  for (let n = 0; n < 13; n++) {
    const t = (low + high) * 0.5
    if (sampleBranchSD(b, t).s < u) low = t
    else high = t
  }
  return sampleBranchSD(b, (low + high) * 0.5).d
}

// Pre-sampled spatial grid in (s, d) space for ultra-fast O(1) queries at 120Hz physics & terrain meshing!
type SegSD = {
  s0: number
  d0: number
  dy0: number
  s1: number
  d1: number
  dy1: number
  len2: number
  hw: number
  surface: MountainRoadDef['surface']
  id: string
  category: MountainRoadDef['category']
}

const sdBins = new Map<number, SegSD[]>()
const sdKey = (si: number, di: number) => si * 1000 + di

export const BRANCH_SEGMENTS: SegSD[] = []
for (const b of MOUNTAIN_BRANCHES) {
  const steps = (b.points.length - 1) * 32
  let prev = sampleBranchSD(b, 0)
  for (let k = 1; k <= steps; k++) {
    const cur = sampleBranchSD(b, k / steps)
    const ds = cur.s - prev.s
    const dd = cur.d - prev.d
    const seg: SegSD = {
      s0: prev.s,
      d0: prev.d,
      dy0: prev.dy,
      s1: cur.s,
      d1: cur.d,
      dy1: cur.dy,
      len2: ds * ds + dd * dd || 1,
      hw: b.halfWidth,
      surface: b.surface,
      id: b.id,
      category: b.category,
    }
    BRANCH_SEGMENTS.push(seg)
    const pad = b.halfWidth + 24
    const sMin = Math.floor((Math.min(prev.s, cur.s) - pad) / 32)
    const sMax = Math.floor((Math.max(prev.s, cur.s) + pad) / 32)
    const dMin = Math.floor((Math.min(prev.d, cur.d) - pad) / 32)
    const dMax = Math.floor((Math.max(prev.d, cur.d) + pad) / 32)
    for (let si = sMin; si <= sMax; si++) {
      for (let di = dMin; di <= dMax; di++) {
        const key = sdKey(si, di)
        let arr = sdBins.get(key)
        if (!arr) sdBins.set(key, (arr = []))
        arr.push(seg)
      }
    }
    prev = cur
  }
}

export type MountainHit = {
  dist: number
  hw: number
  dy: number
  surface: MountainRoadDef['surface']
  id: string
  blend: number // 1 on road surface, smooth 0 beyond shoulder
}

/** O(1) query in highway-relative (s, d) space. Works cleanly everywhere on the 32km loop. */
export function queryMountainSD(s: number, d: number, maxReach = 20): MountainHit | null {
  const u = ((s % 32000) + 32000) % 32000
  const list = sdBins.get(sdKey(Math.floor(u / 32), Math.floor(d / 32)))
  if (!list) return null
  let bestDist = maxReach * maxReach
  let best: SegSD | null = null
  let bestT = 0
  for (let i = 0; i < list.length; i++) {
    const seg = list[i]
    const ds = seg.s1 - seg.s0
    const dd = seg.d1 - seg.d0
    const t = Math.max(0, Math.min(1, ((u - seg.s0) * ds + (d - seg.d0) * dd) / seg.len2))
    const ps = seg.s0 + ds * t
    const pd = seg.d0 + dd * t
    const dist = (u - ps) ** 2 + (d - pd) ** 2
    if (dist < bestDist) {
      bestDist = dist
      best = seg
      bestT = t
    }
  }
  if (!best) return null
  bestDist = Math.sqrt(bestDist)
  const dy = best.dy0 + (best.dy1 - best.dy0) * bestT
  const shoulder = best.hw + 24
  if (bestDist >= shoulder) return null
  const w = Math.max(0, Math.min(1, (shoulder - bestDist) / 20))
  return {
    dist: bestDist,
    hw: best.hw,
    dy,
    surface: best.surface,
    id: best.id,
    blend: w * w * (3 - 2 * w),
  }
}

/** Also check flat plateau around Hameau des Cimes village center so every house driveway is drivable! */
export function villagePlateau(s: number, d: number): { dy: number; blend: number } | null {
  const u = ((s % 32000) + 32000) % 32000
  // Keep the complete footprint of both rows of houses on the terrace.
  const ds = Math.abs(u-9575)
  const dd = Math.abs(d-84)
  if(ds>=118 || dd>=49)return null
  const w=Math.min(1,(118-ds)/48,(49-dd)/17)
  return { dy: 23.0, blend: w * w * (3 - 2 * w) }
}
