import './landing.css'
import {icon as i,type Icon} from './icons'
import {driverName} from './driver'
import {configured,sharing,setSharing} from './analytics'
import {data as d,save,chooseModel,profiles,newProfile,selectProfile} from './state'

const cars=['Véloce V10','Altis','Montclair 130']
const paints=['#aa1426','#235777','#797267']
const shots=['veloce','altis','montclair']
const go=(key:string,ic:Icon,text:string,cls='')=>`<button class="${cls}" type="submit" value="${key}">${i(ic)}${text}</button>`
const icon=(key:string,ic:Icon,label:string)=>`<button class="square" id="${key}" type="button" title="${label}" aria-label="${label}">${i(ic)}</button>`
const $=<E extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<E>(s)!
let model=d.setup?d.car.model:1
const dest=new URLSearchParams(location.search).get('go')||''
const shortcuts=['map','garage','freeroam','photo','settings','toll','village','fuel','summit']
function build(){
 $('#launch').innerHTML=`<div class="cove" aria-hidden="true"><b></b><div class="deck"></div></div>
 <header><div class="studio"><i><img src="./st.png" alt=""></i><span>SOOBAN TALHA<small>TECHNOLOGIES</small></span></div>
 <nav>${icon('drivers','UserRound','Driver profiles')}${icon('sound',d.muted?'VolumeX':'Volume2','Toggle sound')}${icon('expand','Maximize','Fullscreen')}</nav></header>
 <section class="stage" aria-label="Vehicle preview"><div class="turntable"></div><img id="hero" alt="" draggable="false">
 <div class="selector">${icon('prev','ChevronLeft','Previous car')}<div><strong id="carname" aria-live="polite"></strong><div id="dots"></div></div>${icon('next','ChevronRight','Next car')}</div></section>
 <form id="entry">
 <h1><img alt="AURÉVOLT DRIVE" src="./aurevolt.svg"></h1>
 <label class="name">${i('UserRound')}<input id="driver-name" type="text" placeholder="Driver name" aria-label="Driver name" autocomplete="nickname" maxlength="18" required></label>
 <button id="lpStart" type="submit" value="${shortcuts.includes(dest)?dest:''}">${i('Play')}Enter game${i('ChevronsRight')}</button>
 <div class="shortcuts">${go('garage','Warehouse','Garage')}${go('map','Map','Map')}${go('freeroam','MountainSnow','Roam')}</div>
 ${configured?`<label class="opt"><input type="checkbox" id="opt" ${sharing()?'checked':''}>Share name & drive stats <a href="./licenses.html#privacy-sec" aria-label="Privacy details">${i('Info')}</a></label>`:''}
 <output id="status" role="status"></output>
 </form>
 <footer><a href="./licenses.html">${i('BookOpen')}Licenses</a><button type="button" id="places">${i('MapPin')} Explore ${i('ArrowUpRight')}</button></footer>
 <dialog id="chooser"><div class="heading"><strong id="label"></strong>${icon('close','X','Close')}</div><div id="list"></div></dialog>`
 const name=$<HTMLInputElement>('#driver-name')
 name.value=d.setup?driverName(d.name):''
 name.oninput=()=>name.setCustomValidity('')
 const dialog=$<HTMLDialogElement>('#chooser')
 $('#close').onclick=()=>dialog.close()
 $('#drivers').onclick=()=>{
   $('#label').textContent='Drivers'
   const slots=profiles()
   const list=$('#list')
   list.innerHTML=''
   for(const profile of slots){
     const b=document.createElement('button')
     b.textContent=profile.name+'  ·  '+profile.playerId.slice(-8).toUpperCase()
     b.onclick=()=>{setSharing(false);selectProfile(profile);model=d.car.model;build()}
     list.appendChild(b)
   }
   const fresh=document.createElement('button')
   fresh.innerHTML=i('Plus')+'New driver'
   fresh.onclick=()=>{setSharing(false);newProfile();model=1;build();$<HTMLInputElement>('#driver-name').focus()}
   list.appendChild(fresh)
   dialog.showModal()
 }
 $('#places').onclick=()=>{
   $('#label').textContent='Explore'
   $('#list').innerHTML=[['village','Village'],['summit','Summit'],['toll','Toll plaza'],['fuel','Fuel station']].map(([id,label])=>`<button data-go="${id}"><img src="./gallery/${id}.jpg" alt="">${label}</button>`).join('')
   $('#list').querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.onclick=()=>{dialog.close();launch(b.dataset.go!)})
   dialog.showModal()
 }
 $('#sound').onclick=()=>{d.muted=!d.muted;$('#sound').innerHTML=i(d.muted?'VolumeX':'Volume2');$('#sound').setAttribute('aria-pressed',String(!d.muted))}
 if(!document.fullscreenEnabled)$('#expand').hidden=true
 $('#expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
 $('#prev').onclick=()=>choose(model-1)
 $('#next').onclick=()=>choose(model+1)
 let down=0
 $('#hero').onpointerdown=e=>{down=e.clientX;$('#hero').setPointerCapture(e.pointerId)}
 $('#hero').onpointerup=e=>{if(Math.abs(e.clientX-down)>35) choose(model+(e.clientX<down?1:-1))}
 function launch(action:string){
   const nickname=driverName(name.value)
   if(!nickname){
     name.setCustomValidity('Enter a nickname with a letter or number.')
     name.reportValidity()
     return
   }
   if(!d.setup)d.car.paint=paints[model]
   d.name=nickname
   d.setup=true
   chooseModel(model)
   if(!save()){$('#status').textContent='Allow site storage to save your driver.';return}
   const opt=document.querySelector<HTMLInputElement>('#opt')
   if(opt&&opt.checked!==sharing())setSharing(opt.checked)
   location.assign('./play.html'+(shortcuts.includes(action)?'?go='+action:''))
 }
 $<HTMLFormElement>('#entry').onsubmit=e=>{e.preventDefault();launch((e.submitter as HTMLButtonElement)?.value||'')}
 choose(model)
}
function choose(m:number){
 model=(m+3)%3
 const hero=$<HTMLImageElement>('#hero')
 hero.src='./thumbs/'+shots[model]+'.webp'
 hero.alt=cars[model]
 $('#carname').textContent=cars[model]
 $('#dots').innerHTML=cars.map((_,j)=>`<b class="${model===j?'on':''}"></b>`).join('')
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches) hero.animate([{opacity:.25,translate:'4% 0'},{opacity:1,translate:'0 0'}],{duration:400,easing:'ease-out'})
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
addEventListener('keydown',e=>{if(document.activeElement?.matches('input')||$('dialog').hasAttribute('open'))return
 if(e.key==='ArrowRight'||e.key==='ArrowLeft')choose(model+(e.key==='ArrowRight'?1:-1))})
build()
