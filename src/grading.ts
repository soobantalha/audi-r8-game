import { width, road, mix } from './route'
import { smooth } from './places'
import { queryMountainSD, villagePlateau } from './mountainNet'

// Cut the shelf into the same hillside that the tyres and road mesh sample.
// Avoid lifting the main carriageway where a climbing lane branches off.
export function branchGrade(s: number, d: number, rise: number) {
  const deck = road(s, d)
  const approach = smooth((Math.abs(d) - width(s) - 2.15) / 8)
  const plaza = villagePlateau(s, d)
  const high = road(s).y + rise
  const grade = plaza ? mix(high, road(9575).y + 23, plaza.blend) : high
  return mix(deck.y, grade, approach)
}
export function branchSurface(s: number, d: number) {
  const segment = queryMountainSD(s, d, 32)
  const terrace = villagePlateau(s, d)
  const w = Math.max(segment?.blend ?? 0, terrace?.blend ?? 0)
  if (!w) return
  return {
    height: branchGrade(s, d, segment?.dy ?? 23),
    weight: w,
    distance: segment ? segment.dist - segment.hw : Infinity,
    plaza: terrace?.blend ?? 0,
  }
}
export function plazaWidth(s: number, amount: number) {
  const w = width(s)
  return w + (19.65 - w) * amount
}
