// Inventory of deployable inputs and first-party code. Never traverse private settings, caches or generated output.
import {readdirSync,readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {extname,join,dirname} from 'node:path'
import sharp from 'sharp'
import ts from 'typescript'
import postcss from 'postcss'
import assert from 'node:assert/strict'
const dirs=['src','tools','analytics','public','tests']
const files=readdirSync('.',{withFileTypes:true}).filter(x=>x.isFile()&&(!x.name.startsWith('.')||['.env.example','.gitignore'].includes(x.name))).map(x=>x.name)
for(const d of dirs)for(const item of readdirSync(d,{recursive:true,withFileTypes:true})){
 if(item.isFile())files.push(join(item.parentPath,item.name).replaceAll('\\','/'))
}
const results=['Path\tBytes\tCheck'],bad=[]
for(const file of files.sort()){
 const b=readFileSync(file),ext=extname(file)
 let status='Readable text'
 try{
  assert.ok(b.length>0)
  if(/\.(webp|jpg|svg|png)$/.test(ext)){
    const {info}=await sharp(b).raw().toBuffer({resolveWithObject:true})
    status='Decoded '+info.width+'x'+info.height
  }else if(/\.(js|ts|mjs|gs)$/.test(ext)){
    const src=ts.createSourceFile(file,b.toString(),ts.ScriptTarget.Latest,false,ext==='.ts'?ts.ScriptKind.TS:ts.ScriptKind.JS)
    if(src.parseDiagnostics.length)throw Error(src.parseDiagnostics[0].messageText)
    status='Parsed source'
  }else if(ext==='.css'){
    postcss.parse(b.toString(),{from:file});status='Parsed CSS'
  }else if(ext==='.json'){
    JSON.parse(b.toString().replace(/^\uFEFF/,''));status='Parsed JSON'
  }else if(ext==='.glb'){
    assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length)
    status='GLB header and length. See inspect-assets for geometry'
  }else if(ext==='.ktx2'){
    assert.equal(b.toString('ascii',1,7),'KTX 20')
    status='KTX2 '+b.readUInt32LE(20)+'x'+b.readUInt32LE(24)
  }else if(ext==='.mp3'){
    assert.ok(b.subarray(0,3).toString()==='ID3'||b[0]===255);status='MP3 header'
  }else if(ext==='.wasm'){
    assert.ok(WebAssembly.validate(b));status='Validated WASM'
  }else if(ext==='.hdr'){
    assert.ok(b.toString('ascii',0,15).includes('#?'));status='HDR header'
  }else if(ext==='.html'){
    const links=[...b.toString().matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)].map(x=>x[1].split(/[?#]/)[0]).filter(x=>x&&!x.includes(':')&&!x.includes('$'))
    const missing=links.filter(x=>![join(dirname(file),x),join('public',x),join('.',x)].some(existsSync))
    if(missing.length)throw new Error('Missing '+missing.join(' '))
    status='Local HTML links '+links.length
  }else assert.ok(!b.toString().includes('\u0000'))
 }catch(e){status='CHECK '+e.message.slice(0,240);bad.push([file,status])}
 results.push([file,b.length,status].join('\t'))
}
mkdirSync('.qa',{recursive:true})
writeFileSync('.qa/inventory.tsv',results.join('\n')+'\n')
console.log(files.length,'files',bad.length,'flags',bad)
if(bad.length)process.exitCode=1
