import { smooth, strand, wrap } from './places'

// Station and offsets in metres. Surveyed from the supplied overpass atlas and
// elevation mesh. The first two columns are local X and main deck centre Z.
export const junction=9500
const profile=[
 [-265,-37,32.8,-17],[-225,-32.5,33.6,-20],[-175,-28.5,34.6,-24],
 [-125,-25,35.5,-27],[-75,-23,35.8,-32],[-25,-21.5,35.5,-35],
 [25,-22,34.8,-38],[75,-22.5,33.2,-36],[125,-24,31.4,-32],
 [175,-25,29.7,-29],[225,-27,28.1,-27],[282,-27,26.4,-26]
]
function sample(x:number,i:number){
 let b=1
 while(b<profile.length-1&&profile[b][0]<x)b++
 const l=profile[b-1],r=profile[b]
 return l[i]+(r[i]-l[i])*(x-l[0])/(r[0]-l[0])
}
export const deckZ=(x:number)=>x*.27+sample(x,1)
export const deckY=(x:number)=>sample(x,2)
export const freeway=(s:number)=>Math.max(smooth((495-Math.abs(wrap(s)-junction))/104),smooth((402-Math.abs(wrap(s)-12830))/118))
export const express=(s:number)=>smooth((630-Math.abs(wrap(s)-15680))/140)
export const elevated=(s:number)=>Math.abs(wrap(s)-junction)<364
export function ramp(s:number){
 const x=wrap(s)-junction
 return Math.abs(x)>=448?0:sample(x/1.036,3)*smooth((448-Math.abs(x))/154)
}
export const rampLevel=(s:number,d:number)=>{
 if(d>=-8)return 0
 const c=ramp(s)
 if(!c)return 0
 const x=wrap(s)-junction
 return -(2.9+9.6*smooth((x+242)/456))*smooth((415-Math.abs(x))/150)*smooth((-d-8)/Math.max(1,-c-12))
}
export const beaches=[[18520,18896],[20256,20784]] as const
export const beachAccess=(s:number)=>beaches.some(([a,b])=>wrap(s)>=a&&wrap(s)<=b)
export function sandRoute(s:number){
 const u=wrap(s)
 for(const [a,b] of beaches)if(u>a&&u<b){
  const center=Math.min(strand(u)-5.5,18+Math.sin(u*.023)*2)
  return center*smooth(Math.min(u-a,b-u)/94)
 }
 return 0
}
export function shoreLevel(s:number,d:number,y:number){
 const u=wrap(s)
 const sand=-.36+(strand(u)-d)*.092
 const w=smooth((d-5.6)/Math.max(10,strand(u)-10))
 return (1-w)*y+w*sand
}
export const tracks=[
 [4664,540