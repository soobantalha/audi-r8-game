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

// Toll Plaza widening centred at TOLL = 13640 (matching the 6-lane Indian highway toll GLB)
export const TOLL_STATION = 13640
// Flagship AURÉVOLT FUEL station forecourt right before the toll plaza (visible on Start Game!)
// plus second station near Source Est (11480) and Station Olive (17300)
export const GAS_STATIONS = [
  { s: 13290, side: -1 as const, d: -21, name: 'AURÉVOLT Fuel · Rivière', length: 68, depth: 36, yaw: 0 },
  { s: 11480, side: -1 as const, d: -64, name: 'AURÉVOLT Fuel · Source Est', length: 58, depth: 34, yaw: 0 },
  { s: 17300, side: -1 as const, d: -64, name: 'AURÉVOLT Fuel · Mont Olive', length: 58, depth: 34, yaw: 0 },
] as const

export function tollBulge(s: number) {
  const u = ((s % 32000) + 32000) % 32000
  const dx = Math.abs(u - TOLL_STATION)
  if (dx >= 120) return 0
  const t = Math.max(0, Math.min(1, (120 - dx) / 72))
  return t * t * (3 - 2 * t)
}

export function gasForecourt(s: number) {
  const u = ((s % 32000) + 32000) % 32000
  const st = GAS_STATIONS[0] // flagship right beside main highway
  const dx = Math.abs(u - st.s)
  if (dx >= 58) return 0
  const t = Math.max(0, Math.min(1, (58 - dx) / 22))
  return t * t * (3 - 2 * t)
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
  // 1. Flagship LEFT climb near Val Fleuri -> Hairpin switchbacks -> Mountain-Top Village (Hameau des Cimes) -> reconnects!
  // Kept strictly inside [-116, 0] so terrainHeight() always carves solid sloping mountain terrain with zero gaps!
  {
    id: 'summit-village-west',
    name: 'Route du Hameau',
    surface: 'gravel',
    halfWidth: 3.1,
    anchorS: 6960,
    openStart: 'left',
    openEnd: 'left',
    category: 'mountain',
    points: [
      [0, -4.5, 0],
      [45, -18, 1.8],
      [95, -36, 4.8],
      [150, -58, 9.2],
      [205, -76, 13.5],
      [255, -66, 16.4], // Switchback 1
      [300, -84, 19.2],
      [350, -96, 21.8],
      [395, -100, 22.8], // Mountain-Top Village West Entry
      [445, -98, 23.0], // Village Square (Hameau des Cimes overlooking Lac du Col!)
      [505, -96, 22.8], // Village East
      [555, -84, 19.6],
      [605, -68, 15.2], // Switchback 2 descent
      [655, -76, 11.4],
      [700, -54, 7.2],
      [740, -28, 3.2],
      [770, -14, 1.0],
      [795, -4.5, 0],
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
  // 3. LEFT-side rocky uphill trail branching out of Hameau des Cimes to Eagle Summit Viewpoint
  {
    id: 'eagle-ridge-rock',
    name: 'Sentier de l’Aigle',
    surface: 'rock',
    halfWidth: 2.45,
    anchorS: 6960,
    category: 'offroad',
    points: [
      [445, -98, 23.0],
      [470, -106, 25.4],
      [510, -114, 28.2],
      [555, -118, 30.8],
      [600, -114, 32.0], // High viewpoint summit pad
      [635, -104, 29.0],
      [655, -88, 22.0],
      [605, -68, 15.2], // Reconnects cleanly to Village descent!
    ],
  },
  // 4. LEFT-side muddy forest logging track before Péage (start-game discovery!)
  {
    id: 'river-mud-track',
    name: 'Chemin de Boue',
    surface: 'mud',
    halfWidth: 2.65,
    anchorS: 12960,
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
      [270, 34, 13.8],
      [320, 14, 5.2],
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
    openStart: 'left',
    openEnd: 'left',
    category: 'mountain',
    points: [
      [0, -4.8, 0],
      [60, -24, 5.5],
      [125, -58, 15.0],
      [195, -78, 22.8],
      [265, -62, 19.2],
      [330, -34, 9.4],
      [395, -14, 2.6],
      [455, -4.8, 0],
    ],
  },
  // 10. Village internal loop road inside Hameau des Cimes
  {
    id: 'hameau-upper-lane',
    name: 'Hameau des Cimes',
    surface: 'stone',
    halfWidth: 3.0,
    anchorS: 6960,
    category: 'village',
    points: [
      [395, -100, 22.8],
      [420, -108, 23.0],
      [455, -112, 23.0],
      [490, -108, 22.9],
      [505, -96, 22.8],
    ],
  },
]

export const MOUNTAIN_POIS: MountainPOI[] = [
  { id: 'hameau', name: 'Hameau des Cimes', kind: 'Village', s: 7405, d: -98, dy: 23.0 },
  { id: 'eagle-vp', name: 'Eagle Summit Viewpoint', kind: 'Viewpoint', s: 7560, d: -114, dy: 32.0 },
  { id: 'lake-camp', name: 'Serein Lake & Camp', kind: 'Camp', s: 1335, d: 72, dy: 15.8 },
  { id: 'silver-cabin', name: 'Silver Ridge Cabin', kind: 'Cabin', s: 1795, d: 52, dy: 21.0 },
  { id: 'mud-hollow', name: 'Rivière Mud Track', kind: 'Parking', s: 13124, d: -56, dy: 8.8 },
  { id: 'bois-vp', name: 'East Valley Overlook', kind: 'Viewpoint', s: 27165, d: 68, dy: 25.0 },
  { id: 'crest-vp', name: 'Pine Crest Lookout', kind: 'Viewpoint', s: 31130, d: 62, dy: 15.6 },
  { id: 'col-vp', name: 'Belvédère High Pass', kind: 'Viewpoint', s: 8855, d: -78, dy: 22.8 },
  { id: 'alpine-camp', name: 'Alpine Stream Camp', kind: 'Camp', s: 5342, d: 54, dy: 9.8 },
]

export const VILLAGE_HOUSES: VillageHouse[] = [
  { id: 'hc-1', name: 'Chalet du Soleil', branchId: 'summit-village-west', sOff: 0.48, side: -1, style: 'chalet', stories: 2, driveLen: 9 },
  { id: 'hc-2', name: 'Maison Roche', branchId: 'summit-village-west', sOff: 0.54, side: -1, style: 'stone', stories: 2, driveLen: 8.5 },
  { id: 'hc-3', name: 'Refuge des Pins', branchId: 'summit-village-west', sOff: 0.51, side: 1, style: 'timber', stories: 1, driveLen: 8 },
  { id: 'hc-4', name: 'Auberge du Col', branchId: 'hameau-upper-lane', sOff: 0.25, side: -1, style: 'balcony', stories: 2, driveLen: 9.5 },
  { id: 'hc-5', name: 'Villa Alpine', branchId: 'hameau-upper-lane', sOff: 0.52, side: -1, style: 'stone', stories: 2, driveLen: 9 },
  { id: 'hc-6', name: 'Cabane Fleur', branchId: 'hameau-upper-lane', sOff: 0.78, side: -1, style: 'chalet', stories: 1, driveLen: 8.5 },
]

// Helper: Catmull-Rom interpolation in (ds, dd, dy)
function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t, t3 = t2 * t
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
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
// Also open left guardrail for the flagship Gas Station forecourt
OPENINGS.push({ s: GAS_STATIONS[0].s - 22, side: -1 }, { s: GAS_STATIONS[0].s, side: -1 }, { s: GAS_STATIONS[0].s + 22, side: -1 })

export function hasMountainExit(s: number, side: -1 | 1) {
  const u = ((s % 32000) + 32000) % 32000
  for (let i = 0; i < OPENINGS.length; i++) {
    const o = OPENINGS[i]
    if (o.side === side) {
      let dist = Math.abs(u - o.s)
      if (dist > 16000) dist = 32000 - dist
      if (dist < 18) return true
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

// Pre-sampled spatial grid in (s, d) space for ultra-fast O(1) queries at 120Hz physics & terrain meshing!
type SegSD = {
  s0: number; d0: number; dy0: number
  s1: number; d1: number; dy1: number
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
  const steps = Math.max(24, b.points.length * 6)
  let prev = sampleBranchSD(b, 0)
  for (let k = 1; k <= steps; k++) {
    const cur = sampleBranchSD(b, k / steps)
    const ds = cur.s - prev.s
    const dd = cur.d - prev.d
    const seg: SegSD = {
      s0: prev.s, d0: prev.d, dy0: prev.dy,
      s1: cur.s, d1: cur.d, dy1: cur.dy,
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
  let bestDist = maxReach
  let best: SegSD | null = null
  let bestT = 0
  for (let i = 0; i < list.length; i++) {
    const seg = list[i]
    const ds = seg.s1 - seg.s0
    const dd = seg.d1 - seg.d0
    const t = Math.max(0, Math.min(1, ((u - seg.s0) * ds + (d - seg.d0) * dd) / seg.len2))
    const ps = seg.s0 + ds * t
    const pd = seg.d0 + dd * t
    const dist = Math.hypot(u - ps, d - pd)
    if (dist < bestDist) {
      bestDist = dist
      best = seg
      bestT = t
    }
  }
  if (!best) return null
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
  const ds = (u - 7405) / 115
  const dd = (d + 102) / 36
  const r2 = ds * ds + dd * dd
  if (r2 >= 1) return null
  const w = Math.max(0, Math.min(1, (1 - Math.sqrt(r2)) / 0.45))
  return { dy: 23.0, blend: w * w * (3 - 2 * w) }
}
