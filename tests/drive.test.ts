import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vehicle,Inputs} from '../src/vehicle'
import {road,project,length,gates,modes,local,width} from '../src/route'
import {buildSection} from '../src/land'
const controls={abs:true,tc:true,esc:true,steering:1,smoothing:9,manual:false}
const zero:Inputs={gas:0,steer:0,brake:0,boost:false,hand:false,reverse:false}
function drive(s:number,v:Vehicle,input:Partial<Inputs>,rain=0,snow=0){
 let count=0
 for(let i=0;i<s*120;i++)if(v.step(1/120,{...zero,...input},controls,rain,snow))count++
 return count
}
test('W accelerates through the gearbox and brake stops the car',()=>{
 const v=new Vehicle();v.reset(0)
 drive(3,v,{gas:1})
 assert.ok(v.speed>17&&v.s>25&&v.rpm>3000)
 drive(1.5,v,{brake:1});assert.ok(v.speed<12)
 drive(2,v,{brake:1});assert.ok(v.speed<0)
})
test('dedicated reverse, steering, and the handbrake work',()=>{
 const v=new Vehicle();v.reset(0);drive(1.4,v,{reverse:true});assert.ok(v.s<-3)
 drive(2,v,{hand:true});assert.ok(Math.abs(v.speed)<.3)
 v.reset(0);drive(1.65,v,{gas:1,steer:-.23});assert.ok(v.d<1.6)
})
test('weather alters tire friction and braking distance',()=>{
 const distance=(rain:number,snow:number)=>{
  const v=new Vehicle();v.reset(0);v.speed=21;drive(1.4,v,{brake:1},rain,snow)
  return v.travel
 }
 assert.ok(distance(0,0)<distance(1,0))
 assert.ok(distance(1,0)<distance(0,1))
})
test('barrier collision responds and keeps the R8 on the route',()=>{
 const v=new Vehicle();v.reset(0);v.speed=18
 const impacts=drive(2,v,{gas:1,steer:1});assert.ok(impacts>0);assert.ok(Math.abs(v.d)<6.3)
})
test('arc-length frame stays continuous through both seams and switchbacks',()=>{
 for(let s=-length;s<=length*2;s+=.75){
 const p=road(s),q=road(s+.25)
 assert.ok(Math.abs(Math.hypot(p.x-q.x,p.z-q.z)-.25)<.005)
 assert.ok(Math.abs(q.y-p.y)<.065&&Math.abs(q.bank-p.bank)<.01)
 const side=road(s,-3),match=project(side.x,side.z,s-.3)
 assert.ok(Math.abs(match.d+3)<.01&&Math.abs(match.s-s)<.01)
 }
})
test('streamed meshes are finite with valid triangles and aligned roads',()=>{
 let last:number[]=[]
 for(let i=-1;i<=35;i++){
  const section=buildSection(i,!!(i%2),.22)
  for(const geo of Object.values(section.parts)){
   assert.ok(geo.positions.every(Number.isFinite));assert.ok(geo.indices.every(n=>n*3<geo.positions.length))
  }
  const pos=section.parts.road.positions
  if(last.length)assert.deepEqual([...pos.slice(0,15)],last)
  last=[...pos.slice(-15)]
 }
})
test('checkpoint sequences lead to each actual finish',()=>{
 for(const [idx,m] of modes.entries()){
 const route=gates(idx)
 if(!m.end){assert.equal(route.length,0);continue}
 assert.equal(route.at(-1)?.s,m.end)
 assert.ok(route.every((p,j)=>p.s>(route[j-1]?.s??m.start)&&Math.abs(p.d)<width(p.s)))
 }
})
test('fixed-step test driver traverses two full mountain routes',()=>{
 const v=new Vehicle();v.reset(0)
 let hits=0
 for(let i=0;i<120*1100&&v.s<length*2;i++){
  const target=road(v.s+9,1)
  const diff=Math.atan2(target.x-v.x,v.z-target.z)-v.heading
  const steer=Math.max(-1,Math.min(1,Math.atan2(Math.sin(diff),Math.cos(diff))*1.9))
  const gas=v.speed<14?.55:0
  if(v.step(1/120,{...zero,gas,steer,brake:v.speed>15?.15:0},controls,0,0))hits++
  assert.ok(Number.isFinite(v.y)&&Number.isFinite(v.roll))
 }
 assert.ok(v.s>=length*2,'Reached '+v.s);assert.ok(hits<10,'Collisions '+hits)
})
