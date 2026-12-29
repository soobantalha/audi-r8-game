import * as T from 'three'
import { preset } from './state'
export class Clouds {
  gpu = false
  wind = { value: 0 }
  amount = { value: 0 }
  light = { value: 1 }
  constructor(material: T.MeshBasicMaterial) {
    if (preset().rank < 2) return
    const worker = new Worker(new URL('./cloud.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      worker.terminate()
      this.gpu = data.gpu
      const n = data.size
      const volume = new T.Data3DTexture(data.cells, n, n, n)
      volume.format = T.RedFormat
      volume.wrapR = volume.wrapT = volume.wrapS = T.RepeatWrapping
      volume.minFilter = volume.magFilter = T.LinearFilter
      volume.needsUpdate = true
      material.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, {
          volume: { value: volume },
          amount: this.amount,
          wind: this.wind,
          lum: this.light,
        })
        s.fragmentShader =
          'uniform highp sampler3D volume;uniform float amount,wind,lum;\n' +
          s.fragmentShader.replace(
            '#include <map_fragment>',
            `
    #include <map_fragment>
    float height=smoothstep(.55,.72,vMapUv.y);
    vec3 cloud=vec3(vMapUv.x*4.+wind,vMapUv.y*2.7,wind*.4);
    float opacity=0.;
    if(height>.0){
     for(int i=0;i<6;i++){
      float layer=float(i)*.053;
      float density=texture(volume,cloud+vec3(layer*.2,0.,layer)).r;
      opacity+=(1.-opacity)*smoothstep(.39,.79,density)*.32;
     }
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.78,.89)*lum,opacity*height*amount);
    `,
          )
      }
      material.needsUpdate = true
    }
  }
}
