import * as T from 'three'
import {loadPart} from './resources'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { data, mobile, preset } from './state'
import { Vehicle } from './vehicle'
import { fx } from './fx'
export const tex = new T.TextureLoader()
export function canvasMap(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!,
    map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return { ctx, map }
}
export const mat = (color: string, metalness = 0, roughness = 0.6) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
export function box(
  parent: T.Object3D,
  m: T.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
const lamp = (c: string) => new T.MeshBasicMaterial({ color: c, toneMapped: false })

// Soft additive lamp halo that grows in mist, fog, rain and snow.
let glowMap: T.CanvasTexture | null = null
function glowSprite(): { sprite: T.Sprite; material: T.SpriteMaterial } {
  if (!glowMap) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(255,246,220,1)')
    grd.addColorStop(0.32, 'rgba(255,236,190,.55)')
    grd.addColorStop(1, 'rgba(255,230,180,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 64, 64)
    glowMap = new T.CanvasTexture(c)
    glowMap.colorSpace = T.SRGBColorSpace
  }
  const material = new T.SpriteMaterial({
    map: glowMap,
    color: '#fff0cf',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  })
  const sprite = new T.Sprite(material)
  sprite.scale.set(1.5, 1.5, 1)
  sprite.renderOrder = 5
  return { sprite, material }
}

// Mount a slim opaque insert on the curved grille, under the club crest.
export function altisBadges(shell:T.Group, emblem:T.Material) {
  const insert = mat('#0b141b',.3,.28)
  for (const [sign,y,z,w] of [[-1,.948,-2.332,.202],[1,1.18,2.319,.167]]) {
    const back = new T.Mesh(new T.CircleGeometry(w*.58,32),insert)
    back.scale.y=.72
    back.position.set(0,y,z)
    back.rotation.y=sign<0?Math.PI:0
    const badge=new T.Mesh(new T.PlaneGeometry(w*.8,w*.67),emblem)
    badge.rotation.copy(back.rotation)
    badge.position.set(0,y,z+.003*sign)
    shell.add(back,badge)
  }
}

type FortWheel = { pivot: T.Group; wheel: T.Object3D; baseY: number }

export class Car {
  root = new T.Group()
  body = new T.Group()
  wheel: T.Group[] = []
  axle: T.Group[] = []
  steering = new T.Group()
  paint = new T.MeshPhysicalMaterial({
    metalness: 0.68,
    roughness: 0.21,
    clearcoat: 1,
    clearcoatRoughness: 0.105,
  })
  fPaint = new T.MeshPhysicalMaterial({
    metalness: 0.34,
    roughness: 0.34,
    clearcoat: 0.52,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.85,
  })
  rim = mat('#393939', 0.73, 0.31)
  caliper = mat('#e92419', 0.4, 0.4)
  leather = mat('#81312b')
  glass = new T.MeshPhysicalMaterial({
    color: '#101c26',
    metalness: 0.3,
    roughness: 0.075,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  head = mat('#f1faff', 0.4, 0.18)
  rear = mat('#bf0006', 0.45, 0.2)
  reverse = lamp('#d9efff')
  ind = [lamp('#ff8905'), lamp('#ff8905')]
  plate = canvasMap(512, 112)
  lights: T.SpotLight[] = []
  extras: T.Group[] = []
  oem: T.Object3D[] = []
  r8 = new T.Group()
  fortuner = new T.Group()
  defender = new T.Group()
  fWheels: FortWheel[] = []
  dWheels: FortWheel[] = []
  dPaint?: T.MeshPhysicalMaterial
  dTailMat?: T.MeshStandardMaterial
  dHeadMat?: T.MeshStandardMaterial
  glows: T.Sprite[] = []
  glowMats: T.SpriteMaterial[] = []
  blob?: T.Mesh
  indicatorMat = new T.MeshStandardMaterial({
    color: '#ff9d1d',
    emissive: '#ff7a00',
    emissiveIntensity: 0.4,
    roughness: 0.35,
    metalness: 0.2,
  })
  private fortScene?: T.Group
  private defScene?: T.Group
  private dashboard: { pivot: T.Group; axis: T.Vector3; name: string }[] = []

  async load() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [model, fort, def] = await Promise.all([
      loadPart(loader,'shared',0).then((g) => g.scene),
      loader.loadAsync(mobile && preset().rank<4?'./car/fortuner-mobile-drive.glb':mobile || preset().rank<=3 ? './car/fortuner-mobile.glb' : './car/fortuner.glb').then((g) => g.scene),
      loadPart(loader,'regional',0)
        .then((g) => g.scene)
        .catch((e) => {
          console.error('Defender GLB failed', e)
          return null
        }),
    ])
    this.root.add(this.body)
    this.body.add(this.r8, this.fortuner, this.defender)
    this.fortuner.visible = false
    this.defender.visible = false
    const blade = mat('#3b4146', 0.67, 0.33),
      grille = mat('#303030', 0.34, 0.48),
      steel = mat('#afbac2', 0.88, 0.31)
    for (const [m, path] of [
      [blade, 'trim'],
      [grille, 'grille'],
      [steel, 'Aluminum_2'],
    ] as const) {
      const t = tex.load('./car/r8.textures/' + path + '.jpg')
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.flipY = false
      t.colorSpace = T.SRGBColorSpace
      m.map = t
    }
    const mats: Record<string, T.Material> = {
      Paint: this.paint,
      Head: this.head,
      Tail: this.rear,
      Ruby: mat('#a40508', 0.44, 0.26),
      Caliper: this.caliper,
      Chrome: mat('#e9f4ff', 0.98, 0.14),
      Badge: mat('#ffffff', 0.8, 0.14),
      Grille: grille,
      Blade: blade,
      Steel: steel,
      Tyre: mat('#151619', 0.03, 0.78),
      Under: mat('#25282b', 0.67),
      Gloss: mat('#0b1017', 0.53, 0.18),
      Glass: this.glass,
      Leather: this.leather,
      Hub: mat('#222326', 0.8, 0.25),
      Rotor: mat('#474747', 0.6, 0.63),
      Rim: this.rim,
      Lens: new T.MeshPhysicalMaterial({
        color: '#afc2d7',
        roughness: 0.1,
        metalness: 0.25,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
      Steering: mat('#101114'),
      Black: mat('#121416'),
      Cabin: mat('#1b1c22'),
    }
    for (const m of Object.values(mats))
      if (!(m as T.MeshPhysicalMaterial).transparent) m.side = T.DoubleSide
    const codes = ['FL', 'FR', 'RL', 'RR']
    for (let i = 0; i < 4; i++) {
      const g = new T.Group(),
        rotor = new T.Group()
      g.position.set(i % 2 ? 0.819 : -0.819, 0.313, i < 2 ? -1.217 : 1.426)
      this.r8.add(g)
      g.add(rotor)
      this.axle.push(g)
      this.wheel.push(rotor)
      const extra = new T.Group()
      rotor.add(extra)
      this.extras.push(extra)
      const ring = new T.Mesh(new T.TorusGeometry(0.245, 0.014, 8, 36), this.rim)
      ring.rotation.y = Math.PI / 2
      ring.position.x = (i % 2 ? 1 : -1) * (i < 2 ? 0.104 : 0.124)
      extra.add(ring)
      for (let j = 0; j < 5; j++)
        box(extra, this.rim, 0.031, 0.48, 0.033, ring.position.x, 0, 0).rotation.x = (j * Math.PI) / 5
    }
    this.steering.position.set(0.351, 0.71, -0.55)
    this.r8.add(this.steering)
    for (const child of [...model.children]) {
      const m = child as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      if (!m.isMesh) continue
      const name = m.material.name,
        i = codes.indexOf(m.name.slice(0, 2))
      if (i !== -1) {
        m.position.sub(this.axle[i].position)
        ;(name === 'Caliper' ? this.axle[i] : this.wheel[i]).add(m)
        if (name === 'Rim') this.oem.push(m)
      } else if (name === 'Steering') {
        m.position.sub(this.steering.position)
        this.steering.add(m)
      } else this.r8.add(m)
      if(name==='Badge')m.visible=false
      m.material = (mats[name] || mats.Black) as T.MeshStandardMaterial
      m.castShadow = !m.material.transparent
      m.receiveShadow = true
    }
    for (let k = 0; k < 2; k++) {
      const side = k * 2 - 1
      box(this.r8, this.ind[k], 0.123, 0.026, 0.024, side * 0.669, 0.708, 2.014)
      box(this.r8, this.reverse, 0.14, 0.024, 0.02, side * 0.55, 0.638, 2.077)
      const light = new T.SpotLight('#e3f6ff', 160, 66, 0.4, 0.62, 1.35)
      light.position.set(0.67 * side, 0.58, -2.09)
      light.target.position.set(1.8 * side, 0, -19)
      this.body.add(light, light.target)
      this.lights.push(light)
      const glow = glowSprite()
      glow.sprite.position.set(0.67 * side, 0.58, -2.12)
      this.r8.add(glow.sprite)
      this.glows.push(glow.sprite)
      this.glowMats.push(glow.material)
    }
    const plateMat = new T.MeshStandardMaterial({ map: this.plate.map, roughness: 0.32 })
    box(this.r8, plateMat, 0.51, 0.111, 0.026, 0, 0.467, 2.22)
    const shadow = canvasMap(128, 256),
      c = shadow.ctx
    const shade = c.createRadialGradient(64, 64, 17, 64, 64, 64)
    shade.addColorStop(0, 'rgba(0,0,0,.98)')
    shade.addColorStop(0.68, 'rgba(0,0,0,.7)')
    shade.addColorStop(1, 'rgba(0,0,0,0)')
    c.scale(1, 2)
    c.fillStyle = shade
    c.fillRect(0, 0, 128, 128)
    const blob = new T.Mesh(
      new T.PlaneGeometry(2.94, 5.65),
      new T.MeshBasicMaterial({
        map: shadow.map,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    )
    blob.rotation.x = -Math.PI / 2
    blob.position.y = 0.051
    this.root.add(blob)
    this.blob = blob
    if (fort) this.setupFortuner(fort, plateMat)
    if (def) this.setupDefender(def, plateMat)
    const logo=tex.load('./crest.svg')
    logo.colorSpace=T.SRGBColorSpace
    logo.anisotropy=4
    const emblem=new T.MeshBasicMaterial({map:logo,transparent:true,alphaTest:.3,toneMapped:false})
    // Subtle OEM-scale emblem fitting cleanly on each grille/tailgate without oversizing
    for(const [index,shell] of [this.r8,this.fortuner,this.defender].entries()){
      if(index===1){ altisBadges(shell,emblem);continue }
      shell.updateWorldMatrix(true,true)
      const parts:T.Mesh[]=[]
      shell.traverse(node=>{if(node instanceof T.Mesh&&node.visible&&!node.material.transparent)parts.push(node)})
      for(const sign of [-1,1]){
        const y=(sign===1?[.674,1.195,1.115]:[.566,.982,.947])[index]
        const ray=new T.Raycaster(new T.Vector3(0,y,sign*4),new T.Vector3(0,0,-sign))
        const surface=ray.intersectObjects(parts,false).find(h=>h.distance<2.2)
        if(!surface)continue
        const z=surface.point.z+sign*.01
        const width=index===0?.095:.102
        const crest=new T.Mesh(new T.PlaneGeometry(width,width*.84),emblem)
        crest.position.set(0,y,z+sign*.008)
        crest.rotation.y=sign<0?Math.PI:0
        shell.add(crest)
      }
    }
    const cabinBadge = (part:T.Object3D,x:number,y:number,z:number,w:number) => {
      const crest = new T.Mesh(new T.PlaneGeometry(w,w*.84),emblem)
      crest.position.set(x,y,z)
      crest.rotation.x=-.25
      const boss = new T.Mesh(new T.CircleGeometry(w*.62,24),new T.MeshBasicMaterial({color:'#121820'}))
      boss.position.set(x,y,z-.002)
      boss.rotation.copy(crest.rotation)
      boss.scale.y=.86
      part.add(boss,crest)
    }
    cabinBadge(this.steering,0,0,.105,.042)
    const wheel=this.dashboard.find(item=>item.name==='STEER_HR')
    if(wheel)cabinBadge(wheel.pivot,0,.041,.064,.04)
    cabinBadge(this.defender,-.438,1.278,-.375,.038)
    // Passenger dash trim follows the sloping edge of the moulded inset.
    const plaque=canvasMap(1024,184)
    const trim=plaque.ctx
    const finish=trim.createLinearGradient(0,0,0,184)
    finish.addColorStop(0,'#667786')
    finish.addColorStop(.12,'#263444')
    finish.addColorStop(.92,'#101720')
    finish.addColorStop(1,'#4e6479')
    trim.fillStyle=finish
    trim.fillRect(0,0,1024,184)
    trim.fillStyle='#d2d9de'
    trim.textAlign='center'
    trim.font='bold 78px Arial'
    trim.fillText('A U R É V O L T',512,120)
    plaque.map.anisotropy=4
    const inlay=new T.Mesh(new T.PlaneGeometry(.489,.078),new T.MeshBasicMaterial({map:plaque.map,toneMapped:false}))
    inlay.position.set(.516,1.135,-.733)
    inlay.rotation.set(-.233,.016,0)
    this.defender.add(inlay)
    this.apply()
  }
  private setupDefender(scene: T.Group, plateMat: T.Material) {
    // Source Defender 130 faces +Z, wheelbase 3.021m, wheels FL/FR z=+1.840, RL/RR z=-1.181.
    // Rotate 180 deg around Y to face game -Z and centre midpoint between axles.
    this.defScene = scene
    const holder = new T.Group()
    holder.rotation.y = Math.PI
    holder.position.set(0, 0.02, 0.25)
    holder.add(scene)
    this.defender.add(holder)

    scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const m = o.material as T.MeshStandardMaterial
      const nm = m.name || ''
      if (/^(badges?|defender_logo)$/i.test(nm))o.visible=false
      if (nm.includes('bodypaint')) {
        // Keep the Defender's baked AO shading texture while letting custom paint tint it!
        this.dPaint ??= new T.MeshPhysicalMaterial({
          map: m.map,
          metalnessMap: m.metalnessMap,
          roughnessMap: m.roughnessMap,
          color: new T.Color('#8e897f'),
          metalness: 0.62,
          roughness: 0.24,
          clearcoat: 1,
          clearcoatRoughness: 0.09,
          side: T.DoubleSide,
        })
        o.material = this.dPaint
      } else if (nm === 'Clear_glass' || nm === 'Dark_glass' || nm === 'Roof_gls' || nm === 'Glass') {
        o.material = this.glass
      } else if (nm === 'outerglass') {
        o.material = new T.MeshPhysicalMaterial({
          color: '#d9ecff',
          roughness: 0.05,
          metalness: 0.1,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      } else if (nm.startsWith('Red_Part') || nm === 'Break_Light') {
        this.dTailMat ??= new T.MeshStandardMaterial({
          color: '#8f0a0e',
          emissive: '#ff1616',
          emissiveIntensity: 0.7,
          roughness: 0.2,
          metalness: 0.25,
        })
        o.material = this.dTailMat
      } else if (nm === 'light___tinted') {
        this.dHeadMat ??= new T.MeshStandardMaterial({
          color: '#f2f9ff',
          emissive: '#e8f5ff',
          emissiveIntensity: 0.6,
          roughness: 0.15,
          metalness: 0.3,
        })
        o.material = this.dHeadMat
      } else if (nm === 'material_37' || nm === 'filmate' || nm === 'material_26') {
        // Dark satin graphite so Defender lower bumper inserts & grille vents stop glowing white!
        m.color.set('#22262c')
        m.metalness = 0.55
        m.roughness = 0.48
        m.envMapIntensity = 0.55
      } else if (nm === 'Indicator_lights' || nm === 'Rear_indicator_lights__tinted') {
        o.material = this.indicatorMat
      } else if(nm==='interior'){
        // Reuse the cabin's colour atlas to keep the gauges legible inside the shadowed shell.
        m.emissiveMap=m.map
        m.emissive.set('#aebdd4')
        m.emissiveIntensity=.46
        m.roughness=.71
        m.envMapIntensity=.8
      } else if (nm === 'Tyre' || nm === 'Tyre_0' || nm === 'Mudflaps') {
        m.roughness = 0.88
        m.metalness = 0.02
      } else if (nm === 'caliper') {
        o.material = mat('#2a2d32', 0.65, 0.36)
      } else if (nm === '23defender_VPLEP0447' || nm === 'white_part' || nm === '23defender_VPLEP0434' || nm === 'housing' || nm === 'tex_0') {
        m.color.set(nm === 'white_part' ? '#2c3138' : '#2a2f36')
        m.metalness = 0.52
        m.roughness = 0.46
        m.envMapIntensity = 0.58
      } else if (nm === 'crome' || nm === 'Crom' || nm === 'crom' || nm === 'Crom_0' || nm === 'crm_frame') {
        m.roughness = 0.18
        m.metalness = 0.92
      } else if (m.transparent) {
        m.depthWrite = false
      }
      if (m.map) m.map.anisotropy = mobile ? 2 : 6
      o.castShadow = !(o.material as T.MeshStandardMaterial).transparent
      o.receiveShadow = true
    })

    // Build 4 proper steering/suspension/spin wheel pivots!
    this.defender.updateMatrixWorld(true)
    const mapCodes: [string, string][] = [
      ['WHEEL_FL', 'CAL_FL'],
      ['WHEEL_FR', 'CAL_FR'],
      ['WHEEL_RL', 'CAL_RL'],
      ['WHEEL_RR', 'CAL_RR'],
    ]
    for (const [wName, cName] of mapCodes) {
      const wn = scene.getObjectByName(wName)
      if (!wn) continue
      const p = wn.getWorldPosition(new T.Vector3())
      const pivot = new T.Group()
      pivot.position.copy(p)
      this.defender.add(pivot)
      const cn = scene.getObjectByName(cName)
      if (cn) pivot.attach(cn)
      const rotor = new T.Group()
      pivot.add(rotor)
      rotor.attach(wn)
      this.dWheels.push({ pivot, wheel: rotor, baseY: p.y })
    }
    // Rear license plate mounted on the lower rear bumper / door
    const probe = new T.Raycaster(new T.Vector3(0, .616, 4), new T.Vector3(0, 0, -1))
    const bumper = probe.intersectObject(holder, true).find(hit => hit.object.visible && hit.distance < 2)
    box(this.defender, plateMat, 0.45, 0.106, 0.025, 0, .616, (bumper?.point.z ?? 2.72) + .034)
    // Headlight fog glow halos for Defender's signature square LED DRLs
    for (const side of [-1, 1]) {
      const glow = glowSprite()
      glow.sprite.position.set(side * 0.72, 0.96, -2.28)
      glow.sprite.scale.set(1.85, 1.85, 1)
      this.defender.add(glow.sprite)
      this.glows.push(glow.sprite)
      this.glowMats.push(glow.material)
    }
  }
  private setupFortuner(scene: T.Group, plateMat: T.Material) {
    // The source model faces +Z. Turn it to the game's -Z forward direction.
    this.fortScene = scene
    const holder = new T.Group()
    holder.rotation.y = Math.PI
    holder.position.set(0, -0.012, -0.25)
    holder.add(scene)
    this.fortuner.add(holder)
    scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const m = o.material as T.MeshStandardMaterial
      if (m.name === 'body' || m.name === 'carpaint') o.material = this.fPaint
      else if (m.name === 'windows_glass') o.material = this.glass
      else if(m.name==='material'||m.name==='rim')o.material=this.rim
      else if (m.name === 'r_glass') {
        m.depthWrite = false
        m.roughness = 0.16
        m.metalness = 0.14
      } else if (m.name === 'Material_18' || m.name === 'tire') {
        m.roughness = 0.86
        m.metalness = 0
      } else if (m.name === 'chrome') {
        m.roughness = 0.2
        m.metalness = 0.94
      } else if (m.name.includes('leather')) {
        m.roughness = 0.66
        m.metalness = 0
      } else if (m.name === 'r_tailight') o.material = this.rear
      else if (m.name === 'indicator_arrow') {
        m.emissive.set('#d63d29')
        m.emissiveIntensity = 0.51
      } else if (m.name === 'indicator_signal' || m.name === 'ind_tailighjt')
        o.material = this.indicatorMat
      else if (m.transparent) m.depthWrite = false
      if (m.map) m.map.anisotropy = mobile ? 2 : 6
      o.castShadow = !(o.material as T.MeshStandardMaterial).transparent
      o.receiveShadow = true
    })
    this.fortuner.updateMatrixWorld(true)
    for (const name of ['STEER_HR', 'ARROW_RPM', 'ARROW_SPEED']) {
      const node = scene.getObjectByName(name)
      if (!node) continue
      const pivot = new T.Group()
      const wheel = name === 'STEER_HR'
      if (wheel) pivot.position.set(0.367, 1.163, -0.463)
      else pivot.position.set(name === 'ARROW_RPM' ? 0.277 : 0.458, 1.175, -0.731)
      this.fortuner.add(pivot)
      pivot.attach(node)
      this.dashboard.push({ name, pivot, axis: new T.Vector3(0, wheel ? 0.37 : 0.26, 1).normalize() })
    }
    const names = ['WHEEL_LF', 'WHEEL_RF', 'WHEEL_LR', 'WHEEL_RR']
    for (const name of names) {
      const wheel = scene.getObjectByName(name)
      if (!wheel) continue
      const p = wheel.getWorldPosition(new T.Vector3())
      const pivot = new T.Group()
      pivot.position.copy(p)
      this.fortuner.add(pivot)
      const rotor = new T.Group()
      pivot.add(rotor)
      rotor.attach(wheel)
      this.fWheels.push({ pivot, wheel: rotor, baseY: 0.351 })
    }
    // Rear plate.
    box(this.fortuner, plateMat, .525,.121,.021,0,.56,-2.368)
    box(this.fortuner, plateMat, 0.56, 0.125, 0.024, 0, 1.027, 2.34)
    // Extra lamp halos for the taller body and taller front face.
    for (const side of [-1, 1]) {
      const glow = glowSprite()
      glow.sprite.position.set(side * 0.75, 0.9, -2.34)
      glow.sprite.scale.set(1.75, 1.75, 1)
      this.fortuner.add(glow.sprite)
      this.glows.push(glow.sprite)
      this.glowMats.push(glow.material)
    }
  }
  apply() {
    const c = data.car,
      fort = c.model === 1 && !!this.fortScene,
      def = c.model === 2 && !!this.defScene
    this.r8.visible = !fort && !def
    this.fortuner.visible = fort
    this.defender.visible = def
    this.paint.color.set(c.paint)
    this.fPaint.color.set(c.paint)
    this.fPaint.roughness = [0.28, 0.72, 0.42, 0.16][c.finish] ?? 0.34
    this.fPaint.clearcoat = [0.86, 0.04, 0.32, 0.92][c.finish] ?? 0.54
    this.fPaint.clearcoatRoughness = [0.16, 0.55, 0.32, 0.1][c.finish] ?? 0.24
    this.fPaint.metalness = [0.48, 0.14, 0.28, 0.85][c.finish] ?? 0.32
    if (this.dPaint) {
      this.dPaint.color.set(c.paint)
      this.dPaint.roughness = [0.245, 0.67, 0.29, 0.11][c.finish] ?? 0.2
      this.dPaint.clearcoat = [1, 0.03, 0.42, 1][c.finish] ?? 1
      this.dPaint.metalness = [0.55, 0.19, 0.45, 0.91][c.finish] ?? 0.63
    }
    this.rim.color.set(c.rims)
    this.leather.color.set(c.leather)
    this.caliper.color.set(c.brakes)
    this.paint.roughness = [0.245, 0.67, 0.29, 0.11][c.finish] ?? 0.2
    this.paint.clearcoat = [1, 0.03, 0.42, 1][c.finish] ?? 1
    this.paint.metalness = [0.55, 0.19, 0.45, 0.91][c.finish] ?? 0.63
    this.glass.opacity = c.tint
    this.glass.envMapIntensity = 0.42
    this.head.emissive.set(c.led)
    if (this.dHeadMat) this.dHeadMat.emissive.set(c.led)
    this.oem.forEach((m) => (m.visible = !c.wheels))
    this.extras.forEach((g) => (g.visible = !!c.wheels))
    if (this.blob) this.blob.scale.set(def ? 1.18 : fort ? 1.11 : 1, def ? 1.24 : fort ? 1.12 : 1, 1)
    this.lights.forEach((l, i) => {
      const side = i ? 1 : -1
      if (def) {
        l.position.set(side * 0.72, 0.96, -2.25)
        l.target.position.set(side * 2.1, 0.05, -26)
        l.intensity = 225
      } else if (fort) {
        l.position.set(side * 0.75, 0.9, -2.3)
        l.target.position.set(side * 2.0, 0.05, -22)
        l.intensity = 190
      } else {
        l.position.set(side * 0.67, 0.58, -2.09)
        l.target.position.set(side * 1.8, 0, -19)
        l.intensity = 160
      }
    })
    const ctx = this.plate.ctx
    ctx.fillStyle = '#090d13'
    ctx.fillRect(0, 0, 512, 112)
    ctx.fillStyle = '#fafafa'
    ctx.font = 'bold 75px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(c.plate.toUpperCase(), 256, 82, 470)
    this.plate.map.needsUpdate = true
  }
  update(
    v: Vehicle,
    garage: boolean,
    light: boolean,
    braking: boolean,
    indicator: number,
    t: number,
    turn = 0,
  ) {
    this.root.position.set(v.x, v.y + 0.017, v.z)
    this.root.rotation.set(garage ? 0 : v.pitch, garage ? turn : -v.heading, garage ? 0 : v.roll, 'YXZ')
    this.body.position.y = 0
    const fort = this.fortuner.visible
    if (fort)
      for (const { name, pivot, axis } of this.dashboard) {
        const angle =
          name === 'STEER_HR'
            ? v.steer * 7.7
            : name === 'ARROW_RPM'
              ? (v.rpm / 6000) * 4.35
              : Math.min(1, (Math.abs(v.speed) * 3.6) / 200) * 4.35
        pivot.quaternion.setFromAxisAngle(axis, garage ? 0 : -angle)
      }
    this.steering.rotation.z = garage ? 0 : -v.steer * 5.5
    this.wheel.forEach((w, i) => {
      w.rotation.x = garage ? 0 : v.spin
      this.axle[i].rotation.y =
        i < 2 && !garage
          ? -Math.atan2(
              2.643 * Math.sin(v.steer),
              2.643 * Math.cos(v.steer) - this.axle[i].position.x * Math.sin(v.steer),
            )
          : 0
      this.axle[i].position.y = 0.313 - (garage ? 0 : v.spring[i])
    })
    this.fWheels.forEach((w, i) => {
      w.pivot.position.y = w.baseY - (garage ? 0 : v.spring[i])
      w.pivot.rotation.y =
        i < 2 && !garage
          ? -Math.atan2(
              2.694 * Math.sin(v.steer),
              2.694 * Math.cos(v.steer) - w.pivot.position.x * Math.sin(v.steer),
            )
          : 0
      w.wheel.rotation.x = garage ? 0 : v.spin
    })
    this.dWheels.forEach((w, i) => {
      w.pivot.position.y = w.baseY - (garage ? 0 : v.spring[i])
      w.pivot.rotation.y =
        i < 2 && !garage
          ? -Math.atan2(
              3.021 * Math.sin(v.steer),
              3.021 * Math.cos(v.steer) - w.pivot.position.x * Math.sin(v.steer),
            )
          : 0
      w.wheel.rotation.x = garage ? 0 : v.spin
    })
    this.head.emissiveIntensity = light || garage ? 4 : 0.38
    if (this.dHeadMat) this.dHeadMat.emissiveIntensity = light || garage ? 3.8 : 0.6
    this.rear.emissive.set('#fe0710')
    this.rear.emissiveIntensity = braking ? 5 : light ? 1.8 : 0.65
    if (this.dTailMat) this.dTailMat.emissiveIntensity = braking ? 4.8 : light ? 1.8 : 0.55
    this.indicatorMat.emissiveIntensity = indicator && t % 1 < 0.5 ? 3.2 : indicator ? 0.25 : 0.35
    this.reverse.visible = v.speed < -0.1 && !garage
    this.ind.forEach((m, i) => (m.visible = indicator === i + 1 && t % 1 < 0.5 && !garage))
    this.lights.forEach((l) => (l.visible = light && !garage))
    const mists = fx.mist.value
    const glowOpacity = garage ? 0 : light ? 0.52 + mists * 0.44 : 0.16 + mists * 0.48
    for (const gm of this.glowMats) gm.opacity = glowOpacity
    const showGlow = !garage && (light || mists > 0.2)
    const def = this.defender.visible
    this.glows.forEach((g, i) => {
      const own = def ? i >= 4 : fort ? i >= 2 && i < 4 : i < 2
      g.visible = showGlow && own
    })
  }
}
