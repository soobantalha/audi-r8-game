import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {buildSection,size,Section} from './land'
import {clamp,road,tunnel,local,gates,width,isSnow} from './route'
import {tex,mat,box} from './car'
import {data,preset} from './state'
import {Vehicle} from './vehicle'
const cube=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1,1)
const tree=new T.PlaneGeometry(1,1).translate(0,.5,0)
const cross=mergeGeometries([tree,tree.clone().rotateY(Math.PI/2)])
function stream(name:string,color=true){
 const t=tex.load('./'+name+'_s.webp',()=>{
  if(preset().rank>=2)tex.load('./'+name+'.webp',m=>{
   t.image=m.image;t.needsUpdate=true
   if(name==='asphalt_02_Diffuse'&&preset().rank>=5)tex.load('./'+name+'_4k.webp',m=>{t.image=m.image;t.needsUpdate=true})
  })
 })
 t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=preset().rank>2?8:2;return t
}
const unlit=(color:string)=>new T.MeshBasicMaterial({color,toneMapped:false})
export class World{
 group=new T.Group();tiles=new Map<number,T.Group>();pending=new Set<number>()
 worker=new Worker(new URL('./land.worker.ts',import.meta.url),{type:'module'})
 version=0;center=1e7
 wet={value:0};snow={value:0};time={value:0}
 mats:Record<string,T.Material>={}
 traffic:T.Group[]=[];gate=new T.Group();cones=new T.Group()
 water=mat('#154764',.76,.19)
 constructor(){
  const asphalt=mat('#c8c8c8',.04,.89)
  asphalt.map=stream('asphalt_02_Diffuse');asphalt.normalMap=stream('asphalt_02_nor_gl',false)
  asphalt.normalScale.setScalar(.57)
  asphalt.roughnessMap=asphalt.metalnessMap=asphalt.aoMap=stream('asphalt_02_arm',false);asphalt.aoMapIntensity=.42
  asphalt.displacementMap=stream('asphalt_02_Displacement',false);asphalt.displacementScale=.009
  asphalt.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{wet:this.wet,snow:this.snow})
   s.fragmentShader='uniform float wet,snow;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float patches = texture2D(displacementMapWet,vMapUv*.32).r;
   float rain=wet*smoothstep(.16,.60,1.-patches);
   diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.6*rain),vec3(.72,.79,.83),snow*smoothstep(.15,.6,patches));`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.085,rain);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor+=rain*.38;')
   s.fragmentShader='uniform sampler2D displacementMapWet;\n'+s.fragmentShader
   s.uniforms.displacementMapWet={value:asphalt.displacementMap}
  }
  const stone=stream('aerial_rocks_02_Diffuse'),grass=stream('grass_path_2_Diffuse'),ice=stream('snow_02_Diffuse')
  const ground=mat('#ffffff');ground.vertexColors=true;ground.map=grass
  ground.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{rocks:{value:stone},ice:{value:ice},snow:this.snow,t:this.time})
   s.vertexShader='varying vec3 vPos;varying vec3 vSlope;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPos=position;vSlope=normal;')
   s.fragmentShader='varying vec3 vPos;varying vec3 vSlope;uniform sampler2D rocks,ice;uniform float snow,t;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 weight=pow(abs(normalize(vSlope)),vec3(4.));weight/=max(.001,dot(weight,vec3(1.)));
    vec3 rock=mix(texture2D(rocks,vPos.xy/6.).rgb,texture2D(rocks,vPos.zy/6.).rgb,weight.x/(weight.x+weight.z+.001));
    rock=mix(rock,texture2D(rocks,vPos.xz/6.).rgb,weight.y);
    vec3 g=texture2D(map,vPos.xz/5.).rgb*vec3(.48,.75,.37);
    float alpine=clamp(vColor.g+snow,0.,1.);
    vec3 base=mix(g,rock,clamp(1.-weight.y+.3*vColor.b,0.,1.));
    float cloud= .72+.27*sin(vPos.z*.027+t*.07+sin(vPos.x*.04));
    diffuseColor.rgb=cloud*mix(base,texture2D(ice,vPos.xz/5.).rgb,alpine*(.4+.6*weight.y));`).replace('#include <color_fragment>','')
  }
  const grit=mat('#a29682');grit.map=stone
  const boulder=mat('#b1aca9');boulder.map=stone;boulder.normalMap=stream('aerial_rocks_02_nor_gl',false)
  const needles=tex.load('./pine.webp');needles.colorSpace=T.SRGBColorSpace
  const fir=new T.MeshLambertMaterial({map:needles,color:'#adc7b5',side:T.DoubleSide,alphaTest:.46})
  fir.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb+=vec3(.014,.022,.023);')
   s.uniforms.t=this.time;s.vertexShader='uniform float t;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=uv.y*uv.y*.012*sin(t*1.3+instanceMatrix[3].x);')
  }
  const metal=mat('#9298a3',.76,.27)
  this.mats={road:asphalt,stripe:mat('#eeeeea'),land:ground,tree:fir,rock:boulder,grit,rail:metal,post:metal,marker:mat('#eaeaea'),reflect:unlit('#ff873e'),tube:unlit('#fff4cd'),wall:mat('#626364'),lodge:mat('#895a40'),roof:mat('#292729'),window:mat('#643c1d')}
  for(const m of Object.values(this.mats))m.side=T.DoubleSide
  const ripple=asphalt.normalMap.clone();ripple.repeat.set(65,65);this.water.normalMap=ripple;this.water.fog=false;this.water.normalScale.set(.18,.31)
  const water=new T.Mesh(new T.PlaneGeometry(1600,1600),this.water);water.rotation.x=-Math.PI/2;this.group.add(water);water.name='lake'
  const lime=unlit('#d3ff3f')
  for(const sign of [-1,1]){
   box(this.gate,lime,.14,3,.14,sign*4.35,1.5,0)
   box(this.gate,unlit('#151c1e'),.38,2,.08,sign*4.35,1.65,0)
   for(let j=0;j<3;j++)box(this.gate,lime,.4,.2,.09,sign*4.35,1.22+j*.42,0).rotation.z=-sign*.38
  }
  box(this.gate,new T.MeshBasicMaterial({color:'#caff36',transparent:true,opacity:.52}),8.7,.04,.26,0,.09,0)
  const coneGeo=new T.ConeGeometry(.23,.72,10),cones=new T.InstancedMesh(coneGeo,mat('#ff540c'),12)
  gates(5).forEach(({s,d},i)=>{
   for(let j=0;j<2;j++){const p=road(s,d+(j?1.55:-1.55));cones.setMatrixAt(i*2+j,new T.Matrix4().makeTranslation(p.x,p.y+.38,p.z))}
  })
  this.cones.add(cones)
  for(const side of [-1,1]){const p=road(210,side*1.6);const line=box(this.cones,lime,.1,.02,8,p.x,p.y+.05,p.z);line.rotation.y=-p.a}
  this.group.add(this.gate,this.cones)
  this.worker.onmessage=({data:d})=>{if(d.version!==this.version)return;this.pending.delete(d.id);if(Math.abs(d.id-this.center)<=preset().radius)this.insert(d)}
  for(let j=0;j<4;j++){
   const g=new T.Group(),paint=mat(['#692721','#535d6e','#eaeae7','#292c31'][j],.61,.27)
   box(g,paint,1.79,.7,4.2,0,.58,0)
   box(g,mat('#17232b',.4,.15),1.54,.54,2.39,0,1.16,.18)
   box(g,paint,1.57,.07,2.45,0,1.45,.18)
   for(const side of [-1,1]){
    box(g,unlit('#f53023'),.41,.13,.08,side*.62,.7,2.1)
    box(g,unlit('#fff9e3'),.44,.12,.08,side*.62,.7,-2.1)
    for(const wheel of [-1,1])box(g,mat('#141414'),.21,.53,.61,side*.828,.27,1.34*wheel)
   }
   g.userData={s:0,dir:j%2?-1:1};this.group.add(g);this.traffic.push(g)
  }
 }
 clear(){
  this.version++;this.pending.clear();for(const id of this.tiles.keys())this.release(id)
  this.center=1e7
 }
 release(id:number){
  const g=this.tiles.get(id);if(!g)return
  this.group.remove(g);this.tiles.delete(id)
  for(const item of g.children)if(item instanceof T.InstancedMesh)item.dispose();else if(item instanceof T.Mesh)item.geometry.dispose()
 }
 insert(section:Section){
  const {id,parts,props,detail}=section;this.release(id)
  const group=new T.Group();group.userData.detail=detail
  for(const [name,attr] of Object.entries(parts)){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(attr.positions,3));geo.setAttribute('uv',new T.BufferAttribute(attr.uvs,2))
   if(attr.colors.length)geo.setAttribute('color',new T.BufferAttribute(attr.colors,3))
   geo.setIndex(new T.BufferAttribute(attr.indices,1));geo.computeVertexNormals()
   const mesh=new T.Mesh(geo,this.mats[name]);mesh.receiveShadow=detail;group.add(mesh)
  }
  const tmp=new T.Object3D()
  for(const [key,rows] of Object.entries(props)){
   const mesh=new T.InstancedMesh(key==='tree'?detail?cross:tree:key==='rock'?rock:cube,this.mats[key],rows.length)
   rows.forEach(([x,y,z,a,w,h,d,k],i)=>{
    tmp.position.set(x,y,z);tmp.rotation.y=a;tmp.scale.set(w,h,key==='tree'?w:d);tmp.updateMatrix()
    mesh.setMatrixAt(i,tmp.matrix)
    if(key==='tree')mesh.setColorAt(i,new T.Color(k,k,k).lerp(new T.Color(1,.99,1),isSnow(id*size)*.9))
   })
   mesh.castShadow=detail&&['tree','rock','wall','lodge','post'].includes(key);mesh.receiveShadow=detail
   group.add(mesh)
  }
  this.tiles.set(id,group);this.group.add(group)
 }
 stream(s:number){
  const center=Math.floor(s/size)
  if(this.center===center)return
  this.center=center
  const {radius,trees}=preset()
  for(const id of this.tiles.keys())if(Math.abs(id-center)>radius)this.release(id)
  for(let i=0;i<=radius;i++)for(const id of i?[center+i,center-i]:[center]){
   const detail=i<2,density=trees*(detail?1:.55)
   if(this.tiles.get(id)?.userData.detail===detail||this.pending.has(id))continue
   if(i===0)this.insert(buildSection(id,true,trees))
   else{this.pending.add(id);this.worker.postMessage({id,density,detail,version:this.version})}
  }
 }
 update(v:Vehicle,t:number,dt:number,wet:number,snow:number,mode:number,next?:{s:number,d:number}){
  this.stream(v.s);this.wet.value=wet;this.snow.value=clamp(snow*.8+.2*isSnow(v.s));this.time.value=t
  this.water.normalMap!.offset.x=t*.018;this.water.normalMap!.offset.y=t*.005
  const lake=this.group.getObjectByName('lake')!,p=road(v.s-local(v.s)+(local(v.s)>5490?5600:0)+650,450)
  lake.position.set(p.x,-5,p.z);lake.visible=local(v.s)<1300||local(v.s)>5490
  this.gate.visible=!!next&&mode!==5;this.cones.visible=mode===5
  if(next){const q=road(next.s,next.d);this.gate.position.set(q.x,q.y+.06,q.z);this.gate.rotation.set(0,-q.a,-q.bank,'YXZ')}
  const inTunnel=tunnel(v.s)&&local(v.s)>3770&&local(v.s)<3875
  for(const [id,g] of this.tiles)g.visible=!inTunnel||Math.abs(id-this.center)<=1
  let collision=false
  this.traffic.forEach((g,i)=>{
   g.visible=data.traffic&&preset().rank>=2&&(mode===0||mode===6||mode===1)
   if(!g.visible)return
   const u=g.userData
   if(!u.started||Math.abs(u.s-v.s)>300){u.s=v.s+100+i*55;u.started=true}
   const lane=u.dir*width(u.s)*.48
   if(dt>0)u.s+=u.dir*dt*(12+i*.85)*(u.s<v.s&&v.s-u.s<14&&Math.abs(v.d-lane)<1.85&&u.dir>0?clamp((v.s-u.s-4)/10):1)
   const p=road(u.s,lane);g.position.set(p.x,p.y+.02,p.z)
   g.rotation.set((road(u.s+1).y-p.y)*u.dir,-p.a+(u.dir<0?Math.PI:0),-p.bank*u.dir,'YXZ')
   if(dt&&Math.abs(v.s-u.s)<3.9&&Math.abs(v.d-lane)<1.75){collision=v.collide()||collision;u.s+=u.dir*45}
  })
  return collision
 }
}
