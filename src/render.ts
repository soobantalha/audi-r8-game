import { coast, localRoad, onLane, turnout, surfaceKind } from './places'
import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { data, mobile, preset } from './state'
import { Car, tex, box, mat } from './car'
import { Clouds } from './clouds'
import { Vehicle } from './vehicle'
import { surface } from './land'
import { RoadReflections } from './reflections'
import { Foothills } from './foothills'
import { World } from './world'
import { clamp, mix, tunnel, road, random, onSpur, project } from './route'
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
export type View = 'drive' | 'garage' | 'photo'
const up = new T.Vector3(0, 1, 0)
function studio() {
  const g = new T.Group(),
    slate = mat('#24292e', 0.39, 0.3),
    walls = mat('#46515a', 0.48, 0.32),
    tube = new T.MeshBasicMaterial({ color: '#effaff', toneMapped: false })
  box(g, slate, 36, 0.16, 36, 0, -0.095, 0)
  box(g, slate, 36, 0.1, 36, 0, 6, 0)
  for (const side of [-1, 1]) {
    box(g, walls, 36, 6, 0.2, 0, 3, side * 14)
    for (let i = -5; i <= 5; i++) {
      box(g, slate, 0.13, 6, 0.16, i * 2.5, 3, side * 13.84)
      if (i % 3 === 0) box(g, tube, 0.085, 5.5, 0.06, i * 2.5 + 0.15, 3, side * 13.8)
      box(g, slate, 0.25, 6, 0.16, side * 13.8, 3, i * 2.6)
      box(g, slate, 0.022, 0.012, 30, i * 2, 0.004, 0)
      box(g, slate, 30, 0.012, 0.022, 0, 0.004, i * 2)
    }
    box(g, tube, 22, 0.06, 0.06, 0, 0.23, side * 13.79)
    box(g, tube, 22, 0.05, 0.26, 0, 5.9, side * 5)
    box(g, tube, 0.12, 0.05, 25, side * 4, 5.9, 0)
    const l = new T.SpotLight('#e2f1ff', 160, 18, 0.78, 0.82)
    l.position.set(side * 3, 5.71, -2)
    g.add(l, l.target)
  }
  const mirror = new Reflector(new T.PlaneGeometry(26, 26), {
    textureHeight: 512,
    textureWidth: 512,
    color: 0x454b53,
    clipBias: 0.001,
  })
  mirror.rotation.x = -Math.PI / 2
  mirror.position.y = -0.002
  g.add(mirror)
  g.userData.mirror = mirror
  return g
}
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
    focus: { value: 7 },
    aperture: { value: 0 },
    grade: { value: 0 },
    contrast: { value: 1 },
    exposure: { value: 1 },
    time: { value: 0 },
  }
  constructor() {
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
  varying vec2 coord;uniform sampler2D frame,depth;uniform vec2 resolution;uniform float focus,aperture,grade,contrast,exposure,time;
  float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
   float z=texture2D(depth,coord).x;
   float dist=.05*2000./(2000.-z*1999.95);
   float blur=min(1.,max(0.,abs(dist-focus)-1.85)/max(.1,dist))*aperture*12.;
   vec2 radial=coord-.5;
   float edge=dot(radial,radial);
   vec3 c;
   if(blur>.3){c=texture2D(frame,coord).rgb;for(int i=1;i<=20;i++){
   float n=float(i),a=n*2.39996;
   c+=texture2D(frame,coord+vec2(cos(a),sin(a))*sqrt(n*.05)*blur/resolution).rgb;
   }c/=21.;}else{
   c.r=texture2D(frame,coord+radial*edge*.014).r;
   c.g=texture2D(frame,coord).g;
   c.b=texture2D(frame,coord-radial*edge*.014).b;
   }
   c*=exposure;
   if(grade==1.)c*=vec3(1.28,1.,.74);
   if(grade==2.)c*=vec3(.79,1.02,1.25);
   if(grade==3.)c=vec3(dot(c,vec3(.21,.72,.07)));
   c*=1.-.46*dot(coord-.5,coord-.5);
   c+=(grain(coord*resolution+fract(time)*91.7)-.5)*.022;
   gl_FragColor=vec4(max(vec3(0.),(c-.18)*contrast+.18),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
    })
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), material))
  }
  draw(r: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, p: typeof photoDefault) {
    const u = this.uniforms
    r.getDrawingBufferSize(u.resolution.value)
    this.target.setSize(u.resolution.value.x, u.resolution.value.y)
    u.time.value = performance.now() * 0.001
    for (const key of ['aperture', 'grade', 'exposure', 'focus', 'contrast'] as const)
      u[key].value = p[key]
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
    antialias: !mobile || preset().rank >= 3,
    alpha: false,
    powerPreference: mobile ? 'low-power' : 'high-performance',
  })
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(58, 1, 0.05, 2000)
  car = new Car()
  reflections = new RoadReflections(this.car)
  world = new World(this.r)
  sun = new T.DirectionalLight('#ffe6c0', 2.25)
  ambient = new T.HemisphereLight('#e2efff', '#878e98', 1.15)
  sky = new T.Mesh(
    new T.CylinderGeometry(810, 810, 2100, 192, 1, true),
    new T.MeshBasicMaterial({ fog: false, side: T.BackSide, toneMapped: false }),
  )
  foothills = new Foothills()
  shotTime = 0
  private shotSide = 1
  clouds = new Clouds(this.sky.material)
  night = new T.Color('#192945')
  day = new T.Color('#bad1e3')
  fog = new T.FogExp2('#cbdced', 0.0029)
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
  spray = new T.PointsMaterial({ size: 0.105, transparent: true, opacity: 0.52, depthWrite: false })
  smoke = new T.BufferGeometry()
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
    this.sun.shadow.normalBias = 0.029
    this.sun.shadow.bias = -0.00018
    this.points.setAttribute('position', new T.BufferAttribute(new Float32Array(7200), 3))
    this.smoke.setAttribute('position', new T.BufferAttribute(new Float32Array(270), 3))
    const rain = new T.Points(this.points, this.particle),
      dust = new T.Points(this.smoke, this.spray)
    rain.frustumCulled = dust.frustumCulled = false
    this.car.root.add(dust)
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
  async load() {
    const [panorama, hdr] = await Promise.all([
      tex.loadAsync(
        this.r.capabilities.maxTextureSize >= 6800 && preset().rank >= 3
          ? './gornergrat.webp'
          : './gornergrat_s.webp',
      ),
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
    for (const m of [this.car.paint, this.car.rim]) {
      m.envMap = reflection
      m.envMapIntensity = 1.35
    }
    hdr.mapping = T.EquirectangularReflectionMapping
    this.scene.environment = hdr
    this.world.stream(data.run.s)
  }
  configure() {
    const { rank } = preset()
    this.scale = 1
    this.world.clear()
    this.world.setRoadQuality(rank)
    this.sun.castShadow = this.r.shadowMap.enabled = rank > 1 && data.shadows
    const reach = rank >= 3 ? 48 : 29
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
    this.sun.shadow.camera.updateProjectionMatrix()
    const res = rank > 4 ? 3072 : rank >= 3 ? 2048 : 1024
    if (this.sun.shadow.mapSize.x !== res) {
      this.sun.shadow.mapSize.set(res, res)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
    this.resize()
  }
  resize() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    const ratio = Math.min(
      preset().ratio,
      Math.max(1, devicePixelRatio),
      Math.sqrt((mobile ? 1750000 : 3800000) / w / h),
    )
    this.r.setPixelRatio(Math.max(0.36, ratio * this.scale * data.res * (this.lowPower ? 0.8 : 1)))
    this.r.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.overlay.width = w
    this.overlay.height = h
  }
  performance(dt: number) {
    this.frames++
    this.elapsed += dt
    if (this.elapsed > 2.8) {
      const fps = this.frames / this.elapsed,
        min = this.lowPower ? 24 : preset().fps
      const factor = fps < min * 0.76 ? -0.1 : fps > min * 0.94 ? 0.04 : 0
      if (data.adaptive && factor !== 0) {
        const old = this.scale
        this.scale = clamp(this.scale + factor, mobile || this.lowPower ? 0.59 : 0.78, 1)
        if (old !== this.scale) this.resize()
      }
      this.frames = this.elapsed = 0
    }
  }
  weather(dt: number, v: Vehicle, garage: boolean) {
    const hour = data.hour,
      w = garage ? 0 : data.weather,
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
    this.car.paint.envMapIntensity = garage ? 1.5 : cover ? 0.08 : sun * cloud * 1.32
    this.car.rim.envMapIntensity = this.car.paint.envMapIntensity * 0.48
    this.sun.position.set(
      v.x + Math.cos((hour / 12) * Math.PI) * 48,
      v.y + 18 + Math.abs(day) * 41,
      v.z + 27,
    )
    this.sun.target.position.set(v.x, v.y, v.z)
    this.sun.color.set(day < 0 ? '#b4daff' : evening > 0.35 ? '#ffbd85' : '#ffe0b8')
    this.sun.intensity = garage ? 0.3 : cover ? 0.01 : sun * (storm ? 0.49 : 3.34) + flash
    this.ambient.intensity = garage ? 0.79 : cover ? 0.22 : 1.52 * sun * cloud + 0.15 + flash
    this.scene.environmentIntensity = garage ? 0.48 : cover ? 0.06 : 0.035 + 0.44 * sun * cloud
    this.scene.environmentRotation.y = 1.3 + this.time * 0.002
    this.r.toneMappingExposure = mix(
      this.r.toneMappingExposure,
      garage ? 1.04 : cover ? 1.4 : 1.03 + 0.27 * (1 - sun),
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
    this.fog.density = garage ? 0.004 : cover ? 0.026 : Math.max(density, 0.009 / preset().radius)
    this.foothills.visible = !garage && !cover && !coast(v.s)
    if (this.foothills.visible) this.foothills.update(this.camera.position, sun * cloud, this.fog)
    this.sky.visible = !cover && (!coast(v.s) || garage)
    this.sky.material.transparent = true
    this.sky.material.opacity = clamp(1 - (density - 0.0025) * 49)
    const drop = this.scene.getObjectByName('rain')!,
      n = cover || garage ? 0 : Math.floor((this.rain + this.flakes) * (preset().rank < 3 ? 920 : 2400))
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
    const smoke = this.smoke.getAttribute('position'),
      unpaved = onLane(v.s, v.d)
        ? surfaceKind(v.s) === 'gravel'
        : Math.abs(v.d) > 5 + turnout(v.s) && !onSpur(v.s, v.d),
      spray = this.wet > 0.3 || unpaved || v.slip > 0.1
    this.spray.color.set(this.wet > 0.3 ? '#ddecff' : unpaved ? '#947357' : '#dbdbe0')
    const count = garage
      ? 0
      : spray && Math.abs(v.speed) > 3
        ? 90
        : Math.abs(v.speed) < 1 && sun < 0.7
          ? 10
          : 0
    this.smoke.setDrawRange(0, count)
    for (let i = 0; i < count; i++) {
      const t = (this.time * 2.5 + rand()) % 1
      smoke.setXYZ(
        i,
        (i % 2 ? 1 : -1) * (0.83 + t * (rand() - 0.5)),
        0.15 + t * rand() * 0.62,
        1.85 + t * (0.6 + Math.abs(v.speed) * 0.14),
      )
    }
    smoke.needsUpdate = true
  }
  cockpit(v: Vehicle, active: boolean) {
    const c = this.overlay.getContext('2d')!,
      w = innerWidth,
      h = innerHeight
    c.clearRect(0, 0, w, h)
    if (!active) return
    const k = Math.min(w * 0.46, h * 0.65),
      x = w * 0.5,
      y = h * 0.95
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    c.fillStyle = '#0b1016'
    c.beginPath()
    c.roundRect(-0.44, -0.32, 0.88, 0.4, 0.13)
    c.fill()
    c.textAlign = 'center'
    c.fillStyle = '#d4ff36'
    c.font = 'italic bold .115px Arial'
    c.scale(0.001, 0.001)
    c.font = 'italic bold 112px Arial'
    c.fillText(String(Math.round(Math.abs(v.speed) * 3.6)), 0, -132)
    c.fillStyle = 'white'
    c.font = 'bold 43px Arial'
    c.fillText((v.speed < -0.2 ? 'R' : v.gear) + '   /   KM/H', 0, -65)
    c.fillStyle = '#c2ed3d'
    c.fillRect(-280, -260, (560 * v.rpm) / 8650, 11)
    c.restore()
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
      cam = this.camera,
      aspect = cam.aspect
    this.time += dt
    if (garage && !this.garage) {
      this.garage = studio()
      this.scene.add(this.garage)
    }
    if (this.garage) {
      this.garage.visible = garage
      this.garage.position.set(v.x, v.y, v.z)
      this.garage.userData.mirror.visible = preset().rank >= 3
    }
    this.world.group.visible = !garage
    const p = this.photo,
      angle = garage ? 0 : v.heading
    this.car.update(v, garage, this.light, this.brake, this.indicator, this.time)
    if (photo) this.car.root.rotation.y += p.rotation
    const origin = new T.Vector3(v.x, v.y, v.z),
      target = origin.clone(),
      pos = origin.clone()
    const c = garage ? (this.view === 6 ? 2 : -1) : photo ? -2 : data.camera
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
    let fov = 52 + Math.abs(v.speed) * 0.145
    cam.clearViewOffset()
    if (c === 2 || c === 3) {
      pos.add(
        new T.Vector3(
          c === 2 ? 0.337 : 0,
          c === 2 ? 0.966 : 1.01,
          c === 2 ? -0.19 : -1.08,
        ).applyAxisAngle(up, -angle),
      )
      target
        .copy(pos)
        .add(
          new T.Vector3(
            Math.sin(angle + this.look),
            Math.tan(v.pitch - 0.065 + this.elevation),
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
      target.y += 1.12
      target.x += Math.sin(angle) * 3.1
      target.z -= Math.cos(angle) * 3.1
      if (c === 4 || c === 5 || c === 6) target.copy(origin).y += 0.62
      if (c === 5) target.y += shot === 2 ? 0.63 : 0.25
      if (garage || photo) {
        const a = garage ? this.orbit : p.angle
        az = angle + Math.PI + a
        tilt = garage ? this.tilt : p.tilt
        dist = garage ? this.distance * 1.1 : p.distance
        target.copy(origin)
        target.y += garage ? 0.57 : p.height
        if (garage && this.view === 7) target.add(new T.Vector3(-0.86, -0.2, -1.21))
        if (photo) target.add(new T.Vector3(p.pan, 0, 0).applyAxisAngle(up, -angle))
        fov = garage ? 33 : T.MathUtils.radToDeg(2 * Math.atan(18 / p.lens))
        const narrow = aspect < 0.96
        if (garage || document.querySelector('.studio-tools')) {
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
        tilt -= v.pitch * (c === 5 ? Math.cos(az - angle) : 1)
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
        const center = onLane(v.s, v.d) ? localRoad(q.s,v.d) : 0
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
      if (c === 0 || c === 1) target.y += v.pitch * 3.1
    }
    if (data.shake && v.hit > 0.3 && view === 'drive') pos.y += v.hit * 0.067 * Math.sin(this.time * 98)
    cam.fov = fov
    cam.updateProjectionMatrix()
    cam.position.lerp(pos, snap || c < 0 || c === 2 || c === 3 || c === 5 ? 1 : 1 - Math.exp(-dt * 18))
    cam.lookAt(target)
    this.weather(dt, v, garage)
    const hit = !garage && this.world.update(v, this.time, simDt, this.wet, this.snow, mode, next)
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
    const movie = c === 5 && !mobile && preset().rank >= 3 && !this.lowPower && this.scale > 0.8
    if ((photo || movie) && this.r.extensions.has('EXT_color_buffer_float')) {
      this.lens ??= new Lens()
      this.lens.draw(
        this.r,
        this.scene,
        cam,
        photo
          ? p
          : {
              ...photoDefault,
              focus: cam.position.distanceTo(origin),
              aperture: shot === 2 ? 0.055 : 0.14,
              contrast: 1.035,
              exposure: 1.07,
            },
      )
    } else this.r.render(this.scene, cam)
    return hit
  }
}
