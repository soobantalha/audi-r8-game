import { TOLL_STATIONS, GAS_STATIONS } from './mountainNet'
import { freeway, express, rampLevel, trailRise, beachAccess, shoreLevel } from './network'
import {
  residences,
  span,
  overlooks,
  turnout,
  district,
  lane,
  pad,
  villageWidth,
  bayHeight,
  markers,
  driveAt,
  driveway,
  driveHalf,
  yard,
  smooth,
} from './places'
export const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const mod = (a: number, b: number) => ((a % b) + b) % b
export const length = span,
  local = (s: number) => mod(s, length)
export const locations = [
  [0, 'Alpine Valley', 'Garage'],
  [420, 'Lake Serein', 'Viewpoint'],
  [760, 'Serein Viaduct', 'Bridge'],
  [1080, 'Silver Pines', 'Forest'],
  [1510, 'Nordlicht Lodge', 'Resort'],
  [1860, 'Arolla Pass', 'Mountain'],
  [2340, 'Eagle Bend', 'Hairpin'],
  [2850, 'Glacier Ridge', 'Snow'],
  [3310, 'Summit Lookout', 'Viewpoint'],
  [3800, 'Icefall Gallery', 'Tunnel'],
  [4180, 'Falcon Ridge', 'Descent'],
  [4674, 'Bois de la Croix', 'Trail'],
  [4820, 'Pine Hollow', 'Forest'],
  [5280, 'Valley Run', 'Meadow'],
  ...markers,
  ...overlooks,
] as const
// Keep save IDs in insertion order. HUD lookups need physical order.
const regions = locations.slice(0, locations.length - overlooks.length).sort((a,b)=>a[0]-b[0])
export const region = (s: number) =>
  local(s) > length - 60
    ? locations[0]
    : regions.reduce(
        (a, v) => (local(s) >= v[0] - 60 ? v : a),
        locations[0] as (typeof locations)[number],
      )
