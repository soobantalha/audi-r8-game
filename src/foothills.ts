import * as T from 'three'
import { tex } from './car'
import { clamp } from './route'

// Keep the foothills at a different visual distance from the glacier panorama.
// The shoreline sits at lake level and falls below the eye as the car climbs.
export class Foothills extends T.Mesh<T.CylinderGeometry, T.MeshBasicMaterial> {
  constructor() {
    const image = tex.load('./brienz.webp')
    image.wrapS = T.MirroredRepeatWrapping
    image.colorSpace = T.SRGBColorSpace
    image.repeat.x = 4
    const material = new T.MeshBasicMaterial({
      map: image,
      transparent: true,
      fog: false,
      side: T.BackSide,
      toneMapped: false,
      depthWrite: false,
    })
    super(new T.CylinderGeometry(480, 480, 472, 192, 1, true), material)
    this.renderOrder = -2
    material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      float u=1.-abs(mod(vMapUv.x,2.)-1.);
      float height=(vMapUv.y-.5)*.9833;
      float shore=.109+.175*(1.-smoothstep(.0,.3,u));
      float y=shore+height*3.34;
      vec3 shoreColor=texture2D(map,vec2(vMapUv.x,clamp(y,.002,.999))).rgb;
      float crest=mix(.67,.387,smoothstep(.08,.54,u))+.128*smoothstep(.87,.99,u);
      float mask=1.-smoothstep(crest-.114,crest+.044,y);
      mask*=1.-smoothstep(.29,.48,shoreColor.r)*smoothstep(.015,.08,height);
      diffuseColor.rgb*=mix(shoreColor*vec3(.78,.90,.91),vec3(.17,.273,.34),.12);
      diffuseColor.a*=mask*smoothstep(-.235,-.088,height);
      diffuseColor.rgb=mix(vec3(.104,.178,.224),diffuseColor.rgb,smoothstep(-.024,.048,height));
     `,
      )
    }
  }
  update(position: T.Vector3, sun: number, fog: T.FogExp2) {
    this.position.set(position.x, position.y * 0.81 - 6.1, position.z)
    this.rotation.y = -0.88 + (position.x * 0.00024 + position.z * 0.00013)
    this.material.color.setScalar(0.036 + 0.92 * sun)
    this.material.opacity = clamp(1 - (fog.density - 0.0036) * 110)
  }
}
