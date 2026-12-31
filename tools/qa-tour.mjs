import { chromium } from 'playwright-core'
import { enterGame } from './enter.mjs'
import { strict as assert } from 'node:assert'
import { readdirSync, mkdirSync } from 'node:fs'
mkdirSync('.qa',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1152,height:648},deviceScaleFactor:1.5})
const errors=[],analytics=[]
p.setDefaultTimeout(60000)
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
p.on('pageerror',e=>errors.push(e.message))
p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
await p.route('https://script.google.com/**',r=>{analytics.push(r.request().method());return r.abort()})
const click=id=>p.locator('[data-act="'+id+'"]:visible').first().click()
const wait=ms=>p.waitForTimeout(ms)
const shot=async name=>{await wait(500);await p.screenshot({path:'.qa/tour-'+name+'.jpg',quality:91,scale:'css'})}
try{
  await p.goto(process.env.TEST_URL||'http://127.0.0.1:4897/')
  await enterGame(p,true)
  await click('profile')
  const share=p.locator('input[data-field=shareStats]')
  if(await share.count())assert.equal(await share.isChecked(),false)
  console.log('Profile, analytics disabled by default',await share.count())
  await click('back')
  for(const state of [true,false]){
    await click('fullscreen')
    await p.waitForFunction(s=>Boolean(document.fullscreenElement)===s,state)
  }
  console.log('Fullscreen on/off')
  await click('settings')
  const quality=p.locator('select[data-field=quality]')
  assert.equal(await quality.inputValue(),'6')
  const sizes=[]
  for(const n of [5,6,7,9,6]){
    await quality.selectOption(String(n))
    await wait(530)
    const width=await p.evaluate(()=>document.querySelector('#scene').width)
    console.log('Quality',n,await quality.inputValue(),'buffer px',width)
    assert.equal(Number(await quality.inputValue()),n)
    sizes.push(width)
  }
  assert.ok(new Set(sizes).size>1)
  for(const id of ['audio','ctrl','disp','world','gfx']){
    await click('stab-'+id)
    assert.ok((await p.locator('.stab-body').innerText()).length>0)
  }
  await shot('settings')
  await click('back')
  const sounds=readdirSync('public/sounds').filter(x=>x.endsWith('.mp3'))
  const clips=await p.evaluate(async sounds=>{
    const ctx=new AudioContext(),out=[]
    for(const s of sounds){
      const clip=await ctx.decodeAudioData(await (await fetch('./sounds/'+s)).arrayBuffer())
      const data=clip.getChannelData(0)
      let peak=0
      for(const v of data)peak=Math.max(peak,Math.abs(v))
      if(!Number.isFinite(peak)||peak<.001)throw Error('Invalid signal in '+s)
      out.push([s,clip.duration.toFixed(2),peak.toFixed(2)])
    }
    await ctx.close()
    return out
  },sounds)
  console.log('Web Audio decoded vehicle clips, seconds and peak',JSON.stringify(clips))
  await click('map')
  await click('summit')
  assert.match(await p.locator('.map-preview-body strong').innerText(),/Eagle Summit/i)
  await click('plus')
  await click('minus')
  await shot('summit-map')
  await click('travel')
  await p.waitForSelector('.hud')
  await wait(1800)
  console.log('Arrival',await p.locator('#region').textContent())
  assert.match(await p.locator('#region').textContent(),/Eagle Summit/i)
  await p.keyboard.down('w')
  await wait(800)
  await p.keyboard.up('w')
  assert.ok(Number(await p.locator('#speed').textContent())>0)
  await shot('summit')
  await click('map')
  await p.locator('.explore [data-act^=pump-]').click()
  const station=await p.locator('.map-preview-body strong').textContent()
  console.log('Fuel',station)
  assert.match(station,/Fuel/i)
  await click('travel')
  await wait(2400)
  await shot('pump')
  console.log('Pump arrival',await p.locator('#region').textContent(),await p.locator('#limit').textContent())
  assert.equal(await p.locator('#region').textContent(),station)
  assert.equal(await p.locator('#limit').textContent(),'FUEL')
  await click('map')
  await click('site-0')
  assert.match(await p.locator('.map-preview-body strong').textContent(),/Chalet/)
  await click('navigate')
  await p.waitForSelector('.hud')
  await shot('gps')
  await click('pause')
  await click('resume')
  await p.waitForSelector('.hud')
  console.log('Analytics attempts',analytics.length,'errors',errors.length)
  assert.deepEqual(analytics,[])
  assert.deepEqual(errors,[])
} catch(e){
  console.log('Failure',String(e).slice(0,500),errors.slice(-3))
  await shot('failure')
  process.exitCode=1
} finally {await browser.close()}