// Cubic Hermite interpolation in arc length. Headings vary independently of grade.
const keys = [
  [0, 0, 0],
  [105, 0, 2],
  [230, -34, 5],
  [410, 23, 8],
  [540, 38, 8],
  [685, 0, 8],
  [840, 0, 8],
  [1020, -46, 9],
  [1170, 24, 18],
  [1270, 43, 22],
  [1430, -5, 25],
  [1580, -12, 26],
  [1750, 38, 29],
  [1900, 74, 46],
  [2080, 88, 67],
  [2190, 82, 82],
  [2300, -72, 94],
  [2470, -85, 112],
  [2580, 65, 127],
  [2740, 73, 146],
  [2860, -44, 155],
  [3000, -60, 173],
  [3150, 3, 186],
  [3280, 14, 194],
  [3410, -25, 194],
  [3520, 4, 188],
  [3680, -42, 168],
  [3760, -40, 159],
  [3910, -40, 140],
  [4050, 11, 123],
  [4160, 63, 112],
  [4320, 69, 90],
  [4450, -65, 78],
  [4590, -63, 60],
  [4730, 35, 44],
  [4970, 61, 25],
  [5130, -42, 13],
  [5350, -40, 7],
  [5460, 12, 2],
  [5600, 0, 0],
  [5750, 29, 12],
  [5950, -9, 34],
  [6400, -4, 72],
  [6820, 4, 95],
  [7100, 43, 109],
  [7330, 57, 103],
  [7540, -35, 116],
  [7780, -21, 143],
  [8200, -16, 181],
  [8460, -11, 194],
  [8580, -10, 188],
  [8890, -14, 139],
  [8980, 0, 126],
  [9040, 0, 121],
  [9230, 0, 106],
  [9500, 0, 92],
  [9790, 0, 79],
  [9960, 0, 66],
  [10020, 0, 61],
  [10100, 8, 56],
  [10460, -23, 55],
  [10740, 21, 53],
  [11060, 12, 49],
  [11320, -6, 47],
  [11840, -2, 44],
  [12300, 6, 41],
  [12650, 25, 38],
  [12950, -27, 36],
  [13260, -9, 34],
  [13460, -9, 32],
  [13700, 20, 31],
  [14050, 4, 27],
  [14560, 7, 24],
  [15000, 2, 21],
  [15300, -33, 20],
  [15580, 0, 18],
  [15910, 25, 17],
  [16340, -32, 16],
  [16640, -45, 20],
  [16940, -10, 18],
  [17440, 2, 10],
  [17950, 6, 9],
  [18210, 35, 5],
  [18400, 25, 3],
  [18700, -14, 3],
  [19100, -18, 3],
  [19680, -11, 3],
  [20200, -8, 3],
  [20500, 14, 4],
  [20840, 16, 7],
  [21080, 16, 7],
  [21360, -12, 4],
  [21640, -23, 3],
  [22240, -18, 3],
  [22800, -10, 3],
  [23150, 18, 4],
  [23400, 24, 15],
  [23680, -6, 25],
  [24000, -18, 19],
  [24480, 5, 4],
  [25120, 1, 3],
  [25680, 8, 3],
  [26000, 22, 3],
  [26400, 3, 6],
  [26700, -53, 32],
  [26950, -20, 52],
  [27200, 50, 64],
  [27440, 30, 71],
  [28000, 22, 87],
  [28560, 29, 92],
  [28760, 7, 100],
  [28880, -6, 110],
  [29120, -6, 113],
  [29280, -18, 116],
  [29460, -55, 108],
  [29720, -14, 91],
  [29900, 3, 89],
  [30400, 7, 71],
  [30940, 3, 55],
  [31150, -33, 34],
  [31370, 26, 25],
  [31600, 53, 16],
  [31860, -10, 5],
  [32000, 0, 0],
]
function spline(s: number, j: number) {
  let i = 1
  while (i < keys.length - 1 && s > keys[i][0]) i++
  const a = keys[i - 1],
    b = keys[i],
    p = keys[i - 2] || a,
    q = keys[i + 1] || b,
    h = b[0] - a[0],
    t = (s - a[0]) / h
  return (
    mix(a[j], b[j], t * t * (3 - 2 * t)) +
    h * t * (1 - t) * (((1 - t) * (b[j] - p[j])) / (b[0] - p[0]) - (t * (q[j] - a[j])) / (q[0] - a[0]))
  )
}
const samples = [] as { x: number; z: number; y: number; a: number; bank: number }[]
let x = 0,
  z = 0
