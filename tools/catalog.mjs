// Render the game's licensed models to transparent launch and garage assets.
import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--enable-webgl']})
try{
 const p=await b.newPage()
 p.on('pageerror',e=>console.error(e.message))
 await p.goto('http://127.0.0.1:4927/tools/catalog.html',{waitUntil:'networkidle'})
 await p.waitForFunction(()=>typeof window.catalog==='function',null,{timeout:40000})
 for(const [i,n] of ['veloce','altis','montclair','traffic','tourer'].entries()){
  const img=await p.evaluate(i=>window.catalog(i),i)
  await writeFile((i<3?'public/thumbs/':'.qa/')+n+'.webp',Buffer.from(img.split(',')[1],'base64'))
  console.log(n)
 }
}finally{await b.close()}
