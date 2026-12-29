import {data} from './state'
import {Vehicle} from './vehicle'
import {tunnel,clamp,width} from './route'
export class Sound{
 ctx?:AudioContext;master!:GainNode;engine!:GainNode;wind!:GainNode;squeal!:GainNode;echo!:GainNode
 rev:OscillatorNode[]=[];noise!:AudioBuffer;filter!:BiquadFilterNode;lastGear=1
 music=new Audio('./summit.mp3')
 init(){
  if(this.ctx){if(this.ctx.state==='suspended')void this.ctx.resume();return}
  if(!window.AudioContext)return
  const a=this.ctx=new AudioContext()
  this.master=a.createGain();this.master.connect(a.destination)
  this.engine=a.createGain();this.engine.gain.value=0
  this.filter=a.createBiquadFilter();this.filter.frequency.value=500
  this.engine.connect(this.filter).connect(this.master)
  const delay=a.createDelay();delay.delayTime.value=.121;this.echo=a.createGain();this.echo.gain.value=0
  this.filter.connect(delay).connect(this.echo).connect(this.master);this.echo.connect(delay)
  for(const harmonic of [1,2,2.5,5,5.01,10]){
   const osc=a.createOscillator(),g=a.createGain()
   osc.type=harmonic===2?'sawtooth':'triangle';g.gain.value=harmonic===5?.44:.21
   osc.connect(g).connect(this.engine);osc.start();this.rev.push(osc)
  }
  this.noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate)
  const n=this.noise.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1
  const noise=(hz:number,q:number)=>{
   const node=a.createBufferSource(),b=a.createBiquadFilter(),g=a.createGain()
   g.gain.value=0;b.type='bandpass';b.frequency.value=hz;b.Q.value=q
   node.buffer=this.noise;node.loop=true;node.connect(b).connect(g).connect(this.master);node.start()
   return g
  }
  this.wind=noise(710,.5);this.squeal=noise(1590,27)
  this.music.loop=true;this.music.volume=data.muted?0:data.music*data.master;this.music.muted=data.muted
  void this.music.play().catch(()=>{})
  this.fx(167,.33,.22)
 }
 fx(freq=630,length=.076,strength=.14){
  const a=this.ctx;if(!a||data.muted)return
  const g=a.createGain();g.connect(this.master)
  const osc=freq?a.createOscillator():a.createBufferSource()
  if(osc instanceof OscillatorNode){
   osc.frequency.setValueAtTime(freq,a.currentTime);osc.frequency.exponentialRampToValueAtTime(freq*.56,a.currentTime+length)
  }else osc.buffer=this.noise
  g.gain.setValueAtTime(strength*data.ui,a.currentTime);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+length)
  osc.connect(g);osc.start();osc.stop(a.currentTime+length)
 }
 update(v:Vehicle,drive:boolean,gas:number,cruise:boolean,home:boolean){
  const a=this.ctx;if(!a)return
  const set=(x:AudioParam,target:number)=>x.setTargetAtTime(target,a.currentTime,.04)
  set(this.master.gain,data.muted?0:data.master)
  this.music.volume=data.music*data.master*(home||cruise?.72:0);this.music.muted=data.muted||document.hidden||!(home||cruise)
  set(this.engine.gain,drive?data.engine*(.135+.157*gas+.075*v.rpm/8500):0)
  this.rev.forEach((o,i)=>set(o.frequency,v.rpm/60*[1,2,2.5,5,5.01,10][i]))
  set(this.filter.frequency,270+gas*450+v.rpm*.139)
  set(this.echo.gain,tunnel(v.s)?.51:0)
  const gravel=Math.abs(v.d)>width(v.s),rain=data.weather>=2&&data.weather<=4
  set(this.wind.gain,drive?data.environment*(Math.abs(v.speed)*.0027+(rain?.13:gravel?.085:.008)):0)
  set(this.squeal.gain,drive?clamp(v.slip*4-.19)*data.engine*.49:0)
  if(this.lastGear!==v.gear&&drive)this.fx(0,.09,.29)
  this.lastGear=v.gear
 }
}
