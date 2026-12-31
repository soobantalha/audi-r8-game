import {heightAt} from '../src/ground'
import {terrainHeight as th} from '../src/terrain'
import {branchGrade} from '../src/grading'
import {road,width,bridge,locations,region} from '../src/route'
import {MOUNTAIN_BRANCHES,sampleBranchSD} from '../src/mountainNet'
import {lane} from '../src/places'
import {ramp,trail,sandRoute} from '../src/network'
const ht=new Map<string,number>()
function h(x:number,z:number){const k=x+','+z;if(!ht.has(k))ht.set(k,th(x,z));return ht.get(k)!}
function bed(x:number,z:number){let a=Math.floor(x/2)*2,b=Math.floor(z/2)*2,fx=(x-a)/2,fz=(z-b)/2;return fx+fz<1?h(a,b)*(1-fx-fz)+h(a+2,b)*fx+h(a,b+2)*fz:h(a+2,b+2)*(fx+fz-1)+h(a+2,b)*(1-fz)+h(a,b+2)*(1-fx)}
for(let b of MOUNTAIN_BRANCHES){
 let max=-1000,min=1000,at=0,roll=0,rs=[0,0],e=0
 for(let i=0;i<=500;i++){
  let {s,d,dy}=sampleBranchSD(b,i/500)
  for(let j=-4;j<=4;j+=2){let y=d+j*.65,p=road(s,y),gap=branchGrade(s,y,dy)-bed(p.x,p.z);if(gap>max){max=gap;at=s}min=Math.min(gap,min);if(gap>.65)e++}
  for(let j=-32;j<=32;j+=.5){let y=d+j,sl=Math.abs(heightAt(s,y-.8)-heightAt(s,y+.8));if(sl>roll){roll=sl;rs=[s,y]}}
 }
 console.log(b.id,'gap',min.toFixed(2),max.toFixed(2),Math.round(at),e,'rise',roll.toFixed(2),rs.map(Math.round))
}
for(let path of [ramp,trail,sandRoute,lane,(s:number)=>width(s),(s:number)=>-width(s)]){let gaps=[];for(let s=0;s<32000;s+=1){let d=path(s);if(!d||bridge(s))continue;let p=road(s,d),gap=p.y-bed(p.x,p.z);if(gap>.56||gap<-.16)gaps.push([s,+gap.toFixed(2)])}console.log(path.name,gaps.length,gaps.sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,4))}
console.log('camp',locations.filter(x=>x[1].includes('Camp')),Array.from({length:320},(_,i)=>i*100).filter(x=>region(x)[1].includes('Serein')).slice(0,18))