// Level the complete footprint of each rigid infrastructure model before
// integrating the road. Both terrain and vehicle projection use this curve.
const pads = GAS_STATIONS.filter(g=>Math.abs(g.d)<35)
function straight(s:number) {
  const a = spline(s,1)
  for (const station of TOLL_STATIONS) {
    const dist=Math.abs(s-station)
    if (dist<95) return mix(a,spline(station,1),smooth((95-dist)/59))
  }
  return a
}
function grade(s:number){
  const y=spline(s,2)
  for(const t of TOLL_STATIONS)if(Math.abs(s-t)<68)return mix(y,spline(t,2),smooth((68-Math.abs(s-t))/35))
  for(const p of pads)if(Math.abs(s-p.s)<53)return mix(y,spline(p.s,2),smooth((53-Math.abs(s-p.s))/26))
  return y
}
function crossfall(s:number,d:number){
  for(const t of TOLL_STATIONS) if(Math.abs(s-t)<76)return smooth((Math.abs(s-t)-35)/41)
  if(d<0)for(const p of pads)if(Math.abs(s-p.s)<56)return smooth((Math.abs(s-p.s)-27)/29)
  return 1
}
for (let i = 0; i <= length; i++) {
  const a = (straight(i) * Math.PI) / 180
  samples.push({
    x,
    z,
    y: grade(i),
    a,
    bank: clamp((straight(i + 3) - straight(i - 3)) * 0.007, -0.074, 0.074),
  })
  const mid = (straight(i + 0.5) * Math.PI) / 180
  x += Math.sin(mid)
  z -= Math.cos(mid)
}
// A shared height field keeps the tyres, terrace, landscape and road mesh
// together. Blend to a level landing on the ridge, clear of the house steps.
const profile = new Map<number, { center: number; y: number; slope: number }>()
for (const h of residences) {
  const y = (s: number) => {
    const d = driveway(s, h)
    const grade = samples[s].y - d * samples[s].bank - 0.009 * Math.abs(d) + bayHeight(s, d)
    const end = s < h.s ? h.entry : h.exit
    const t = smooth((Math.abs(s - end) - 6) / (Math.abs(h.s - end) - 17))
    return mix(grade, samples[h.s].y + h.rise, t)
  }
  for (let s = h.entry + 1; s < h.exit; s++) {
    const g = (driveway(s + 1, h) - driveway(s - 1, h)) * 0.5
    profile.set(s, {
      center: driveway(s, h),
      y: y(s),
      slope: (0.5 * (y(s + 1) - y(s - 1)) * g) / (1 + g * g),
    })
  }
}
export function estateHeight(s: number, d: number, y: number) {
  if (d >= -28) return y
  const h = driveAt(s)
  if (!h) return y
  const u = local(s),
    j = Math.floor(u),
    p = profile.get(j),
    q = profile.get(j + 1)
  if (!p || !q) return y
  const t = u - j,
    c = mix(p.center, q.center, t)
  const height = mix(p.y, q.y, t) + (d - c) * mix(p.slope, q.slope, t)
  const blend =
    smooth((lane(s) - d - 3) / Math.min(14, Math.max(7, lane(s) - c - 4))) *
    smooth((Math.min(u - h.entry, h.exit - u) - 3) / 13)
  return mix(y, height, blend)
}
export function road(s: number, d = 0) {
  const l = local(s),
    j = Math.floor(l),
    t = l - j,
    k = Math.round((s - l) / length),
    p = samples[j],
    q = samples[j + 1]
  const a = mix(p.a, q.a, t),
    bank = mix(p.bank, q.bank, t), flat = d ? crossfall(l,d) : 1
  return {
    x: mix(p.x, q.x, t) + k * samples[length].x + Math.cos(a) * d,
    z: mix(p.z, q.z, t) + k * samples[length].z + Math.sin(a) * d,
    y:
      flat<1 ? mix(p.y,q.y,t) - (d*bank+0.009*Math.abs(d))*flat : d > 5.6 && beachAccess(s)
        ? shoreLevel(s, d, mix(p.y, q.y, t) - d * bank - 0.009 * d)
        : estateHeight(
            s,
            d,
            mix(p.y, q.y, t) -
              d * bank -
              0.009 * Math.abs(d) +
              (d < -5 ? bayHeight(s, d) + rampLevel(s, d) + trailRise(s, d) : 0),
          ),
    a,
    bank,
  }
}
export function project(x: number, z: number, s: number) {
  for (let n = 0; n < 3; n++) {
    const p = road(s)
    const dx=x-p.x, dz=z-p.z, sn=Math.sin(p.a), cs=Math.cos(p.a)
    const along=dx*sn-dz*cs
    if (Math.abs(along)<0.00001) break
    const j=Math.floor(local(s)), scale=1-(samples[j+1].a-samples[j].a)*(dx*cs+dz*sn)
    s += clamp(along / Math.max(.32,scale), -10, 10)
  }
  const p = road(s)
  return { s, d: (x - p.x) * Math.cos(p.a) + (z - p.z) * Math.sin(p.a) }
}
export const tunnel = (s: number) =>
  (local(s) >= 3744 && local(s) < 3904) || (local(s) >= 28880 && local(s) < 29120)
export const bridge = (s: number) =>
  (local(s) >= 672 && local(s) <= 848) ||
  local(s) > 13340 && local(s)<13440 ||
  Math.abs(local(s) - 20960) < 104
