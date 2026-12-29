import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { data } from './state'
import { Vehicle } from './vehicle'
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
  async load() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const model = (await loader.loadAsync('./car/r8.glb')).scene
    this.root.add(this.body)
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
      this.root.add(g)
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
    this.body.add(this.steering)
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
      } else this.body.add(m)
      m.material = (mats[name] || mats.Black) as T.MeshStandardMaterial
      m.castShadow = !m.material.transparent
      m.receiveShadow = true
    }
    for (let k = 0; k < 2; k++) {
      const side = k * 2 - 1
      box(this.body, this.ind[k], 0.123, 0.026, 0.024, side * 0.669, 0.708, 2.014)
      box(this.body, this.reverse, 0.14, 0.024, 0.02, side * 0.55, 0.638, 2.077)
      const light = new T.SpotLight('#e3f6ff', 160, 66, 0.4, 0.62, 1.35)
      light.position.set(0.67 * side, 0.58, -2.09)
      light.target.position.set(1.8 * side, 0, -19)
      this.body.add(light, light.target)
      this.lights.push(light)
    }
    box(
      this.body,
      new T.MeshStandardMaterial({ map: this.plate.map, roughness: 0.32 }),
      0.51,
      0.111,
      0.026,
      0,
      0.467,
      2.22,
    )
    const shadow = canvasMap(128, 256),
      c = shadow.ctx
    c.filter = 'blur(8px)'
    c.fillStyle = 'black'
    c.fillRect(19, 19, 90, 218)
    const mesh = new T.Mesh(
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
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = 0.051
    this.root.add(mesh)
    this.apply()
  }
  apply() {
    const c = data.car
    this.paint.color.set(c.paint)
    this.rim.color.set(c.rims)
    this.leather.color.set(c.leather)
    this.caliper.color.set(c.brakes)
    this.paint.roughness = [0.245, 0.67, 0.29, 0.11][c.finish] ?? 0.2
    this.paint.clearcoat = [1, 0.03, 0.42, 1][c.finish] ?? 1
    this.paint.metalness = [0.55, 0.19, 0.45, 0.91][c.finish] ?? 0.63
    this.glass.opacity = c.tint
    this.glass.envMapIntensity = 0.32
    this.head.emissive.set(c.led)
    this.oem.forEach((m) => (m.visible = !c.wheels))
    this.extras.forEach((g) => (g.visible = !!c.wheels))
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
    this.body.position.y = garage ? 0 : Math.sin((t * v.rpm) / 16) * 0.0008
    this.steering.rotation.z = garage ? 0 : -v.steer * 5.5
    this.wheel.forEach((w, i) => {
      w.rotation.x = -v.spin
      this.axle[i].rotation.y =
        i < 2 && !garage
          ? -Math.atan2(
              2.643 * Math.sin(v.steer),
              2.643 * Math.cos(v.steer) - this.axle[i].position.x * Math.sin(v.steer),
            )
          : 0
      this.axle[i].position.y = 0.313 - (garage ? 0 : v.spring[i])
    })
    this.head.emissiveIntensity = light || garage ? 4 : 0.38
    this.rear.emissive.set('#fe0710')
    this.rear.emissiveIntensity = braking ? 5 : light ? 1.8 : 0.65
    this.reverse.visible = v.speed < -0.1 && !garage
    this.ind.forEach((m, i) => (m.visible = indicator === i + 1 && t % 1 < 0.5 && !garage))
    this.lights.forEach((l) => (l.visible = light && !garage))
  }
}
