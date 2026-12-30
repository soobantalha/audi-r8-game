import test from 'node:test'
import assert from 'node:assert/strict'
import { road,clamp,width } from '../src/route'
import { buildSection,size } from '../src/land'
import { surfaceAt,Obstacles,heightAt } from '../src/ground'
import { beaches,sandRoute,tracks,ramp,trail } from '../src/network'
import { Vehicle } from '../src/vehicle'
import { trafficStep,itinerary,spawnDriver,type Driver } from '../src/traffic'
import { bay,driveway,residences,lane } from '../src/places'
import { TOLL } from '../src/highway'
const setup=(model:number)=>({run:{mode:0},car:{model},abs:true,tc:true,esc:true,smoothing:9,steering:1,manual:false})
const controls={gas:1,brake:0,reverse:false,hand:false,steer:0,boost:false}
function drive(start:number,end:number,path:(s:number)=>number,model=1,speed=6){
 const car=new Vehicle(),blocks=new Obstacles()
 for(let i=Math.floor(start/size);i<=Math.floor(end/size);i++)blocks.add(i,buildSection(i,true,.72).props)
 car.reset(start,path(start),Math.atan(path(start+1)-path(start)))
 const options=setup(model)
 let peak=0
 for(let i=0;i<(end-start+50)*52&&car.s<end;i++){
  const s=car.s+4.25/Math.hypot(1,path(car.s+1)-path(car.s))
  const p=road(s,path(s)),a=Math.atan2(p.x-car.x,car.z-p.z)-car.heading
  const steer=clamp(Math.atan2(Math.sin(a),Math.cos(a))*2.62,-1,1)
  const crash=car.step(1/120,{...controls,gas:car.speed<speed?.6:0,brake:car.speed>speed+.3?.35:0,steer},options,0,0,blocks)
  assert.ok(!crash,'contact at '+car.s+' d '+car.d+' targeting '+path(car.s))
  peak=Math.max(peak,Math.abs(car.d-path(car.s)))
 }
 assert.ok(car.s>=end,'stuck at '+car.s+' d '+car.d)
 assert.ok(peak<2.1,'route deviation '+peak)
}
test('Fortuner drives both decks, toll, six lanes, gravel, forest and mountain trails with scenery collisions',()=>{
 drive(9049,9951,()=>2)
 drive(9049,9951,ramp)
 drive(TOLL-55,TOLL+52,()=>2.47)
 drive(15300,15990,()=>8.4,0,9)
 for(const [a,b] of tracks)drive(a,b,trail)
 for(const [a,b] of beaches)drive(a,b,sandRoute)
})
test('Fortuner reaches and leaves all 22 courtyards with the physical buildings enabled',()=>{
 for(const h of residences)drive(h.entry-6,h.exit+6,s=>driveway(s,h),1,4.8)
})
test('open terrain off the main route supports independent travel and different grip',()=>{
 const s=4895,d=-11
 assert.equal(surfaceAt(s,d),'dirt')
 assert.ok(Math.abs(d)>width(s)+4)
 drive(s,s+35,()=>d)
 const runs=[0,1].map(model=>{
  const v=new Vehicle()
  v.reset(21,1.9)
  for(let i=0;i<240;i++)v.step(1/120,controls,setup(model),0,0)
  assert.ok(Math.abs(v.spin*(model?.365:.313)+v.travel)<.21)
  return v.speed
 })
 assert.ok(runs[0]>runs[1])
 assert.ok(heightAt(s,d)>road(s).y-3)
})
test('traffic obeys SI speed, slows for tolls, stops behind cars and visits an actual parking apron',()=>{
 const v={s:0,d:2,speed:0,heading:0}
 const u:Driver={s:0,speed:0,dir:1,kind:'car',pace:.94,length:4.5}
 spawnDriver(u,0,TOLL-120,[],true)
 assert.ok(u.speed<23)
 let min=40
 for(let n=0;n<1600&&u.s<TOLL+10;n++){
   trafficStep(u,0,[u],v,1/60,n/60)
   if(Math.abs(u.s-TOLL)<6)min=Math.min(min,u.speed)
 }
 assert.ok(u.s>TOLL&&min<4.5)
 v.s=u.s+38;v.d=2.42
 for(let n=0;n<720;n++)trafficStep(u,0,[u],v,1/60,n/60)
 assert.ok(u.s<v.s-5&&u.speed<.1)
 const car:Driver={s:6860,speed:6,dir:-1,kind:'car',pace:.9,length:4.45}
 const stop=itinerary(car,3)!
 let waited=0
 for(let n=0;n<120*60;n++){
  const before=car.s
  trafficStep(car,3,[car],v,1/60,n/60)
  assert.ok(Math.abs(car.s-before)<.33)
  if(car.speed<.1&&Math.abs(car.s-stop)<.2&&Math.abs(car.d!-bay(stop))<.2)waited++
 }
 assert.ok(waited>=520&&car.s<stop-26&&Math.abs(