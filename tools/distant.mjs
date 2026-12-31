// Derive compact traffic LODs from the two shipped traffic variants.
// Meshopt only. Source GLBs, pivots, cockpit and textures stay untouched.
import {NodeIO,getBounds} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {dedup,join,meshopt,prune,simplify,weld,dequantize,flatten} from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'
import assert from 'node:assert/strict'
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder})
for(const [src,dest] of [['fortuner-traffic','utility-far'],['tourer','tourer-far']]){
  const doc=await io.read('public/car/'+src+'.glb')
  const bounds=()=>getBounds(doc.getRoot().listScenes()[0])
  const before=bounds()
  await doc.transform(dequantize(),flatten())
  const palette={body:[.15,.22,.26],trim:[.015,.021,.028],rim:[.32,.36,.40],tail:[.45,.018,.01],glass:[.022,.048,.07]}
  const m=Object.fromEntries(Object.entries(palette).map(([key,rgb])=>[key,doc.createMaterial(key).setBaseColorFactor([...rgb,1]).setMetallicFactor(.32).setRoughnessFactor(.41).setDoubleSided(true)]))
  for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
    const name=p.getMaterial().getName()
    const kind=/^body$|carpaint/.test(name)?'body':/tail/.test(name)?'tail':/glass/.test(name)?'glass':/chrome|rim/.test(name)?'rim':'trim'
    p.setMaterial(m[kind])
    for(const sem of p.listSemantics())if(sem!=='POSITION')p.setAttribute(sem,null)
  }
  await doc.transform(prune(),dedup(),join(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.055,error:.045}),meshopt({encoder:MeshoptEncoder,level:'medium'}))
  const after=bounds()
  for(const key of ['min','max'])before[key].forEach((v,i)=>assert.ok(Math.abs(after[key][i]-v)<.06))
  await io.write('public/car/'+dest+'.glb',doc)
  console.log(src,doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives().map(p=>p.getIndices().getCount()/3)))
}
