import { terrainHeight } from './terrain'
import {strand,activeHome,driveHalf,driveway,lane,pad,surfaceKind,turnout,villageWidth,yard} from './places'
import {bridge,clamp,isSnow,local,mix,road,spur,tunnel,width} from './route'
import {beachAccess,sandRoute,elevated, ramp,trail} from './network'

export function surfaceAt(s:number,d:number){
 const w=width(s)
 if(Math.abs(d)<=w || (d>w && d<w+turnout(s)+.25&&turnout(s)))return isSnow(s)>.65?'snow':'asphalt'
 if(d>5.6&&beachAccess(s))return "sand"
 const b=spur(s),r=ramp(s),t=trail(s)
 if(b&&Math.abs(d-b)<3.76||r&&Math.abs(d-r)<3.65)return 'asphalt'
 if(t&&Math.abs(d-t)<2.35)return local(s)>30000?'dirt':'gravel'
 const l=lane(s),h=activeHome(s,d)
 if(h&&Math.abs(d-driveway(s,h))<=driveHalf(s,h)+5.7*yard(s,h))return 'stone'
 if(l&&d>=l-villageWidth(s)-pad(s)&&d<=l+villageWidth(s))return surfaceKind(s)==='gravel'?'gravel':'stone'
 return Math.abs(d)<w+1.6?'gravel':'dirt'
}
export function heightAt(s:number,d:number){
 const p=road(s,d),w=width(s)
 if(Math.abs(d)<w+1.53||elevated(s)||bridge(s)||tunnel(s)||spur(s)||ramp(s)&&Math.abs(d-ramp(s))<4)return p.y
 if(d>0&&beachAccess(s))return p.y+(Math.abs(d-sandRoute(s))<2.46?.013:-.1)
 if(d>0&&turnout(s)&&d<w+turnout(s)+1.65)return p.y+.015
 const t=trail(s)
 if(t&&Math.abs(t-d)<2.8)return p.y+.014
 const l=lane(s),h=activeHome(s,d)
 if(l&&((d>=l-villageWidth(s)-pad(s)-.32&&d<=l+villageWidth(s)+.32)||
  (h&&Math.abs(d-driveway(s,h))<driveHalf(s,h)+.28+5.7*yard(s,h))))return p.y+.042
 return mix(p.y,terrainHeight(p.x,p.z),clamp((Math.abs(d)-w-1.53)/1.8))
}
export function fixedBarrier(s:number,d:number,prior:number){
 const w=width(s),b=spur(s),r=ramp(s),u=local(s)
 if(tunnel(s))return Math.abs(d)>w+.58
 if(b&&d>0&&b<11)return d>Math.max(w+.6,b+2.88)
 if(b>10.4&&d>b*.5)return Math.abs(d-b)>2.9
 if(r<-12&&d<(r-w)*.5)return Math.abs(d-r)>2.85
 if(r<0&&r>=-12&&d<0)return d<Math.min(-w-.6,r-2.85)
 if(elevated(s)&&d<0)return d< -w-.58
 if(bridge(s))return Math.abs(d)>w-.06
 if(u>1760&&u<4600&&d< -w-.58)return true
 if(d>0&&beachAccess(s))return d>strand(s)-1.15
 const edge=w+1.55
 if(!turnout(s)&&d>edge-.92&&prior<edge+.93&&d>=prior)return true
 return !!turnout(s)&&d>w+turnout(s)+.6
}
type Solid={x:number,z:number,y:number,top:number,w:number,l:number,c:number,a:number,section:number}
export class Obstacles{
 private bins=new Map<number,Solid[]>()
 private cells=new Map<number,Set<number>>()
 remove(id:number){
   for(const key of this.cells.get(id)??[]){
     const rest=this.bins.get(key)!.filter(o=>o.section!==id)
     if(rest.length)this.bins.set(key,rest)
     else this.bins.delete(key)
   }
   this.cells.delete(id)
 }
 add(section:number,props:Record<string,number[][]>){
   this.remove(section)
   const cells=new Set<number>()
   this.cells.set(section,cells)
   for(const kind of ['pearl','masonry','timber','brick','plaster','lodge','wall','rock','tollPost','tollBooth','tourer','trunk','tree']){
    for(let [x,y,z,a,w,h,l] of props[kind]??[]){
      if(kind==='tourer'){w=1.83;l=4.38;h=1.48;y+=.74}
      else if(kind==='tree'||kind==='trunk'){w=l=.42;y+=h*.5}
      else if(kind==='rock'){if(w<.82)continue;w*=1.3;l*=1.3;h*=1.6}
      else if(h<.76||w<.46||l<.46)continue
      const r=Math.hypot(w,l)*.5+2.7
      const item={x,z,y:y-h/2,top:y+h/2,w:w/2,l:l/2,c:Math.cos(a),a:Math.sin(a),section}
      for(let i=Math.floor((x-r)/16);i<=Math.floor((x+r)/16);i++)
        for(let j=Math.floor((z-r)/16);j<=Math.floor((z+r)/16);j++){
         const key=i*1000000+j
         cells.add(key)
         if(!this.bins.has(key))this.bins.set(key,[])
         this.bins.get(key)!.push(item)
        }
    }
   }
 }
 penetration(x:number,y:number,z:number,angle:number,suv:boolean){
   const items=this.bins.get(Math.floor(x/16)*1000000+Math.floor(z/16))
   if(!items)return 0
   const dx=Math.sin(angle)*(suv?1.4:1.26),dz=-Math.cos(angle)*(suv?1.4:1.26)
   let depth=0
   for(const o of items){
    if(y+.21>o.top||y+(suv?1.69:1.21)<o.y)continue
    for(let i=-1;i<=1;i++){
     