import { SIGNALS, limitAt, signalPhase } from './highway'
import { TOLL_STATIONS } from './mountainNet'
import { district, entries, lane, smooth, wrap, bay, span } from './places'
import { ramp, freeway, express } from './network'
import { clamp, road, width } from './route'

export type Driver = {
  dir: number
  s: number
  speed: number
  length: number
  pace: number
  kind: string
  d?: number
  wait?: number
  visited?: number
  passing?: number
  turn?: number
}
export const destinations = entries.filter((e) =>
  ['Petrol', 'Resort', 'Hotel', 'Restaurant', 'Café', 'Square', 'Park', 'Shops', 'Service'].includes(
    e[2],
  ),
)
const zoneStops=new Map<number,typeof destinations>()
export function itinerary(u: Driver, index: number, s = u.s) {
  const zone = district(s)
  if (!zone || u.dir !== -1 || index % 3 === 2 || !['car', 'suv', 'van'].includes(u.kind)) return
  let stops=zoneStops.get(zone[0])
  if(!stops){
    stops=destinations.filter(e=>Math.abs(e[0]-zone[0])<480)
    zoneStops.set(zone[0],stops)
  }
  if (!stops.length) return
  return Math.floor(s / span) * span + stops[index % stops.length][0] - 7.8
}
const main = (s: number, dir: number) => dir * Math.min(2.57, width(s) * 0.47)
export function pathOffset(u: Driver, id: number, s: number) {
  const stop = itinerary(u, id, s)
  if (stop !== undefined) {
    const l = lane(s)
    const join = smooth(-l / 7)
    const street = l - 1.16
    const park = smooth(1 - Math.abs(stop - s) / 11)
    return main(s, -1) * (1 - join) + join * (street + (bay(s) - street) * park)
  }
  const slip = ramp(s)
  if (id % 5 === 1 && slip) return slip + u.dir * 1.46
  const lanes = Math.min(1,Math.max(freeway(s), express(s)))
  return main(s, u.dir) + u.dir * (u.passing ?? 0) * 3.28 * lanes
}
export function trafficStep(
  u: Driver,
  id: number,
  all: Driver[],
  v: { s: number; d: number; speed: number; heading: number },
  dt: number,
  t: number,
) {
  const { s, dir, speed } = u
  const stop = itinerary(u, id)
  const ahead = (x: number) => (x - s) * dir
  const stopping = (gap: number) => Math.sqrt(Math.max(0, 5.8 * gap))
  const heavy = u.kind === 'truck' || u.kind === 'bus'
  // Subtle organic human driving rhythm instead of robotic constant pace
  const breath = 0.93 + 0.09 * Math.sin(t * 0.21 + id * 1.73)
  let target = (Math.min(1, u.pace * breath) * limitAt(s)) / 3.6,
    clear = Infinity
  const x = wrap(s)
  const bend = Math.abs(road(s + dir * 32).a - road(s).a)
  target = Math.min(target, Math.sqrt(91 / Math.max(0.02, bend)), limitAt(s + dir * 44) / 3.6 + 2)
  let toll=Infinity,tollDist=Infinity
  for(const station of TOLL_STATIONS){
    toll=Math.min(toll,wrap((station-x)*dir))
    tollDist=Math.min(tollDist,Math.abs(x-station))
  }
  if (toll < 130) target = Math.min(target, Math.max(4.1, stopping(toll - 14)))
  if (tollDist < 12) target = Math.min(target, 4.1)
  for (let k = 0; k < SIGNALS.length; k++) {
    const dist = wrap((SIGNALS[k] - x) * dir)
    if (dist < 112 && dist > 1 && signalPhase(k, t) !== 2) {
      const gap = dist - 3.5 - u.length / 2
      if (gap >= -0.1) {
        target = Math.min(target, stopping(gap))
        clear = Math.min(clear, gap)
      }
    }
  }
  if (stop !== undefined) {
    target = Math.min(target, 7.6)
    if (Math.abs(s - stop) < 19) target = Math.min(target, 2.4)
    if (s >= stop - 0.05 && u.visited !== stop) {
      const gap = Math.max(0, s - stop)
      target = Math.min(target, stopping(gap))
      clear = Math.min(clear, gap)
      if (gap < 0.08) {
        u.wait = (u.wait ?? 0) + dt
        if (u.wait > 9 + (id % 4) * 3) {
          u.visited = stop
          u.wait = 0
        }
      }
    }
  }
  const d = u.d ?? pathOffset(u, id, s),
    nearToll = tollDist < 130,
    multi = !nearToll && (express(s) > 0.9 || (freeway(s) > 0.96 && id % 5 !== 1))
  const outer = main(s, dir) + dir * 3.28
  let overtake = false,
    outerBusy = false,
    mergeBusy = false
  function follow(position: number, offset: number, other: number, length: number) {
    const gap = ahead(position),
      room = gap - (u.length + length) / 2
    if (Math.abs(gap) < 20 + speed * 0.6) {
      if (Math.abs(offset - outer) < 2.25) outerBusy = true
      if (Math.abs(offset - main(s, dir)) < 2.2) mergeBusy = true
    }
    if (gap <= 0 || Math.abs(d - offset) > 2.17) return
    if (room < 12 + speed * 1.5 && other + 1 < target) overtake = true
    const safe = Math.max(0, room - 3.6)
    clear = Math.min(clear, safe)
    target = Math.min(
      target,
      Math.sqrt(other * other + 6.2 * safe),
      other < 0.1
        ? safe < 0.36
          ? 0
          : safe * 0.72
        : other + Math.max(-other, (safe - speed * 1.27) * 0.54),
    )
  }
  for (const a of all) {
    if (a === u || Math.abs(a.s - s) > 170) continue
    const lateral = a.d ?? main(a.s, a.dir)
    if(a.dir!==dir){
      if(ahead(a.s)>0 && Math.abs(d-lateral)<2.18)follow(a.s,lateral,0,a.length)
      continue
    }
    follow(a.s,lateral,a.speed,a.length)
  }
  follow(v.s, v.d, Math.max(0, v.speed * dir * Math.cos(v.heading - road(v.s).a)), 5.4)
  const changing = multi && !heavy && ((u.passing ?? 0) > 0.2 ? mergeBusy : overtake && !outerBusy)
  u.passing = clamp((u.passing ?? 0) + (changing ? 1 : -1) * dt * 0.41)
  const dv = target - speed
  u.speed = Math.max(
    0,
    speed + clamp(dv, -dt * (clear < speed * 0.7 ? 6.8 : 3.6), dt * (heavy ? 1.25 : 2.1)),
  )
  const sway = stop === undefined && !nearToll && u.speed > 4 ? 0.16 * Math.sin(t * 0.34 + id * 2.61) : 0
  const newD = pathOffset(u, id, s) + sway
  const slope = (pathOffset(u, id, s + 1) - pathOffset(u, id, s - 1)) * 0.5
  const ds = Math.min(Math.max(0, clear), (dt * u.speed) / Math.hypot(1, slope))
  if (clear < 0.01) u.speed = Math.max(0, u.speed - dt * 14)
  u.s += dir * ds
  const targetD = pathOffset(u, id, u.s) + sway
  u.d = d + (targetD - d) * (1 - Math.exp(-dt * 4.8))
  const angle = Math.atan(slope + clamp(((newD - d) * dir) / Math.max(0.08, ds), -0.22, 0.22))
  u.turn = (u.turn ?? angle) + (angle - (u.turn ?? angle)) * (1 - Math.exp(-dt * 7.5))
  return dv < -0.12 || u.speed < 0.15
}

export function spawnDriver(u: Driver, id: number, player: number, others: Driver[], initial: boolean) {
  // Pool slots enter outside the visible range. Never move an active car on impact.
  let s = player + (initial ? (id % 2 ? 1 : -1) * (62 + Math.floor(id / 2) * 38) : -u.dir * 420)
  for (let j = 0; j < 24 && others.some((a) => a !== u && a.dir === u.dir && Math.abs(a.s - s) < 38); j++)
    s -= u.dir * 38
  Object.assign(u, {
    s,
    speed: (Math.min(1, u.pace) * limitAt(s)) / 3.6,
    passing: 0,
    wait: 0,
    visited: undefined,
    turn: undefined,
  })
  u.d = pathOffset(u, id, s)
  if (itinerary(u, id) !== undefined) u.speed = 5.8
}