export const width = (s: number) =>
  (local(s) > 5600 ? (district(s) ? 4.2 : local(s) > 26500 ? 3.6 : 4.73) : 5.15) -
  0.92 * clamp((road(s).y - 55) / 38) +
  freeway(s) * 3.96 +
  express(s) * 6.35
// Serein Scenic Spur runs over the water and rejoins the lakeside route.
export function spur(s: number) {
  const u = local(s)
  return u < 480 || u > 912 ? 0 : 1.42 + 23 * Math.sin((Math.PI * (u - 480)) / 432) ** 2
}
export function corridor(s: number, d: number) {
  const b = spur(s),
    main = limit(s)
  if (!b) {
    const l = lane(s),
      high = main + turnout(s)
    if (!l) return [-main, high]
    const side = villageWidth(s) - 0.8
    let left = l - side - pad(s)
    const h = d < l + 2 ? driveAt(s) : undefined
    if (h) {
      const center = driveway(s, h),
        half = driveHalf(s, h) - 0.85
      const min = center - half - 5.7 * yard(s, h),
        max = center + half + 3.9 * yard(s, h)
      if (max >= left - 1.75) left = Math.min(left, min)
      else if (d < (left + max) * 0.5) return [min, max]
    }
    if (l > -width(s) - villageWidth(s) + 0.22) return [Math.min(left, -main), high]
    return d < (l + side - main) * 0.5 ? [left, l + side] : [-main, high]
  }
  if (b < 10.4) return [-main, Math.max(main, b + 3.15)]
  return d > b * 0.5 ? [b - 3.15, b + 3.15] : [-main, main]
}
export const onSpur = (s: number, d: number) => spur(s) > 0 && d > Math.max(5, spur(s) / 2)
export const limit = (s: number) => width(s) + (tunnel(s) ? 0.03 : bridge(s) ? -0.33 : 0.38)
export const isSnow = (s: number) => clamp((road(s).y - 132) / 28)
export const milestones = (s: number) =>
  locations.map(([km, n, t]) => ({ s: km + length * Math.floor((s + 80) / length), n, t }))
export const modes = [
  {
    name: 'Open World',
    desc: 'Port Azur · Fuel · Toll · Summits',
    start: 22690,
    end: 0,
    gold: 0,
    xp: 0,
  },
  {
    name: 'Mountain Drive',
    desc: 'From Lake Serein through Silver Pines to the lodge.',
    start: 390,
    end: 1510,
    gold: 0,
    xp: 160,
  },
  {
    name: 'Time Trial',
    desc: 'Race the lakeside clock through six gates.',
    start: 0,
    end: 1080,
    gold: 40,
    xp: 240,
  },
  {
    name: 'Hill Climb',
    desc: 'Master the switchbacks to Summit Lookout.',
    start: 1750,
    end: 3310,
    gold: 72,
    xp: 320,
  },
  {
    name: 'Downhill Challenge',
    desc: 'Control the descent from the summit to Pine Hollow.',
    start: 3310,
    end: 4820,
    gold: 62,
    xp: 300,
  },
  {
    name: 'Precision Driving',
    desc: 'Weave through six pairs of cones.',
    start: 0,
    end: 210,
    gold: 25,
    xp: 240,
  },
  {
    name: 'Cinematic Cruise',
    desc: 'Tracking shots, sweeping curves and a golden-hour drive.',
    start: 420,
    end: 0,
    gold: 0,
    xp: 0,
  },
]
export function gates(mode: number) {
  const m = modes[mode]
  return m.end === 0
    ? []
    : Array.from({ length: 6 }, (_, i) => ({
        s: mode === 5 ? [30, 62, 94, 126, 158, 210][i] : mix(m.start, m.end, (i + 1) / 6),
        d: mode === 5 && i < 5 ? (i % 2 ? -2 : 2) : 0,
      }))
}
