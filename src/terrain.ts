import {clamp, road, mix, local, length} from './route'

// A single elevation function covers the valley and every overlapping switchback.
// All road sections, terrain tiles and vegetation query this same surface.
export const tileSize=96
export const spacing=2
const period=road(length)
const hash=(i:number,j:number)=>{
 let n=Math.imul(i,374761393)+Math.imul(j,668265263)
 n=Math.imul(n^(n>>>13),1274126177)
 return ((n^(n>>>16))>>>0)/4294967296
}
function ease(t:number){t=clamp(t);return t*t*(3-2*t)}
export function noise(x:number,z:number){
 const i=Math.floor(x),j=Math.floor(z),u=ease(x-i),v=ease(z-j)
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
const bins=new Map<number,Array<ReturnType<typeof sample>>>()
function sample(s:number){
 const a=road(s),b=road(s+4),dx=b.x-a.x,dz=b.z-a.z
 const l=local(s),lakeside=ease((l<2000?1000-l: l-5420)/88),viaduct=ease((134-Math.abs(l-760))/46)
 const village=1-ease((Math.abs(l-1520)-96)/53)
 return {...a,s,dx,dz,inv:1/(dx*dx+dz*dz),dy:b.y-a.y,bankChange:b.bank-a.bank,
 lakeside,viaduct,village}
}
const bin=(i:number,j:number)=>i*10000+j
// Pre-index short centreline segments once, with overlap across the loop boundary.
for(let s=-480;s<length+480;s+=4){
 const p=sample(s)
 for(let i=Math.floor((p.x-132)/32);i<=Math.floor((p.x+132)/32);i++)
 for(let j=Math.floor((p.z-132)/32);j<=Math.floor((p.z+132)/32);j++){
 const k=bin(i,j)
 if(!bins.has(k))bins.set(k,[])
 bins.get(k)!.push(p)
 }
}
export function terrainHeight(worldX:number,worldZ:number){
 const lap=Math.floor(worldZ/period.z),x=worldX-period.x*lap,z=worldZ-period.z*lap
 const list=bins.get(bin(Math.floor(x/32),Math.floor(z/32)))
 let best=128*128,deck=0,heights=0,weight=0,rise=0
 // Warp the low frequency relief so rock spurs don't run parallel to the road.
 const wx=worldX+21*noise(worldX*.019,worldZ*.019)
 const ridges=1-Math.abs(noise(wx*.023,worldZ*.023)*2-1)
 const relief=.54*ridges+.31*noise(wx*.068,worldZ*.067)+.15*noise(worldX*.19,worldZ*.21)
 const floor=-31+relief*29
 if(!list)return floor
 for(let i=0;i<list.length;i++){
 const p=list[i],u=x-p.x,v=z-p.z,r2=u*u+v*v
 if(r2>=128*128)continue
 const t=clamp((u*p.dx+v*p.dz)*p.inv)
 const dx=u-t*p.dx,dz=v-t*p.dz,d2=dx*dx+dz*dz
 const lateral=(v*p.dx-u*p.dz)*.25
 if(d2<best){
 best=d2
 deck=p.y+t*p.dy-lateral*(p.bank+p.bankChange*t)-Math.abs(lateral)*.009-.14
 }
 const k=(1-r2/16384)/(r2+18),w=k*k
 const right=clamp(.5+lateral*.065)
 const lake=Math.max(p.viaduct,p.lakeside*right)
 const grade=mix(.81,-.56,right)*(1-p.village)
 rise+=w*mix(grade,-.96,lake)
 heights+=w*p.y
 weight+=w
 }
 if(!weight)return floor
 const d=Math.sqrt(best)
 if(d<=7.8)return deck
 const u=30*(1-Math.exp(-(d-7.8)/30))
 const carving=rise/weight
 const slope=carving*(carving<0 ? 1.1 : .08+1.68*relief)
 const rock=(noise(worldX*.41,worldZ*.41)-.5)*(.53+u*.047)
 const outcrop=(relief-.5)*Math.min(26,.89*u)*(1-Math.abs(carving)*.41)
 const h=heights/weight-.29+u*slope+rock+outcrop
 return mix(mix(deck,h,ease((d-7.8)/5.8)),floor,ease((d-67)/57))
}

export function buildTerrain(i:number,j:number){
 const n=tileSize/spacing, count=(n+1)**2, stride=n+3
 const positions=new Float32Array(count*3), normals=new Float32Array(count*3)
 const colors=new Float32Array(count*3),indices=new Uint16Array(n*n*6)
 // One shared row beyond each edge makes normals continuous across tile seams.
 const heights=new Float32Array(stride*stride)
 for(let b=-1;b<=n+1;b++)for(let a=-1;a<=n+1;a++){
 heights[(b+1)*stride+a+1]=terrainHeight(i*tileSize+a*spacing,j*tileSize+b*spacing)
 }
 let offset=0
 for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){
 const k=b*(n+1)+a,ix=(b+1)*stride+a+1,x=i*tileSize+a*spacing,z=j*tileSize+b*spacing,y=heights[ix]
 const dx=heights[ix-1]-heights[ix+1],dz=heights[ix-stride]-heights[ix+stride],dy=spacing*2
 const inv=1/Math.sqrt(dx*dx+dy*dy+dz*dz)
 positions.set([x,y,z],3*k)
 normals.set([dx*inv,dy*inv,dz*inv],3*k)
 const localNoise=noise(x*.096,z*.096)
 colors.set([noise(x*.036,z*.036),ease((y-133+(localNoise-.5)*17)/31),localNoise],3*k)
 if(a<n&&b<n){
 indices.set([k,k+n+1,k+1,k+1,k+n+1,k+n+2],offset)
 offset+=6
 }
 }
 return {i,j,positions,normals,colors,indices}
}
