import * as T from 'three'
import { preset } from './state'
export class Clouds {
  gpu = false
  sky = {value:null as T.Texture|null}
  wind = { value: 0 }
  amount = { value: 0 }
  light = { value: 1 }
  constructor(material: T.MeshBasicMaterial) {
    const horizon = `
      // Cylindrical projection retains vertical mountain faces at the edges of the screen.
      float elevation=(vMapUv.y-.5)*4.074074;
      float row=.398+elevation*2.62;
      vec3 range=texture2D(map,vec2(vMapUv.x,clamp(row,.002,.997))).rgb;
      vec3 haze=vec3(.45,.59,.76);
      vec3 sky=mix(vec3(.235,.474,.78),vec3(.041,.14,.34),smoothstep(.26,.98,elevation));
      vec2 skyUV=vec2(fract(vMapUv.x*.5+.295),.5+atan(max(0.,elevation))*.31831);
      vec3 sunSky=texture2D(skyPanorama,skyUV).rgb;
      sunSky=1.-exp(-sunSky*1.14);
      sky=mix(sky,sunSky*vec3(.72,.85,1.),.48);
      range=mix(range,sky,smoothstep(.784,.996,row));
      range=mix(haze,range,.7*smoothstep(.16,.49,row)+.28*smoothstep(.4,.91,row));
      diffuseColor.rgb*=range;
    `
    material.onBeforeCompile = (s) => {
      s.uniforms.skyPanorama=this.sky
      s.fragmentShader = 'uniform sampler2D skyPanorama;\n'+s.fragmentShader.replace('#include <map_fragment>', horizon)
    }
    if (preset().rank < 3) return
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
          skyPanorama:this.sky,
          amount: this.amount,
          wind: this.wind,
          lum: this.light,
        })
        s.fragmentShader =
          'uniform sampler2D skyPanorama;uniform highp sampler3D volume;uniform float amount,wind,lum;\n' +
          s.fragmentShader.replace(
            '#include <map_fragment>',
            `
    ${horizon}
    float height=smoothstep(.54,.635,vMapUv.y);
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
