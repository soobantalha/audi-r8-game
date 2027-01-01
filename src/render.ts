import { coast, localRoad, onLane } from './places'
import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { data, mobile, preset, setShowcaseQuality } from './state'
import { Car, tex, box, mat, canvasMap } from './car'
import { Clouds } from './clouds'
import { Vehicle } from './vehicle'
import { surface } from './land'
import { RoadReflections } from './reflections'
import { fx } from './fx'
import { Foothills } from './foothills'
import { World } from './world'
import { clamp, mix, tunnel, road, random, onSpur, project, local } from './route'
export const views = ['Orbit', 'Front', 'Rear', 'Left', 'Right', 'Top', 'Interior', 'Wheel']
export const photoDefault = {
  angle: 0.64,
  tilt: 0.23,
  distance: 7,
  pan: 0,
  height: 0.64,
  lens: 48,
  focus: 7,
  aperture: 0,
  exposure: 1,
  contrast: 1,
  grade: 0,
  rotation: 0,
}
export type View = 'drive' | 'garage' | 'photo' | 'hero'
const up = new T.Vector3(0, 1, 0)
function studio() {
  // Luxury architectural showroom: obsidian basalt floor, warm walnut slats & champagne-brass halo
  const g = new T.Group(),
    floor = mat('#111317', 0.45, 0.24),
    wood = mat('#3c291b', 0.08, 0.68),
    gold = new T.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#d8aa64',
      emissiveIntensity: 0.42,
      metalness: 0.9,
      roughness: 0.22,
    }),
    tube = new T.MeshBasicMaterial({ color: '#fff3dc', toneMapped: false })
  box(g, floor, 42, 0.2, 42, 0, -0.11, 0)
  box(g, mat('#0d0f12', 0.2, 0.55), 42, 0.14, 42, 0, 6.2, 0)
  const wallGeo = new T.CylinderGeometry(14.5, 14.5, 6.3, 48, 1, true)
  const wallMesh = new T.Mesh(wallGeo, new T.MeshStandardMaterial({ color: '#141312', roughness: 0.62, metalness: 0.18, side: T.BackSide }))
  wallMesh.position.y = 3.1
  g.add(wallMesh)
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2
    const slat = box(g, i % 6 === 0 ? gold : wood, 0.12, 6.2, 0.24, Math.cos(a) * 14.1, 3.1, Math.sin(a) * 14.1)
    slat.rotation.y = -a + Math.PI / 2
  }
  const halo = new T.Mesh(new T.TorusGeometry(4.4, 0.085, 12, 64), tube)
  halo.rotation.x = Math.PI / 2
  halo.position.y = 5.92
  g.add(halo)
  const innerHalo = new T.Mesh(new T.TorusGeometry(2.6, 0.05, 10, 64), tube)
  innerHalo.rotation.x = Math.PI / 2
  innerHalo.position.y = 5.94
  g.add(innerHalo)
  const ring = new T.Mesh(new T.TorusGeometry(3.45, 0.048, 10, 72), gold)
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.024
  g.add(ring)
  const ped = new T.Mesh(new T.CylinderGeometry(3.42, 3.58, 0.055, 64), mat('#171a20', 0.52, 0.22))
  ped.position.y = -0.024
  g.add(ped)
  // Rear wall AURÉVOLT DRIVE brass plaque
  const plaque = canvasMap(768, 256)
  const pc = plaque.ctx
  pc.fillStyle = '#181410'
  pc.fillRect(0, 0, 768, 256)
  pc.fillStyle = '#efd29e'
  pc.font = 'bold 64px Arial'
  pc.textAlign = 'center'
  pc.textBaseline = 'middle'
  pc.fillText('AURÉVOLT DRIVE', 384, 106)
  pc.fillStyle = '#a8b6c7'
  pc.font = '600 26px Arial'
  pc.fillText('SOOBAN TALHA TECHNOLOGIES', 384, 168)
  const sign = new T.Mesh(
    new T.PlaneGeometry(7.2, 2.4),
    new T.MeshStandardMaterial({ map: plaque.map, emissiveMap: plaque.map, emissive: '#cbd5e1', emissiveIntensity: 0.42, roughness: 0.35 }),
  )
  sign.position.set(0, 3.05, -13.6)
  g.add(sign)
  // Keep showroom SpotLights separate from garage visibility so toggling garage never changes NUM_SPOT_LIGHTS.
  const rigLights: T.SpotLight[] = []
  for (const [sx, sz, col, inten] of [
    [-4.8, 5.4, '#eef6ff', 138],
    [4.8, 5.4, '#e2eefc', 112],
    [0, -6.8, '#cbd5e1', 126],
  ] as [number, number, string, number][]) {
    const l = new T.SpotLight(col, 0, 24, 0.72, 0.85, 1.35)
    l.castShadow = false
    l.visible = true
    l.position.set(sx, 5.75, sz)
    l.userData.baseIntensity = inten
    rigLights.push(l)
  }
  g.userData.lights = rigLights
  const mirror = new Reflector(new T.PlaneGeometry(28, 28), {
    textureHeight: 512,
    textureWidth: 512,
    color: 0x16181c,
    clipBias: 0.001,
  })
  mirror.rotation.x = -Math.PI / 2
  mirror.position.y = -0.002
  g.add(mirror)
  // Dark obsidian basalt surround ring framing the illuminated turntable
  const darkCap = new T.Mesh(
    new T.RingGeometry(3.48, 16, 64),
    new T.MeshStandardMaterial({ color: '#0d0f12', roughness: 0.24, metalness: 0.42 }),
  )
  darkCap.rotation.x = -Math.PI / 2
  darkCap.position.y = 0.004
  g.add(darkCap)
  g.userData.mirror = mirror
  return g
}
type LensFx = { motion?: number; ssao?: number; rays?: number; sunPos?: T.Vector2 }
class Lens {
  target = new T.WebGLRenderTarget(8, 8, {
    type: T.HalfFloatType,
    samples: mobile ? 0 : 4,
    depthTexture: new T.DepthTexture(8, 8),
  })
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  uniforms = {
    frame: { value: this.target.texture },
    depth: { value: this.target.depthTexture },
    resolution: { value: new T.Vector2() },
    sunPos: { value: new T.Vector2(0.5, 0.5) },
    focus: { value: 7 },
    aperture: { value: 0 },
    grade: { value: 0 },
    contrast: { value: 1 },
    exposure: { value: 1 },
    time: { value: 0 },
    motion: { value: 0 },
    ssao: { value: 0 },
    rays: { value: 0 },
  }
  constructor() {
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
  varying vec2 coord;uniform sampler2D frame,depth;uniform vec2 resolution,sunPos;uniform float focus,aperture,grade,contrast,exposure,time,motion,ssao,rays;
  float grain(vec2 p){
   vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
  }
  float lin(float z){return .05*2000./(2000.-z*1999.95);}
  float occ(vec2 uv,float d){
    if(d>100.)return 0.;
    float ao=0.;
    float radius=clamp(1.1/max(d,1.5),.0022,.015);
    for(int i=0;i<10;i++){
      float fi=float(i);
      float a=fi*2.39996+1.3;
      float rr=radius*(.3+.7*fract(fi*.618+sin(fi)*.21));
      float sd=lin(textureLod(depth,clamp(uv+vec2(cos(a),sin(a))*rr,vec2(.001),vec2(.999)),0.).x);
      float diff=d-sd;
      ao+=smoothstep(.03,.34,diff)*(1.-smoothstep(1.4,4.2,diff));
    }
    return clamp(ao*.15,0.,.62)*(1.-smoothstep(51.,100.,d));
  }
  void main(){
   float z=texture2D(depth,coord).x;
   float dist=lin(z);
   float blur=min(1.,max(0.,abs(dist-focus)-1.85)/max(.1,dist))*aperture*12.;
   vec2 radial=coord-.5;
   float edge=dot(radial,radial);
   vec3 c;
   if(blur>.3){c=texture2D(frame,coord).rgb;for(int i=1;i<=20;i++){
   float n=float(i),a=n*2.39996;
   c+=textureLod(frame,coord+vec2(cos(a),sin(a))*sqrt(n*.05)*blur/resolution,0.).rgb;
   }c/=21.;}
   else if(motion>.0004){
   c=vec3(0.);
   for(int i=0;i<10;i++){
    float t=float(i)/9.;
    vec2 q=coord-radial*motion*t*(.5+2.4*edge);
    c+=textureLod(frame,q,0.).rgb;
   }
   c/=10.;
   }else{
   c.r=texture2D(frame,coord+radial*edge*.002).r;
   c.g=texture2D(frame,coord).g;
   c.b=texture2D(frame,coord-radial*edge*.002).b;
   }
   c*=exposure;
   if(grade==1.)c*=vec3(1.28,1.,.74);
   if(grade==2.)c*=vec3(.79,1.02,1.25);
   if(grade==3.)c=vec3(dot(c,vec3(.21,.72,.07)));
   else{
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,1.08);
    c+=vec3(-.012,.004,.02)*(1.-smoothstep(0.,.4,l));
    c*=vec3(1.035,1.01,.975);
   }
   if(ssao>.001)c*=1.-occ(coord,dist)*ssao;
   if(rays>.001){
    vec2 stepv=(sunPos-coord)/22.;
    vec2 p=coord;
    float w=1.;vec3 acc=vec3(0.);
    for(int i=0;i<22;i++){
     p+=stepv;
     vec3 s=textureLod(frame,clamp(p,vec2(.001),vec2(.999)),0.).rgb;
     float lum=max(0.,dot(s,vec3(.30,.60,.10))-.72);
     acc+=s*lum*w;
     w*=.93;
    }
    c+=acc*rays*.055;
   }
   c*=1.-.46*dot(coord-.5,coord-.5);
   c+=(grain(coord*resolution+fract(time)*91.7)-.5)*.006;
   gl_FragColor=vec4(max(vec3(0.),(c-.18)*contrast+.18),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
    })
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), material))
  }
  draw(r: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, p: typeof photoDefault, extra: LensFx = {}) {
    const u = this.uniforms
    r.getDrawingBufferSize(u.resolution.value)
    this.target.setSize(u.resolution.value.x, u.resolution.value.y)
    u.time.value = performance.now() * 0.001
    for (const key of ['aperture', 'grade', 'exposure', 'focus', 'contrast'] as const)
      u[key].value = p[key]
    u.motion.value = extra.motion ?? 0
    u.ssao.value = extra.ssao ?? 0
    u.rays.value = extra.rays ?? 0
    if (extra.sunPos) u.sunPos.value.copy(extra.sunPos)
    r.setRenderTarget(this.target)
    r.render(scene, camera)
    r.setRenderTarget(null)
    r.render(this.scene, this.camera)
  }
}
export class Simulation {
  canvas = document.querySelector<HTMLCanvasElement>('#scene')!
  overlay = document.querySelector<HTMLCanvasElement>('#glass')!
  r = new T.WebGLRenderer({
    canvas: this.canvas,
    antialias: !mobile || preset().rank >= 4,
    alpha: false,
    powerPreference: preset().rank===0?'low-power':'high-performance',
  })
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(58, 1, 0.05, 2000)
  car = new Car()
  reflections = new RoadReflections(this.car)
  world = new World(this.r)
  sun = new T.DirectionalLight('#ffe6c0', 2.25)
  ambient = new T.HemisphereLight('#e2efff', '#878e98', 1.15)
  sky = new T.Mesh(
    new T.CylinderGeometry(810, 810, 3300, 192, 1, true),
    new T.MeshBasicMaterial({ fog: false, side: T.BackSide, toneMapped: false }),
  )
  foothills = new Foothills()
  shotTime = 0
  private shotSide = 1
  clouds = new Clouds(this.sky.material)
  night = new T.Color('#192945')
  day = new T.Color('#93b4c9')
  fog = new T.FogExp2('#cbdced', 0.0029)
  studioLight=0
  private studioLights: T.SpotLight[] = []
  private studioActive = false
  updateStudio(){
    const palettes = [['#eef6ff','#e2eefc','#cbd5e1'],['#e8f6ff','#effaff','#ffffff'],['#76b2ff','#a3e635','#7194ff']]
    const mult = [1, 1.12, 0.86][this.studioLight]
    this.studioLights.forEach((obj, n) => {
      obj.color.set(palettes[this.studioLight][n])
      const base = [138, 112, 126][n] * mult
      obj.userData.baseIntensity = base
      obj.intensity = this.studioActive ? base : 0
    })
  }
  garage?: T.Group
  photo = { ...photoDefault }
  lens?: Lens
  view = 0
  orbit = 0.75
  tilt = 0.23
  distance = 6.5
  pan = 0
  initCam = true
  cameraYaw = 0
  lastCam = -1
  look = 0
  elevation = 0
  zoom = 1
  light = false
  indicator = 0
  brake = false
  wet = 0
  snow = 0
  rain = 0
  flakes = 0
  scale = 1
  lowPower = false
  frames = 0
  elapsed = 0
  quality = 0
  time = 0
  rainfall = { value: 0 }
  points = new T.BufferGeometry()
  particle = new T.PointsMaterial({ size: 0.058, transparent: true, depthWrite: false })
  spray = new T.PointsMaterial({ size: 0.22, transparent: true, opacity: 0.62, depthWrite: false })
  smoke = new T.BufferGeometry()
  private wheelDust!: T.Points
  private drops!: T.Points
  private overlayActive=false
  private chasePitch=0
  private chaseAnchor=new T.Vector3()
  private chaseEye=new T.Vector3()
  private studioBackground=new T.Color('#13110e')
  private lastOrigin=new T.Vector3()
  private fxPool = Array.from({ length: 180 }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1 }))
  private fxIdx = 0
  constructor() {
    this.r.toneMapping = T.ACESFilmicToneMapping
    this.r.shadowMap.type = T.PCFSoftShadowMap
    this.scene.fog = this.fog
    this.sky.renderOrder = -3
    this.sky.material.depthWrite = false
    this.scene.background = this.fog.color
    this.scene.add(
      this.sky,
      this.foothills,
      this.world.group,
      this.car.root,
      this.sun,
      this.sun.target,
      this.ambient,
    )
    Object.assign(this.sun.shadow.camera, {
      left: -27,
      right: 27,
      top: 27,
      bottom: -27,
      near: 1,
      far: 130,
    })
    this.sun.shadow.radius = mobile ? 2.4 : 3.2
    this.sun.shadow.normalBias = 0.032
    this.sun.shadow.bias = -0.00022
    this.points.setAttribute('position', new T.BufferAttribute(new Float32Array(7200), 3))
    this.smoke.setAttribute('position', new T.BufferAttribute(new Float32Array(180 * 3), 3))
    const rain = new T.Points(this.points, this.particle),
      dust = new T.Points(this.smoke, this.spray)
    rain.frustumCulled = dust.frustumCulled = false

    this.wheelDust = dust
    this.drops = rain
    this.scene.add(dust)
    this.scene.add(rain)
    rain.name = 'rain'
    this.particle.onBeforeCompile = (s) => {
      s.uniforms.rainfall = this.rainfall
      s.vertexShader =
        'uniform float rainfall;\n' +
        s.vertexShader.replace(
          '#include <logdepthbuf_vertex>',
          'gl_PointSize *= mix(1.,4.,rainfall);\n#include <logdepthbuf_vertex>',
        )
      s.fragmentShader =
        'uniform float rainfall;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `vec2 drop = gl_PointCoord-.5;
   drop.x+=rainfall*drop.y*.17;
   drop.x*=1.+rainfall*8.;
   diffuseColor.a *= 1.-smoothstep(.18,.5,length(drop));
   #include <opaque_fragment>`,
        )
    }
    this.spray.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a*=1.-smoothstep(.01,.5,length(gl_PointCoord-.5));\n#include <opaque_fragment>',
      )
    }
    this.configure()
    addEventListener('resize', () => this.resize())
    ;(navigator as any)
      .getBattery?.()
      .then((b: any) => {
        const check = () => {
          this.lowPower = !b.charging && b.level < 0.18
          this.resize()
        }
        check()
        b.addEventListener('levelchange', check)
        b.addEventListener('chargingchange', check)
      })
      .catch(() => {})
  }
  private skyFile=''
  private skySource(){
    const max = this.r.capabilities.maxTextureSize
    return max>=8192 && preset().rank>=4 && !mobile ? './gornergrat_8k.webp'
      : max>=6800 && preset().rank>=3 ? './gornergrat.webp' : './gornergrat_s.webp'
  }
  async load() {
    this.skyFile=this.skySource()
    const [panorama, hdr] = await Promise.all([
      tex.loadAsync(this.skyFile),
      new HDRLoader().loadAsync('./kloppenheim_06_puresky_hdri.hdr'),
      this.car.load(),
      this.world.loadFleet(),
      this.world.loadRocks().catch(() => {}),
    ])
    panorama.wrapS = T.MirroredRepeatWrapping
    panorama.repeat.x = 2
    panorama.colorSpace = T.SRGBColorSpace
    this.sky.material.map = panorama
    this.sky.rotation.y = -2.29
    const reflection = await tex.loadAsync('./alps.webp')
    reflection.colorSpace = T.SRGBColorSpace
    reflection.repeat.set(1, 1)
    reflection.mapping = T.EquirectangularReflectionMapping
    reflection.needsUpdate = true
    this.world.water.envMap = reflection
    this.world.water.envMapIntensity = 0.29
    this.world.water.onBeforeCompile = (s) => {
      s.uniforms.skyAtlas = { value: panorama }
      s.uniforms.skyLight = this.clouds.light
      s.uniforms.rippleTime = this.world.time
      s.vertexShader =
        'varying vec3 lakeCoords;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nlakeCoords=(modelMatrix*vec4(position,1.)).xyz;',
        )
      s.fragmentShader =
        'varying vec3 lakeCoords;uniform sampler2D skyAtlas;uniform float skyLight,rippleTime;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
    vec3 ray=normalize(lakeCoords-cameraPosition);
    vec3 refl=reflect(ray,vec3(0.,1.,0.));
    float u=fract((atan(refl.x,refl.z)+2.29)/6.2831853)*2.;
    float v=clamp(.398+2.62*refl.y/max(.1,length(refl.xz)),.04,.945);
    vec2 flow=texture2D(normalMap,lakeCoords.xz*.024+vec2(.013,-.032)*rippleTime).rg-.5;
    vec2 refraction=vec2(u,v)+vec2(.033,.21)*flow;
    refraction.y=clamp(refraction.y,.08,.976);
    vec3 reflection=texture2D(skyAtlas,refraction).rgb*skyLight*vec3(.53,.69,.82);
    float fresnel=pow(1.-clamp(refl.y,0.,1.),4.);
    float dist=length(cameraPosition-lakeCoords);
    vec3 depth=vec3(.014,.104,.145)*skyLight*(.92+flow.x*.3);
    vec3 lake=mix(depth,reflection,.07+.14*fresnel);
    lake=mix(lake,vec3(.131,.224,.322)*skyLight,smoothstep(25.,280.,dist)*.94);
    outgoingLight=lake+outgoingLight*.059;
    #include <opaque_fragment>
   `,
        )
    }
    hdr.mapping = T.EquirectangularReflectionMapping
    const pmrem = new T.PMREMGenerator(this.r)
    pmrem.compileEquirectangularShader()
    const envRT = pmrem.fromEquirectangular(hdr)
    pmrem.dispose()
    this.scene.environment = envRT.texture
    for (const m of [this.car.paint, this.car.rim]) {
      m.envMap = envRT.texture
      m.envMapIntensity = 1.28
    }
    this.clouds.sky.value = hdr
    this.world.stream(22690, 1.85)
    // Pre-build showroom & attach its SpotLights permanently to keep NUM_SPOT_LIGHTS constant (zero shader stalls).
    if (!this.garage) {
      this.garage = studio()
      this.garage.visible = false
      this.studioLights = this.garage.userData.lights ?? []
      for (const l of this.studioLights) this.scene.add(l, l.target)
      this.scene.add(this.garage)
      this.updateStudio()
    }
    // Pre-compile all 3 vehicle models after boot splash clears so startup stays responsive
    // while switching cars in Garage/Menu still hits warm WebGL programs.
    const warmAllCars = () => {
      if (!this.garage) return
      const prevVis = [this.car.r8.visible, this.car.fortuner.visible, this.car.defender.visible]
      this.car.r8.visible = this.car.fortuner.visible = this.car.defender.visible = true
      this.r.compile(this.scene, this.camera)
      ;[this.car.r8.visible, this.car.fortuner.visible, this.car.defender.visible] = prevVis
    }
    setTimeout(() => {
      if ('requestIdleCallback' in window) (window as any).requestIdleCallback(warmAllCars, { timeout: 1400 })
      else warmAllCars()
    }, 2200)
  }
  private inShowcase = false
  private applyQualityVisuals(force = false) {
    const { rank } = preset()
    this.world.setRoadQuality(rank)
    this.sun.castShadow = this.r.shadowMap.enabled = (this.inShowcase && !mobile) || (rank >= 2 && data.shadows)
    const reach = rank >= 3 ? 48 : 29
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
    this.sun.shadow.camera.updateProjectionMatrix()
    const res = mobile ? 768 : rank > 4 ? 3072 : rank >= 3 ? 2048 : 1024
    if (this.sun.shadow.mapSize.x !== res) {
      this.sun.shadow.mapSize.set(res, res)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
    if (force || this.inShowcase) this.scale = 1
    this.resize()
  }
  syncQuality(showcase: boolean) {
    if (this.inShowcase === showcase) return
    this.inShowcase = showcase
    setShowcaseQuality(showcase)
    this.applyQualityVisuals(true)
    this.r.shadowMap.needsUpdate = true
  }
  configure() {
    this.scale = 1
    this.world.clear()
    const path=this.skySource()
    const current=this.sky.material.map
    if(current && path!==this.skyFile){
      this.skyFile=path
      tex.load(path,next=>{
        if(this.skyFile===path){current.dispose();current.image=next.image;current.needsUpdate=true}
        next.dispose()
      })
    }
    this.applyQualityVisuals(true)
  }
  resize() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    const ratio = Math.min(
      preset().ratio,
      Math.max(1, devicePixelRatio),
      Math.sqrt((mobile ? (preset().rank>=4?1200000:820000) : 3100000) / w / h),
    )
    this.r.setPixelRatio(Math.max(0.36, ratio * this.scale * data.res * (this.lowPower ? 0.8 : 1)))
    this.r.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.overlay.width = w
    this.overlay.height = h
  }
  private headroom=0
  private lastShadow=0
  performance(dt: number) {
    if (this.inShowcase) return
    this.frames++
    this.elapsed += dt
    if (this.elapsed > (mobile?1.3:2.1)) {
      const fps = this.frames / this.elapsed,
        min = this.lowPower ? 24 : preset().fps
      const factor = fps < min * 0.65 ? -.15 : fps < min * .84 ? -.06 : fps > min * .97 ? .025 : 0
      if (data.adaptive && factor !== 0) {
        const old = this.scale
        this.scale = clamp(this.scale + factor, mobile || this.lowPower ? 0.59 : 0.78, 1)
        if(factor>0 && ++this.headroom<3) this.scale=old
        else this.headroom=0
        if (old !== this.scale) this.resize()
      }
      this.frames = this.elapsed = 0
    }
  }
  weather(dt: number, v: Vehicle, garage: boolean, hero=false) {
    const hour = hero ? 17.18 : data.hour,
      w = garage || hero ? 0 : data.weather,
      day = Math.sin(((hour - 6) * Math.PI) / 12),
      sun = garage ? 1 : clamp(day * 3 + 0.3, 0.036, 1),
      evening = clamp(1 - Math.abs(day) * 2)
    this.clouds.wind.value += dt * (w === 9 || w === 8 ? 0.031 : 0.003)
    this.clouds.amount.value = garage ? 0 : w === 0 ? 0.29 : 0.94
    this.clouds.light.value = sun * (w === 0 ? 1 : 0.46)
    this.rain = [0, 0, 0.32, 0.82, 1][w] || 0
    this.flakes = w === 6 ? 0.3 : w === 7 ? 0.7 : w === 8 ? 1 : 0
    const cover = garage ? false : tunnel(v.s)
    const factor = 1 - Math.exp(-0.9 * dt)
    this.wet = mix(this.wet, cover ? 0 : this.rain ? Math.min(1, this.rain * 1.8) : 0, factor)
    this.snow = mix(this.snow, cover ? 0 : this.flakes, factor * 0.48)
    const storm = !!w && w !== 9,
      cloud = storm ? 0.56 : 1,
      flash = w === 4 && Math.sin(this.time * 2.6) > 0.996 ? 1.6 : 0
    this.car.fPaint.envMapIntensity = this.car.paint.envMapIntensity = garage ? 0.92 : cover ? 0.08 : sun * cloud * 1.32
    this.car.rim.envMapIntensity = this.car.paint.envMapIntensity * 0.48
    this.sun.position.set(
      v.x + Math.cos((hour / 12) * Math.PI) * 48,
      v.y + 18 + Math.abs(day) * 41,
      v.z + 27,
    )
    this.sun.target.position.set(v.x, v.y, v.z)
    this.sun.color.set(day < 0 ? '#b4daff' : evening > 0.35 ? '#ffbd85' : '#ffe0b8')
    this.sun.intensity = garage ? 0.3 : cover ? 0.01 : sun * (storm ? 0.49 : 3.34) + flash
    fx.sunDir.value.copy(this.sun.position).sub(this.sun.target.position).normalize()
    fx.sunColor.value.copy(this.sun.color)
    fx.sunPower.value = clamp(this.sun.intensity * 0.3, 0, 1.25)
    this.ambient.intensity = garage ? 0.72 : cover ? 0.41 : (hero?1.87:1.55) * sun * cloud + 0.15 + flash
    this.scene.environmentIntensity = garage ? 0.62 : cover ? 0.1 : 0.08 + 0.72 * sun * cloud
    this.scene.environmentRotation.y = 1.3 + this.time * 0.002
    this.r.toneMappingExposure = mix(
      this.r.toneMappingExposure,
      garage ? 1.06 : cover ? 1.42 : 1.06 + 0.24 * (1 - sun),
      1 - Math.exp(-dt * 4),
    )
    this.sky.position.copy(this.camera.position)
    this.sky.material.color.setRGB(
      sun * cloud + 0.02,
      (sun * (1 - evening * 0.15) + 0.021) * cloud,
      (sun * (1 - evening * 0.29) + 0.09) * cloud,
    )
    ;(this.world.mats.window as T.MeshStandardMaterial).emissive.setRGB(
      1.7 * (1 - sun),
      0.85 * (1 - sun),
      0.26 * (1 - sun),
    )
    this.fog.color.copy(this.night).lerp(this.day, sun * cloud)
    const density =
      [0.0036, 0.005, 0.007, 0.011, 0.014, 0.031, 0.008, 0.014, 0.036, 0.003, 0.016][w] || 0.003
    this.fog.density = garage ? 0.004 : cover ? 0.018 : Math.max(density, 0.009 / preset().radius)
    fx.mist.value = garage
      ? 0
      : clamp((this.fog.density - 0.007) / 0.022 + this.wet * 0.35 + this.snow * 0.3, 0, 1)
    this.foothills.visible = !garage && !cover && !coast(v.s)
    if (this.foothills.visible) this.foothills.update(this.camera.position, sun * cloud, this.fog)
    this.sky.visible = !cover && (!coast(v.s) || garage)
    this.sky.material.transparent = true
    this.sky.material.opacity = clamp(1 - (density - 0.0025) * 49)
    const drop = this.drops,
      n = cover || garage ? 0 : Math.floor((this.rain + this.flakes) * (preset().rank < 3 ? 920 : 2400))
    drop.visible = n>0
    if (n) {
    drop.position.copy(this.camera.position)
    this.points.setDrawRange(0, n)
    const pos = this.points.getAttribute('position'),
      rand = random(613)
    this.rainfall.value = this.rain ? 1 : 0
    this.particle.size = this.flakes ? 0.087 : 0.042
    this.particle.opacity = this.flakes ? 0.86 : 0.58
    for (let i = 0; i < n; i++) {
      const a = this.time * (this.flakes ? 2 : 17)
      pos.setXYZ(
        i,
        ((rand() * 34 + this.time * (w === 8 ? 6 : 1)) % 34) - 17,
        12 - ((rand() * 18 + a) % 18),
        rand() * 34 - 17,
      )
    }
    pos.needsUpdate = true
    }
    // World-space surface-specific tire particles (dust, gravel stones, wet mud splashes, spray, snow, asphalt skid smoke!)
    const smoke = this.smoke.getAttribute('position'),
      surf = v.surface,
      mud = surf === 'mud',
      loose = surf === 'sand' || surf === 'gravel' || surf === 'dirt' || surf === 'grass' || surf === 'rock',
      snowy = !cover && this.flakes>0 && this.snow > 0.3,
      wet = !cover && this.wet > 0.22,
      speedAbs = Math.abs(v.speed),
      skid = !mud && !loose && !snowy && !wet && v.slip > 0.28 && speedAbs > 6.5,
      nearFall = !garage && !hero && !cover && Math.abs(local(v.s) - 11200) < 95
    if(garage||hero||!(mud||loose||snowy||wet||skid||nearFall)){
      if(this.wheelDust.visible) for(const p of this.fxPool) p.life=0
      this.wheelDust.visible=false
      return
    }
    this.wheelDust.visible=true
    this.spray.color.set(
      snowy
        ? '#f2f9ff'
        : mud
          ? '#4b331d'
          : wet && !loose
            ? '#d9eaff'
            : skid
              ? '#dbe2ea'
              : nearFall && !(loose || mud)
                ? '#e6f4ff'
                : surf === 'sand'
                  ? '#dcc296'
                  : surf === 'gravel'
                    ? '#c4b49a'
                    : surf === 'rock'
                      ? '#9aa0a6'
                      : surf === 'grass'
                        ? '#6f7e4e'
                        : surf === 'dirt'
                          ? '#9e7c58'
                          : '#d6dce2',
    )
    this.spray.size = mud ? 0.088 : snowy ? 0.16 : skid ? 0.26 : wet && !loose ? 0.115 : nearFall && !loose ? 0.38 : surf === 'gravel' ? 0.11 : 0.14
    this.spray.opacity = mud ? 0.48 : snowy ? 0.38 : skid ? 0.26 : wet && !loose ? 0.28 : nearFall && !loose ? 0.22 : 0.29
    const spawnCount = (mud || loose || snowy || wet || skid) && speedAbs > 4.6 ? Math.min(mobile?2:4,Math.ceil(speedAbs*.085)) : 0
    if (nearFall && Math.random() < 0.55) {
      const fp = road(v.s - local(v.s) + 11200, 18 + Math.random() * 6)
      const p = this.fxPool[this.fxIdx++ % this.fxPool.length]
      p.x = fp.x + (Math.random() - 0.5) * 8
      p.z = fp.z + (Math.random() - 0.5) * 8
      p.y = fp.y + 0.5 + Math.random() * 1.4
      p.vx = (Math.random() - 0.5) * 0.9
      p.vz = (Math.random() - 0.5) * 0.9
      p.vy = 0.65 + Math.random() * 0.8
      p.max = 1.6
      p.life = p.max
    }
    const sp = v.spec
    const sn = Math.sin(v.heading),
      cs = Math.cos(v.heading)
    for (let k = 0; k < spawnCount; k++) {
      const p = this.fxPool[this.fxIdx++ % this.fxPool.length]
      const side = (k % 2 ? 1 : -1) * sp.half
      const rz = -sp.rearZ
      p.x = v.x + cs * side - sn * rz + (Math.random() - 0.5) * 0.25
      p.z = v.z + sn * side + cs * rz + (Math.random() - 0.5) * 0.25
      p.y = v.y + 0.08 + Math.random() * 0.14
      const kick = Math.min(9, speedAbs * 0.38)
      p.vx = -sn * kick * (0.4 + Math.random() * 0.6) + (Math.random() - 0.5) * 1.8
      p.vz = cs * kick * (0.4 + Math.random() * 0.6) + (Math.random() - 0.5) * 1.8
      p.vy = (mud ? 2.4 : surf === 'gravel' ? 1.8 : 0.9) + Math.random() * (mud ? 2.2 : 1.1)
      p.max = mud ? .28 : .32
      p.life = p.max
    }
    for (let i = 0; i < this.fxPool.length; i++) {
      const p = this.fxPool[i]
      if (p.life > 0) {
        p.life -= dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        p.vy -= (mud || surf === 'gravel' || surf === 'rock' ? 9.5 : 1.1) * dt
        smoke.setXYZ(i, p.x, p.y, p.z)
      } else smoke.setXYZ(i, 0, -999, 0)
    }
    smoke.needsUpdate = true
  }
  cockpit(v: Vehicle, active: boolean) {
    const c = this.overlay.getContext('2d')!,
      w = innerWidth,
      h = innerHeight
    if((!active || !this.rain || tunnel(v.s)) && !this.overlayActive)return
    this.overlayActive=active && !!this.rain && !tunnel(v.s)
    c.clearRect(0, 0, w, h)
    if (!active) return
    // The instrument binnacle and steering hub belong to the model.
    // Never paint a fixed dashboard badge over a turning steering wheel.
    if (!this.rain || tunnel(v.s)) return
    const r = random(4),
      angle = 0.21 + Math.abs(Math.sin(this.time * 2.9)) * 2.3
    c.save()
    c.strokeStyle = 'rgba(255,255,255,.48)'
    for (let i = 0; i < this.rain * 540; i++) {
      const px = r() * w,
        py = (r() * h + this.time * 27) % h
      if (Math.atan2(h - py, px - w * 0.24) < angle && Math.hypot(px - w * 0.24, h - py) < h * 0.82)
        continue
      c.beginPath()
      c.ellipse(px, py, 1 + r() * 2, 2 + r() * 4, 0, 0, Math.PI * 2)
      c.stroke()
    }
    c.lineWidth = 6
    c.strokeStyle = '#141619'
    for (const a of [0.24, 0.6]) {
      c.beginPath()
      c.moveTo(a * w, h)
      c.lineTo(a * w + Math.cos(angle) * 0.82 * h, h - Math.sin(angle) * 0.82 * h)
      c.stroke()
    }
    c.restore()
  }
  frame(v: Vehicle, dt: number, view: View, mode: number, next?: { s: number; d: number }, simDt = 0) {
    const garage = view === 'garage',
      photo = view === 'photo',
      hero = view === 'hero',
      cam = this.camera,
      aspect = cam.aspect
    this.syncQuality(hero || garage)
    this.time += dt
    if (this.garage) {
      this.garage.visible = garage
      this.garage.position.set(v.x, v.y, v.z)
      this.garage.userData.mirror.visible = garage && !mobile && preset().rank >= 4
      if (this.studioActive !== garage) {
        this.studioActive = garage
        for (const l of this.studioLights) {
          l.intensity = garage ? (l.userData.baseIntensity ?? 120) : 0
        }
      }
      if (garage) {
        this.studioLights.forEach((l, idx) => {
          const pos = [[-4.8, 5.4], [4.8, 5.4], [0, -6.8]][idx]
          if (pos) l.position.set(v.x + pos[0], v.y + 5.75, v.z + pos[1])
          l.target.position.set(v.x, v.y + 0.8, v.z)
        })
      }
    }
    this.world.group.visible = !garage
    const p = this.photo,
      angle = garage ? 0 : v.heading
    this.world.group.matrixWorldAutoUpdate=!garage
    this.car.update(v, garage, this.light, this.brake, this.indicator, this.time)
    if (photo) this.car.root.rotation.y += p.rotation
    const origin = new T.Vector3(v.x, v.y, v.z),
      target = origin.clone(),
      pos = origin.clone()
    const c = garage ? (this.view === 6 ? 2 : -1) : photo ? -2 : hero ? -3 : data.camera
    let snap = this.initCam || c !== this.lastCam
    const shotSeconds = 6.4
    const before = Math.floor(this.shotTime / shotSeconds)
    if (snap) this.shotTime = 0
    else if (c === 5) this.shotTime = (this.shotTime + dt) % (4 * shotSeconds)
    const shot = Math.floor(this.shotTime / shotSeconds)
    if (c === 5 && before !== shot) snap = true
    if (snap) {
      this.shotSide = v.d > 0 ? 1 : -1
      const label = ['Rear tracking', 'Front tracking', 'Aerial', 'Telephoto'][shot]
      this.canvas.setAttribute('aria-label', c === 5 ? label + ' cinematic view' : 'AURÉVOLT DRIVE')
    }
    this.initCam = false
    this.lastCam = c
    this.cameraYaw = snap
      ? angle
      : this.cameraYaw +
        Math.atan2(Math.sin(angle - this.cameraYaw), Math.cos(angle - this.cameraYaw)) *
          (1 - Math.exp(-dt * 7))
    this.chasePitch=mix(this.chasePitch,v.pitch,snap?1:1-Math.exp(-dt*6.8))
    let fov = 52 + Math.abs(v.speed) * 0.115
    cam.clearViewOffset()
    if (c === 2 || c === 3) {
      const isDef = data.car.model === 2
      pos.add(
        new T.Vector3(
          c === 2 ? (isDef ? -.443 : data.car.model===1 ? .365 : .351) : 0,
          isDef ? (c === 2 ? 1.505 : 1.58) : data.car.model === 1 ? (c === 2 ? 1.415 : 1.44) : c === 2 ? .956 : 1.01,
          c === 2 ? (isDef ? 0.005 : data.car.model === 1 ? -0.035 : -.096) : isDef ? -1.3 : -1.08,
        ).applyQuaternion(this.car.root.quaternion),
      )
      target
        .copy(pos)
        .add(
          new T.Vector3(
            Math.sin(angle + this.look),
            Math.tan(v.pitch - (isDef && c===2 ? .145 : c===2 ? (data.car.model===0 ? .157 : .112) : .065) + this.elevation),
            -Math.cos(angle + this.look),
          ),
        )
      fov = c === 2 ? 81 : 72
    } else {
      let az = this.cameraYaw + this.look,
        tilt = 0.162 + this.elevation,
        dist = (c === 1 ? 5.45 : 7.65) * this.zoom
      if (c === 4) az += Math.PI
      if (c === 5) {
        // Dolly beside the rear wheel, approach from the front, rise over
        // the curve and finish with a long-lens follow along the centreline.
        const t = 0.5 - 0.5 * Math.cos(Math.PI * (this.shotTime / shotSeconds - shot))
        const side = this.shotSide
        const lens = [35, 50, 26, 85][shot]
        const sweep = [0.69 - 0.46 * t, Math.PI - 0.34 + 0.28 * t, -0.21 + 0.55 * t, 0.14 - 0.23 * t][
          shot
        ]
        dist = [7.7 + 1.6 * t, 11.8 - 1.35 * t, 13 + 6 * t, 19.8 - 2 * t][shot] * this.zoom
        tilt =
          [0.015 + 0.105 * t, 0.059 - 0.043 * t, 0.47 + 0.32 * t, 0.098 + 0.085 * t][shot] +
          this.elevation
        az = angle + side * sweep + this.look
        fov = T.MathUtils.radToDeg(2 * Math.atan(18 / (lens * Math.min(1.98, Math.max(1.26, aspect)))))
      }
      if (c === 6) {
        tilt = 0.66 + this.elevation
        dist = 14 * this.zoom
      }
      target.y += data.car.model === 2 ? 1.66 : data.car.model === 1 ? 1.48 : 1.12
      target.x += Math.sin(angle) * 3.1
      target.z -= Math.cos(angle) * 3.1
      if (c === 4 || c === 5 || c === 6) target.copy(origin).y += data.car.model ? 0.94 : 0.62
      if (c === 5) target.y += shot === 2 ? 0.63 : 0.25
    const autoSpin = garage && this.view === 0 && !document.activeElement?.matches('input,select')
    if (autoSpin) this.orbit += dt * 0.085
    if (hero) {
      az = angle + Math.PI + 0.62 + Math.sin(this.time * 0.14) * 0.085
      tilt = (aspect<1.04?.163:.05) + Math.sin(this.time * 0.11) * 0.015
      dist = (data.car.model === 2 ? 7.2 : data.car.model===1 ? 6.85 : 6.4) * Math.max(1, 1.34 / aspect)
      target
        .copy(origin)
        .add(new T.Vector3(0, data.car.model ? 1.05 : 0.7, 0))
      fov = 40
      if(aspect>1.04)cam.setViewOffset(innerWidth,innerHeight,-innerWidth*.167,innerHeight*.032,innerWidth,innerHeight)
      else cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*.1,innerWidth,innerHeight)
    } else if (garage || photo) {
      const a = garage ? this.orbit : p.angle
      az = angle + Math.PI + a
      tilt = garage ? this.tilt : p.tilt
      dist = garage ? this.distance * (data.car.model === 2 ? 1.38 : data.car.model === 1 ? 1.27 : 1.1) : p.distance
        target.copy(origin)
        target.y += garage ? (data.car.model ? 0.86 : 0.57) : p.height
        if (garage && this.view === 7) target.add(new T.Vector3(-0.86, -0.2, -1.21))
        if (photo) target.add(new T.Vector3(p.pan, 0, 0).applyAxisAngle(up, -angle))
        fov = garage ? 33 : T.MathUtils.radToDeg(2 * Math.atan(18 / p.lens))
        const narrow = aspect < 0.96
        if(garage && this.view!==7) {
          if(narrow) {dist*=Math.max(1.5,1.15/aspect);cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*.205,innerWidth,innerHeight)}
          else {dist*=Math.max(1,1.60/aspect);cam.setViewOffset(innerWidth,innerHeight,innerWidth*.139,innerHeight*.058,innerWidth,innerHeight)}
        }
        if (photo && document.querySelector('.studio-tools')) {
          const panel = document.querySelector('.studio-tools')?.getBoundingClientRect()
          if (panel && panel.width) {
            if (narrow) {
              cam.setViewOffset(innerWidth, innerHeight, 0, panel.height * 0.47, innerWidth, innerHeight)
              dist *= 1.47
            } else {
              cam.setViewOffset(innerWidth, innerHeight, panel.width * 0.49, 0, innerWidth, innerHeight)
              dist *= Math.max(1, 1.47 / aspect)
            }
          }
        }
      } else {
        dist *= Math.max(1, 1.06 / aspect)
        tilt -= this.chasePitch * Math.cos(az - angle)
        if (data.car.model && c < 2) tilt += 0.065
      }
      const anchor = garage || photo ? target : origin
      pos
        .copy(anchor)
        .add(
          new T.Vector3(
            -Math.sin(az) * dist * Math.cos(tilt),
            Math.sin(tilt) * dist + (garage || photo ? 0 : 1.1),
            Math.cos(az) * dist * Math.cos(tilt),
          ),
        )
      if (c === 5 && !this.look && (shot === 1 || shot === 3)) {
        const q = project(pos.x, pos.z, v.s)
        const center = onLane(v.s, v.d) ? localRoad(q.s, v.d) : 0
        const limit = center ? 2.1 : 4.1
        const adjusted = road(q.s, center + clamp(q.d - center, -limit, limit))
        pos.x = adjusted.x
        pos.z = adjusted.z
        pos.y = adjusted.y + Math.max(0.64, 1.1 + dist * Math.sin(tilt + v.pitch * Math.cos(az - angle)))
      } else pos.y = Math.max(pos.y, v.y + 0.21)
      if (!garage && tunnel(v.s)) {
        pos.y = Math.min(pos.y, v.y + 4.3)
        const q = project(pos.x, pos.z, v.s)
        if (Math.abs(q.d) > 4.65) {
          const wall = road(q.s, clamp(q.d, -4.65, 4.65))
          pos.x = wall.x
          pos.z = wall.z
        }
      } else if (!garage) {
        for (const f of [0.48, 0.75, 1]) {
          const q = project(mix(origin.x, pos.x, f), mix(origin.z, pos.z, f), v.s)
          if (Math.abs(q.d) > 6 && !onSpur(q.s, q.d))
            pos.y = Math.max(pos.y, v.y + (surface(q.s, q.d).y + 1.22 - v.y) / f)
        }
      }
      if (c === 0 || c === 1) target.y += this.chasePitch * 2.8
    }
    if (data.shake && v.hit > 0.3 && view === 'drive') pos.y += v.hit * 0.067 * Math.sin(this.time * 98)
    cam.fov = fov
    cam.updateProjectionMatrix()
    // Follow travel directly, filtering only changes in the camera offset.
    if(c===0||c===1||c===4||c===6){
      const jump=snap||origin.distanceToSquared(this.lastOrigin)>400
      this.chaseEye.lerp(pos.sub(origin),jump?1:1-Math.exp(-dt*10.5))
      this.chaseAnchor.lerp(target.sub(origin),jump?1:1-Math.exp(-dt*13.5))
      cam.position.copy(origin).add(this.chaseEye)
      cam.lookAt(target.copy(origin).add(this.chaseAnchor))
      this.lastOrigin.copy(origin)
    } else {cam.position.copy(pos);cam.lookAt(target)}
    this.weather(dt, v, garage, hero)
    const hit = !garage && !hero && this.world.update(v, this.time, simDt, this.wet, this.snow, mode, next)
    if (hero) this.world.update(v, this.time, 0, 0, 0, -1)
    // Dark warm studio backdrop inside garage so no bright blue sky bleeds through floor reflections
    if (garage) {
      this.sky.visible = false
      this.foothills.visible = false
      this.scene.background = this.studioBackground
    } else {
      this.scene.background = this.fog.color
    }
    // Only refresh moving shadows at half rate on constrained devices.
    // Refresh immediately on camera cuts, even on a stationary car.
    const map=this.r.shadowMap
    const slowShadows=mobile || this.scale<=.87 || (preset().rank<=2 && Math.abs(v.speed)<22)
    map.autoUpdate=photo || !slowShadows || !data.adaptive
    if(!map.autoUpdate && (snap || this.time-this.lastShadow>=1/30-.001)){
      map.needsUpdate=true
      this.lastShadow=this.time
    }
    this.cockpit(v, c === 2 && !garage)
    this.reflections.update(
      this.r,
      this.scene,
      this.time,
      !garage &&
        !mobile &&
        !this.lowPower &&
        preset().rank >= 3 &&
        (photo || c === 5 || preset().rank >= 4) &&
        this.scale > 0.8,
    )
    const floatTarget = this.r.extensions.has('EXT_color_buffer_float')
    const movie = c === 5 && !mobile && preset().rank >= 3 && !this.lowPower && this.scale > 0.8
    const driveLens =
      !photo && !movie && !garage && !hero && !mobile && !this.lowPower && preset().rank >= 3 && this.scale > 0.8
    if ((photo || movie || driveLens) && floatTarget) {
      this.lens ??= new Lens()
      cam.updateMatrixWorld()
      const sunNdc = cam.position.clone().addScaledVector(fx.sunDir.value, 600).project(cam)
      const facing = Math.max(
        0,
        new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).dot(fx.sunDir.value),
      )
      const sunOn = sunNdc.z < 1 && sunNdc.z > -1 && Math.abs(sunNdc.x) < 1.2 && Math.abs(sunNdc.y) < 1.2
      const rayStrength = sunOn
        ? facing *
          facing *
          clamp(fx.sunDir.value.y * 1.7 + 0.1) *
          clamp(this.sun.intensity / 2.4) *
          (1 - clamp(this.wet * 1.2 + this.snow * 0.6))
        : 0
      this.lens.draw(
        this.r,
        this.scene,
        cam,
        photo
          ? p
          : movie
            ? {
                ...photoDefault,
                focus: cam.position.distanceTo(origin),
                aperture: shot === 2 ? 0.055 : 0.14,
                contrast: 1.035,
                exposure: 1.07,
              }
            : {
                ...photoDefault,
                focus: cam.position.distanceTo(origin),
                aperture: 0,
                contrast: 1.04,
                exposure: 1,
              },
        {
          motion: photo ? 0 : Math.min(movie ? 0.04 : 0.034, (Math.abs(v.speed) / 90) * 0.036),
          ssao: photo ? 0 : movie ? 0.85 : 1,
          rays: photo ? 0 : rayStrength,
          sunPos: new T.Vector2(clamp(sunNdc.x * 0.5 + 0.5), clamp(sunNdc.y * 0.5 + 0.5)),
        },
      )
    } else this.r.render(this.scene, cam)
    return hit
  }
}
