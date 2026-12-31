import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { newID, validID } from '../src/driver'
import { trafficStep } from '../src/traffic'

test('Separate driver IDs, replay-safe Sheets writes, cumulative time and formula safety',()=>{
 const rows:Record<string,unknown[][]>={Sessions:[[]],Events:[[]],Players:[[]],Errors:[[]]}
 const book={getSheetByName(key:string){
    const entries=rows[key]
    return {getLastRow:()=>entries.length,getMaxRows:()=>1000,
      getRange:(r:number,c:number)=>({
        createTextFinder:(s:string)=>({matchEntireCell(){return this},matchCase(){return this},findNext(){
          const j=entries.findIndex((x,i)=>i>=r-1&&x[c-1]===s)
          return j<0?null:{getRow:()=>j+1}
        }}),
        getValues:()=>[entries[r-1]],getValue:()=>entries[r-1]?.[c-1],
        setValues:([row]:unknown[][])=>entries[r-1]=row,
      }),appendRow:(row:unknown[])=>entries.push(row)}
 }}
 let busy=false
 const ctx:any={SpreadsheetApp:{openById:()=>book,flush:()=>{}},
  PropertiesService:{getScriptProperties:()=>({getProperty:()=>1})},
  LockService:{getScriptLock:()=>({tryLock:()=>busy=true,releaseLock:()=>busy=false,hasLock:()=>busy})},
  ContentService:{createTextOutput:(s:string)=>({setMimeType:()=>JSON.parse(s)}),MimeType:{JSON:'json'}},console}
 vm.runInNewContext(readFileSync('analytics/Code.gs','utf8').replace(/^\ufeff/,''),ctx)
 const id=newID(),other=newID(),ss=newID()
 assert.ok(id!==other&&validID(id)&&validID(other))
 const post=(seq:number,session=ss,playerId=id,type='session')=>ctx.doPost({postData:{contents:JSON.stringify({
   playerId,session,seq,type,eventId:session+'-'+seq,name:'=1+2',mode:'Open World',car:'Altis',device:'Desktop',playSec:seq*15,distance:seq*321,fps:58
 })}})
 assert.equal(post(1).ok,true)
 assert.equal(post(1).ok,true)
 assert.equal(rows.Events.length,2)
 assert.equal(post(2,ss,id,'heartbeat').ok,true)
 assert.equal(post(1).ok,true)
 assert.equal(rows.Sessions[1][8],30)
 assert.equal(rows.Sessions[1][9],642)
 assert.equal(rows.Players[1][1],"'=1+2")
 assert.equal(post(3,ss,other).ok,false)
 assert.equal(post(1,newID(),id).ok,true)
 assert.equal(post(1,newID(),other).ok,true)
 assert.equal(post(2,newID(),'bad').ok,false)
 assert.equal(post(3,ss,id,'error').ok,true)
 assert.equal(post(3,ss,id,'error').ok,true)
 assert.equal(rows.Players.length,3)
 assert.equal(rows.Sessions.length,4)
 assert.equal(rows.Errors.length,2)
 assert.equal(busy,false)
})
test('Queued cars leave space around a stationary long SUV',()=>{
 const lead={s:12850,dir:1,d:2.57,length:4.96,kind:'suv',speed:24,pace:1}
 const tail={...lead,s:12823}
 const v={s:12880,d:2.57,speed:0,heading:0}
 for(let i=0;i<400;i++){
  trafficStep(lead,2,[lead,tail],v,1/60,i/60)
  trafficStep(tail,4,[lead,tail],v,1/60,i/60)
  if(Math.abs(v.d-lead.d)<2)assert.ok(v.s-lead.s>5.4)
  if(Math.abs(lead.d-tail.d)<2)assert.ok(lead.s-tail.s>5)
 }
})
