import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const url=process.env.TEST_URL||'http://127.0.0.1:4897/'
mkdirSync('.qa',{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const page=await b.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url,{waitUntil:'networkidle'})
 await page.evaluate(()=>document.fonts.ready)
 await page.waitForTimeout(550)
 const hashLinks=await page.locator('a[href^="#"]').evaluateAll(all=>all.filter(e=>!document.querySelector(e.hash)).map(e=>e.href))
 assert.deepEqual(hashLinks,[])
 for(const [width,height] of [[1600,900],[1366,768],[1024,768],[768,1024],[844,390],[390,844],[320,568]]){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(160)
  let issue=await page.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth))
  console.log(width,height,'overflow',issue)
  if(issue)errors.push('Overflow '+width)
  await page.screenshot({path:'.qa/site-'+width+'.jpg',quality:93})
  if(width===390){
   await page.click('#site-toggle')
   await page.click('#site-links a[href="#vehicles"]')
   assert.equal(await page.getAttribute('#site-toggle','aria-expanded'),'false')
   await page.waitForTimeout(1200)
   await page.screenshot({path:'.qa/site-fleet.jpg'})
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
  }
 }
 await page.setViewportSize({width:1280,height:800})
 await page.click('#site-links a[href*="licenses"]')
 await page.waitForLoadState('networkidle')
 console.log('Licenses',await page.title(),await page.locator('#sounds').innerText().then(t=>t.length))
 await page.screenshot({path:'.qa/site-rights.jpg'})
 assert.deepEqual(errors,[])
}finally{await b.close()}
