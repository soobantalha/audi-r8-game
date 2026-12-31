import { fuelAisle, forecourtScale } from '../src/mountainNet'
// Atlas reads the pointer type from the browser when importing settings.
Object.defineProperty(globalThis,'matchMedia',{configurable:true,value:()=>({matches:false})})
const { Atlas }=await import('../src/map')
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heightAt, fixedBarrier } from '../src/ground'
import { meshHeight } from '../src/terrain'
import { road, region } from '../src/route'
import { Vehicle } from '../src/vehicle'
import { GAS_STATIONS, MOUNTAIN_BRANCHES, MOUNTAIN_POIS, TOLL_STATIONS, sampleBranchSD } from '../src/mountainNet'
import { branchGrade } from '../src/grading'
const idle={gas:0,brake:0,reverse:false,steer:0,boost:false,hand:false}
const options=(model:number)=>({car:{model},run:{mode:0},abs:true,tc:true,esc:true,manual:false,steering:1,smoothing:9})

test('Ordered HUD lookup across the loop and repeated laps',()=>{
  for(const lap of [-32000,0,32000]){
    assert.equal(region(lap+3310)[1],'Summit Lookout')
    assert.equal(region(lap+8880)[1],'Belvédère')
    assert.equal(region(lap+1335)[1],'Serein Lake & Camp')
    assert.equal(region(lap+13290)[2],'Petrol')
  }
})
test('Every toll footprint is level, clear and straight on all six lanes',()=>{
  for(const station of TOLL_STATIONS){
    const start=road(station)
    for(let i=-24;i<=24;i++)
      for(const lane of [-5,-3,-1,1,3,5]){
        const d=lane*2.35,p=road(station+i,d)
        assert.ok(!fixedBarrier(station+i,d,d) && Math.abs(start.y-p.y)<.001 && Math.abs(start.a-p.a)<.001)
      }
  }
})
test('Approach and hold at every fuel stop with both SUVs',()=>{
 for(const model of [1,2])for(const st of GAS_STATIONS){
   const v=new Vehicle()
   v.model=model
   const atlas=new Atlas()
   atlas.choose(st.s)
   assert.ok(Math.abs(atlas.targetD(st.s)-fuelAisle(st.d))<.01)
   assert.ok(atlas.targetD(st.s)-st.d>15*forecourtScale(st.d)+1.2)
   v.reset(st.s,atlas.targetD(st.s))
   assert.equal(v.model,model)
   v.fuel=.35
   for(let i=0;i<240;i++)v.step(1/120,{...idle,brake:1},options(model),0,0)
   assert.ok(v.refueling && v.fuel>.85 && Math.abs(v.speed)<.01,st.name)
 }
})
test('Viewpoint parking is level across the wheelbase and track',()=>{
  for(const point of MOUNTAIN_POIS.filter(p=>p.kind==='Viewpoint')){
    for(const model of [0,1,2]){
      const car=new Vehicle()
      car.reset(point.s,point.d)
      for(let n=0;n<140;n++)car.step(1/120,idle,options(model),0,0)
      assert.ok(Math.abs(car.roll)<.025 && Math.abs(car.pitch)<.025,point.name+' '+car.roll+' '+car.pitch)
    }
  }
})
test('Terrain supports both branches at the fork to Eagle Summit, including verges',()=>{
 for(const b of MOUNTAIN_BRANCHES.filter(b=>b.anchorS===9220)){
  for(let i=0;i<=500;i++){
    const pt=sampleBranchSD(b,i/500)
    for(const delta of [-2.6,-1.3,0,1.3,2.6]){
      const p=road(pt.s,pt.d+delta)
      const diff=branchGrade(pt.s,pt.d+delta,pt.dy)-meshHeight(p.x,p.z)
      assert.ok(diff>=-.06 && diff<.45,b.id+' at '+pt.s+' gap '+diff)
    }
  }
 }
})
test('No plateau-edge tyre discontinuity at recorded rollover coordinates',()=>{
  for(const [s,d] of [[9546,121],[9495,105],[9652,107],[9535,123]]){
    assert.ok(Math.abs(heightAt(s,d-.8)-heightAt(s,d+.8))<1.5)
    const car=new Vehicle()
    car.reset(s,d)
    assert.ok(Math.abs(car.roll)<.52)
  }
})
test('Body does not lag the road over a high-speed ascent or descent',()=>{
 for(const station of [5870,3050,4280]){
  const car=new Vehicle()
  car.reset(station,1.85)
  car.speed=24
  for(let i=0;i<60;i++){
    car.step(1/120,idle,options(2),0,0)
    assert.ok(Math.abs(car.y-heightAt(car.s,car.d))<.055)
  }
 }
})
