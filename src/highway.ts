import { freeway, express } from './network'
import { TOLL_STATIONS } from './mountainNet'
import { coast, district, span, wrap } from './places'
import { isSnow, mod, road, width } from './route'

// Stations on the 32 km loop (metres from the start of each lap).
export const TOLL = 13640
export const CAMERAS = [9700, 16060, 24100, 28400]
export const SIGNALS = [5930, 7850, 11370, 14090, 16970, 19210, 21770, 24650, 27530, 29930]

// Posted speed limit in km/h for every part of the route.
export function limitAt(s: number) {
  const u = wrap(s)
  const plazaDistance = Math.min(...TOLL_STATIONS.map((t) => Math.abs(u - t)))
  if (plazaDistance < 82) return 30
  if (plazaDistance < 185) return 60
  if (freeway(u) > 0.8 || express(u) > 0.8) return 110
  if (district(u)) return 50
  if (isSnow(u) > 0.25) return 60
  if (coast(u)) return 90
  if (u >= 10080 && u < 16320) return 80
  if (u >= 26500) return 70
  return 80
}

export type SpeedSign = { s: number; limit: number }
// A sign pair is placed wherever the posted limit changes.
export const speedSigns: SpeedSign[] = (() => {
  const out: SpeedSign[] = []
  let previous = limitAt(50)
  for (let u = 0; u < span; u += 4) {
    const limit = limitAt(u)
    if (limit === previous) continue
    // Skip short overlaps between a village limit and the mountain or coast limit.
    if (limitAt(u + 70) !== limit) continue
    out.push({ s: (u + 14) % span, limit })
    previous = limit
  }
  return out
})()

// 0 red, 1 amber, 2 green. Each junction has its own offset so a driver meets
// a mix of phases.
export function signalPhase(index: number, t: number) {
  const c = mod(t + index * 6.4, 19)
  return c < 8.5 ? 2 : c < 11 ? 1 : 0
}

type Prop = (kind: string, ...values: number[]) => void

// Road furniture that repeats on every lap: toll canopy, booths, speed limit
// signs and speed camera masts. Sections build it with the rest of the scenery.
export function highwayProps(prop: Prop, start: number, end: number) {
  const place = (station: number) => {
    const s = station + Math.ceil((start - station) / span) * span
    return s >= start && s < end ? s : null
  }
  // Local frame: x along the road width (+ right), fwd along the direction of travel.
  function frame(s: number, d: number) {
    const p = road(s, d),
      a = p.a,
      c = Math.cos(a),
      sn = Math.sin(a)
    return (
      kind: string,
      x: number,
      y: number,
      fwd: number,
      w: number,
      h: number,
      l: number,
      yaw = 0,
      pitch = 0,
      roll = 0,
    ) =>
      prop(kind, p.x + c * x + sn * fwd, p.y + y, p.z + sn * x - c * fwd, -a + yaw, w, h, l, pitch, roll)
  }
  for (const [station, sign] of [
    [13165, 'tollAhead'],
    [13950, 'pont'],
    [15072, 'port'],
    [19095, 'plage'],
    [4660, 'trailTurn'],
    [26876, 'trailTurn'],
    [31100, 'trailTurn'],
    [5780, 'villageTurn'],
    [1085, 'campTurn'],
    [12955, 'mudTurn'],
  ] as const) {
    const s = place(station)
    if (s === null) continue
    const edge = width(s) + 1.95
    const add = frame(s, 0)
    for (const dir of [-1, 1]) add('iron', edge * dir, 3.54, 0, 0.25, 7.4, 0.24)
    add('iron', 0, 7.02, 0, edge * 2, 0.34, 0.31)
    add(sign, 0, 6.29, 0.21, Math.min(10.5, edge * 2 - 0.42), 1.52, 0.12)
  }
  for (const sign of speedSigns) {
    const s = place(sign.s)
    if (s === null) continue
    const edge = width(s) + 2.05
    for (const side of [1, -1]) {
      const add = frame(s, side * edge)
      add('post', 0, 1.45, 0, 0.095, 2.9, 0.095)
      add('limit' + sign.limit, 0, 2.78, 0, 1.18, 1.18, 0.07, side < 0 ? Math.PI : 0)
    }
  }
  for (const station of CAMERAS) {
    const s = place(station)
    if (s === null) continue
    const add = frame(s, width(s) + 1.95)
    add('post', 0, 2.7, 0, 0.18, 5.4, 0.18)
    add('post', -0.9, 5.15, 0, 2.2, 0.14, 0.14)
    add('iron', -1.75, 4.86, 0, 0.42, 0.36, 0.64)
    add('lightbox', -1.75, 4.86, -0.34, 0.22, 0.15, 0.05)
    add('iron', -1.75, 4.62, 0, 0.26, 0.12, 0.42)
  }
  for (const ts of TOLL_STATIONS) {
    const toll = place(ts)
    if (toll !== null) {
      // Physical GLB Indian Highway Toll Plaza renders at each toll station; keep lane stop bars aligned.
      const add = frame(toll, 0)
      for (const side of [-1, 1])
        for (let lane = 0; lane < 3; lane++) {
          const x = side * (2.35 + 4.7 * lane)
          add('stripe', x, 0.048, side * 9.9, 3.65, 0.018, 0.32)
          add('rubber', x, 0.054, side * 7.2, 3.6, 0.064, 0.34)
        }
    }
  }
}
