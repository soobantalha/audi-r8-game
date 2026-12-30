import { smooth, strand, wrap } from './places'
import { tollBulge } from './mountainNet'

// Station and offsets in metres. The highway interchange/overpass GLB has been removed
// per owner request; the smooth bypass loop at 9500 remains on solid terrain.
export const junction = 9500
const profile = [
  [-265, -37, 32.8, -17],
  [-225, -32.5, 33.6, -20],
  [-175, -28.5, 34.6, -24],
  [-125, -25, 35.5, -27],
  [-75, -23, 35.8, -32],
  [-25, -21.5, 35.5, -35],
  [25, -22, 34.8, -38],
  [75, -22.5, 33.2, -36],
  [125, -24, 31.4, -32],
  [175, -25, 29.7, -29],
  [225, -27, 28.1, -27],
  [282, -27, 26.4, -26],
]
function sample(x: number, i: number) {
  let b = 1
  while (b < profile.length - 1 && profile[b][0] < x) b++
  const l = profile[b - 1],
    r = profile[b]
  return l[i] + ((r[i] - l[i]) * (x - l[0])) / (r[0] - l[0])
}
export const freeway = (s: number) =>
  Math.max(
    smooth((495 - Math.abs(wrap(s) - junction)) / 104),
    smooth((402 - Math.abs(wrap(s) - 12830)) / 118),
    tollBulge(s) * 2.4,
  )
export const express = (s: number) => smooth((630 - Math.abs(wrap(s) - 15680)) / 140)
export const elevated = (_s: number) => false
export function ramp(s: number) {
  const x = wrap(s) - junction
  return Math.abs(x) >= 448 ? 0 : sample(x / 1.036, 3) * smooth((448 - Math.abs(x)) / 154)
}
export const rampLevel = (s: number, d: number) => {
  if (d >= -8) return 0
  const c = ramp(s)
  if (!c) return 0
  const x = wrap(s) - junction
  return (
    -(1.4 + 2.2 * smooth((x + 242) / 456)) *
    smooth((415 - Math.abs(x)) / 150) *
    smooth((-d - 8) / Math.max(1, -c - 12))
  )
}
// Unfenced, graded valley floors suitable for driving away from the road.
export function meadow(s:number) {
  const u = wrap(s)
  if(u>=5736&&u<=6744)return smooth(Math.min(u-5736,6744-u)/80)
  if(u>=27520&&u<=28600)return smooth(Math.min(u-27520,28600-u)/92)
  if(u>=29680&&u<=30720)return smooth(Math.min(u-29680,30720-u)/86)
  return 0
}
export const beaches = [
  [18520, 18896],
  [20256, 20784],
] as const
export const beachAccess = (s: number) => beaches.some(([a, b]) => wrap(s) >= a && wrap(s) <= b)
export function sandRoute(s: number) {
  const u = wrap(s)
  for (const [a, b] of beaches)
    if (u > a && u < b) {
      const center = Math.min(strand(u) - 5.5, 18 + Math.sin(u * 0.023) * 2)
      return center * smooth(Math.min(u - a, b - u) / 94)
    }
  return 0
}
export function shoreLevel(s: number, d: number, y: number) {
  const u = wrap(s)
  const sand = -0.36 + (strand(u) - d) * 0.092
  const w = smooth((d - 5.6) / Math.max(10, strand(u) - 10))
  return (1 - w) * y + w * sand
}
export const tracks = [
  [4664, 5400, 'Bois de la Croix'],
  [26880, 27424, 'La Crête'],
  [31104, 31840, 'Chemin des Sources'],
] as const
export function trail(s: number) {
  const u = wrap(s)
  for (const [a, b] of tracks)
    if (u >= a && u <= b) {
      const t = u - a
      return -(25 + 6 * Math.sin(t * 0.027) + 4 * Math.sin(t * 0.052)) * smooth(Math.min(t, b - u) / 114)
    }
  return 0
}
export function trailRise(s: number, d: number) {
  if (d >= -5) return 0
  const c = trail(s)
  return c
    ? smooth(-c / 19) *
        smooth((-d - 5) / 22) *
        (2.3 + 1.6 * Math.sin(s * 0.026) + 0.8 * Math.cos(s * 0.064))
    : 0
}
export const trailClear = (s: number, d: number) => d < 0 && !!trail(s) && d > trail(s) - 13
