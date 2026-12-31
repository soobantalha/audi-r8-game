import { local, width, road, mix } from './route'
import { smooth } from './places'
import { MOUNTAIN_POIS, queryMountainSD, villagePlateau } from './mountainNet'

// A turnout is part of the terrain. The deck, parking pad and tyres
// share its plane, with a smooth falloff to the climbing road.
const viewpoints=MOUNTAIN_POIS.filter(p=>p.kind==='Viewpoint')
export function viewpoint(s:number,d:number){
  if(d<38)return
  const u=local(s)
  for(const site of viewpoints){
    const ds=Math.abs(u-site.s)
    if(ds>28)continue
    const dd=Math.abs(d-site.d-5)
    if(dd>24)continue
    return {height:road(site.s).y+site.dy,weight:smooth((28-ds)/19)*smooth((24-dd)/13)}
  }
}
// Cut the shelf into the same hillside that the tyres and road mesh sample.
// Avoid lifting the main carriageway where a climbing lane branches off.
export function branchGrade(s: number, d: number, rise: number) {
  const deck = road(s, d)
  const approach = smooth((Math.abs(d) - width(s) - 2.15) / 8)
  const plaza = villagePlateau(s, d)
  // The fork to Eagle Summit overlaps the upper village lane. A shared
  // grade here avoids switching heights on the bisector of the two splines.
  const u=local(s)
  const ridge=d>0 && u>9220 && u<9920 ? smooth(Math.min(u-9220,9920-u)/170) : 0
  const climb=20*smooth((d-9)/58)+11.5*smooth((d-74)/28)
  const high = road(s).y + mix(rise,climb,ridge)
  const grade = plaza ? mix(high, road(9575).y + 23, plaza.blend) : high
  const pad=viewpoint(s,d)
  return mix(deck.y, pad?mix(grade,pad.height,pad.weight):grade, approach)
}
export function branchSurface(s: number, d: number) {
  const segment = queryMountainSD(s, d, 32)
  const terrace = villagePlateau(s, d)
  const pad=viewpoint(s,d)
  const w = Math.max(segment?.blend ?? 0, terrace?.blend ?? 0,pad?.weight??0)
  if (!w) return
  return {
    height: branchGrade(s, d, segment?.dy ?? 23),
    weight: w,
    distance: segment ? segment.dist - segment.hw : Infinity,
    plaza: Math.max(terrace?.blend ?? 0,pad?.weight??0),
  }
}
export function plazaWidth(s: number, amount: number) {
  const w = width(s)
  return w + (19.65 - w) * amount
}
