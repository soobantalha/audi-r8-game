import {newID} from './driver'

// Analytics auto-sync is ON by default so drive stats reach Google Sheets automatically.
// Players can disable or re-enable it anytime in Settings or Player profile ('no' persists locally).
// This is the public submission URL, never an editor link or a credential.
// Set VITE_ANALYTICS_URL to an empty string to disable reports on a fork.
const endpoint = (import.meta.env.VITE_ANALYTICS_URL ?? 'https://script.google.com/macros/s/AKfycbxmexKTMuUBbw483GNYJpalzLFO1KgymLjW6N7T7HrsYXhLG0lIZo03uTJheElo9vLELg/exec').trim()
export const configured = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint) 
const key='av-share-v2'
const queueKey='av-outbox-v2'
const read=(name:string)=>{try{return localStorage.getItem(name)}catch{return null}}
const write=(name:string,s:string)=>{try{localStorage.setItem(name,s)}catch{/* session only */}}
let enabled = configured && read(key) !== 'no'
export const sharing = ()=>enabled
type Context = {playerId:string;name:string;car:string;mode:string;distance:number}
type Kind='session'|'mode'|'car'|'heartbeat'|'pause'|'error'|'end'
let context:(()=>Context)|undefined
let profile='',session='',start=0,seconds=0,total=0,frames=0,sequence=0
let pending=false, retry=0, failures=0
let status=configured?(enabled?'Ready':'Off'):'Offline'
export function syncStatus(){return status}
function setStatus(label:string) {
  status=label
  const el=document.getElementById('sync-state')
  if(el)el.textContent=label
}
type Packet=Context & {eventId:string;type:Kind;session:string;seq:number;playSec:number;fps:number;device:string;message:string;at:number}
function loadQueue():Packet[]{
  try{
    const rows=JSON.parse(read(queueKey)||'[]')
    return Array.isArray(rows)?rows.filter(r=>r && r.at>Date.now()-86400000).slice(-40):[]
  }catch{return []}
}
let queue:Packet[]=enabled?loadQueue():[]
function persist(){write(queueKey,JSON.stringify(queue))}
async function flush(){
  if(!enabled || pending || !queue.length)return
  clearTimeout(retry)
  pending=true
  if(read(key)==='no'){setSharing(false);pending=false;return}
  const item=queue[0]
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),15000)
  try{
    const r=await fetch(endpoint,{method:'POST',body:JSON.stringify({...item,detail:item.playerId+' '+item.eventId}),keepalive:true,
      credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
      headers:{'Content-Type':'text/plain;charset=UTF-8'}})
    const result=await r.json()
    if(!r.ok || !result.ok || (result.eventId!==undefined && result.eventId!==item.eventId))throw Error('Unconfirmed')
    queue=queue.filter(p=>p.eventId!==item.eventId)
    persist()
    failures=0
    if(enabled)setStatus(result.eventId?'Synced':'Legacy Sheet')
  }catch{
    failures=Math.min(failures+1,6)
    if(enabled)setStatus('Retrying')
  }finally{
    pending=false
    clearTimeout(timer)
    if(enabled && queue.length)retry=window.setTimeout(flush,failures?2000*2**failures:160)
  }
}
export function setSharing(on:boolean){
  enabled=configured&&on
  write(key,enabled?'yes':'no')
  profile=''
  queue=[]
  persist()
  setStatus(enabled?'Connecting':'Off')
  if(enabled)track('session')
}
export function telemetryFrame(dt:number){
  if(!enabled || !profile)return
  seconds+=Math.min(.15,dt)
  if(dt>0 && dt<1){total+=dt;frames++}
}
export function track(type:Kind,message=''){
  if(!enabled||!context)return
  if(read(key)==='no'){enabled=false;queue=[];setStatus('Off');return}
  const ctx=context()
  if(!ctx.name||ctx.name==='Driver 01')return
  if(profile!==ctx.playerId){
    session=newID()
    profile=ctx.playerId
    seconds=total=frames=sequence=0
    start=ctx.distance
  }
  const seq=++sequence
  const device=matchMedia('(pointer:coarse)').matches?(Math.min(innerWidth,innerHeight)<620?'Mobile':'Tablet'):'Desktop'
  const item:Packet={...ctx,type,session,seq,device,eventId:session+'-'+seq,at:Date.now(),
    distance:Math.max(0,Math.round(ctx.distance-start)),playSec:Math.round(seconds),
    fps:total?Math.round(frames/total):0,message}
  queue.push(item)
  queue=queue.slice(-40)
  persist()
  void flush()
}
export function installAnalytics(get:()=>Context,playing:()=>boolean){
  if(!configured)return
  addEventListener('storage', e=>{
    if(e.key===key && e.newValue==='no'){
      enabled=false
      queue=[]
      clearTimeout(retry)
      setStatus('Off')
    }else if(e.key===key && e.newValue==='yes' && configured){
      enabled=true
      setStatus('Ready')
    }
  })
  context=get
  track('session')
  let errors=0
  addEventListener('error',e=>{
    if(enabled && errors++<5)track('error',(e.error?.name||'Runtime error')+' · line '+e.lineno)
  })
  addEventListener('unhandledrejection',()=>{if(enabled&&errors++<5)track('error','Promise rejection')})
  addEventListener('online',flush)
  setInterval(()=>{if(!document.hidden&&playing())track('heartbeat')},60000)
  addEventListener('visibilitychange',()=>{if(document.hidden)track('pause');else void flush()})
  addEventListener('pagehide',()=>track('end'))
}
