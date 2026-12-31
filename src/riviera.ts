import * as T from 'three'
import { mat, tex, canvasMap } from './car'
import { entries, coast, river, riverEdge, strand } from './places'
import { local, road, random } from './route'
import { preset } from './state'
import { leafGlow, weatherSkin } from './fx'

function palmFan() {
  const vertices: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let k = 0; k < 30; k++) {
    const t = k / 30,
      w = 0.63 * Math.sin(0.19 + t * 2.91),
      x = 3.3 * t,
      y = 1.68 * t - 2.79 * t * t
    const a = vertices.length / 3
    for (const sign of [-1, 1]) {
      vertices.push(x, y, 0, x + 0.59, y - 0.17, w * sign, x + 0.74, y - 0.18, w * sign, x + 0.15, y, 0)
      uv.push(t, 0, t, 1, t + 0.03, 1, t + 0.03, 0)
      const b = a + (sign > 0 ? 4 : 0)
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(idx)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}
export function architecture() {
  const sizes = new Map<string, T.Texture>()
  const pool: Record<string, T.MeshStandardMaterial> = {}
  function skin(id: string, color: string, map: string, repeat: number) {
    const m = mat(color, 0.015, 0.84)
    function surface(type: string) {
      const key = map + '_' + type
      if (sizes.has(key)) return sizes.get(key)!
      const t = tex.load('./' + key + (preset().rank >= 3 ? '' : '_s') + '.webp')
      t.colorSpace = type === 'Diffuse' ? T.SRGBColorSpace : T.NoColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = preset().rank >= 3 ? 8 : 4
      sizes.set(key, t)
      return t
    }
    m.map = surface('Diffuse')
    m.normalMap = surface('nor_gl')
    m.normalScale.setScalar(0.67)
    m.customProgramCacheKey = () => repeat>0 ? 'surface-metric' : 'surface-uv'
    m.onBeforeCompile = (s) => {
      if (repeat > 0) {
        s.uniforms.metre = { value: repeat }
        s.vertexShader =
          'uniform float metre;\n' +
          s.vertexShader.replace(
            '#include <uv_vertex>',
            `
       #include <uv_vertex>
       #ifdef USE_INSTANCING
        vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 scale=abs(normal.y)>.5?dim.xz:(abs(normal.x)>.5?dim.zy:dim.xy);
        vMapUv=uv*scale/metre+fract(instanceMatrix[3].xz*.079);
        vNormalMapUv=vMapUv;
       #endif
      `,
          )
      }
      weatherSkin(s, id)
    }
    pool[id] = m
  }
  skin('timber', '#cca583', 'brown_planks_07', 3.6)
  skin('tile', '#a27a6a', 'clay_roof_tiles', 3.5)
  skin('masonry', '#a59e94', 'medieval_blocks_05', 3.7)
  skin('brick', '#c8ad97', 'red_brick', 3)
  skin('setts', '#b1b1b2', 'cobblestone_floor_01', 0)
  skin('pavers', '#dac9ac', 'medieval_blocks_05', 3.1)
  skin('parkingLot', '#c7c6c3', 'asphalt_floor', 0)
  skin('beachRoad', '#f6e1c2', 'coast_sand_01', 0)
  skin('ruts', '#cdb692', 'coast_sand_01', 0)
  skin('gravel', '#9c9382', 'asphalt_floor', 0)
  skin('plaster', '#f2e4cb', 'coast_sand_01', 5.4)
  for (const [key, color] of Object.entries({
    trim: '#e3d9c9',
    iron: '#2e333a',
    brass: '#cda269',
    curb: '#99968d',
    pearl: '#e4e4db',
    red: '#982f22',
    linen: '#faf9eb',
    shutter: '#43574f',
    awning: '#ac4b30',
    palmBark: '#855636',
    palmLeaf: '#4c7636',
    lacquer: '#263946',
    rubber: '#22262a',
    tyre: '#15181b',
    hedge: '#486639',
  }))
    pool[key] = mat(color)
  // World-space procedural noise and weathering on flat building materials.
  for (const key of [
    'trim',
    'iron',
    'brass',
    'curb',
    'pearl',
    'red',
    'linen',
    'shutter',
    'awning',
    'palmBark',
    'lacquer',
    'rubber',
    'tyre',
    'hedge',
  ]) {
    const m = pool[key]
    m.customProgramCacheKey = () => 'surface-plain'
    m.onBeforeCompile = (s) => weatherSkin(s, key)
  }
  pool.hedge.map = tex.load('./leafy_grass_Diffuse_s.webp')
  pool.hedge.color.set('#b4c593')
  pool.hedge.map.colorSpace = T.SRGBColorSpace
  pool.hedge.map.wrapS = pool.hedge.map.wrapT = T.RepeatWrapping
  pool.hedge.map.repeat.set(2, 1)
  pool.palmBark.map = tex.load('./bark.webp')
  pool.palmBark.map.colorSpace = T.SRGBColorSpace
  pool.palmBark.map.wrapT = T.RepeatWrapping
  pool.palmBark.map.repeat.set(1, 5)
  pool.palmBark.color.set('#c6b5a6')
  pool.parasol = mat('#cb7046')
  pool.parasol.side = T.DoubleSide
  pool.palmLeaf.side = T.DoubleSide
  pool.palmLeaf.onBeforeCompile = (s) => {
    s.uniforms.wind = { value: 0 }
    pool.palmLeaf.userData.wind = s.uniforms.wind
    s.vertexShader =
      'uniform float wind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.y+=.044*position.x*sin(wind*1.37+instanceMatrix[3].x);',
      )
    leafGlow(s)
  }
  pool.pane = mat('#416277', 0.74, 0.104)
  pool.pane.envMapIntensity = 1.87
  pool.pane.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 vGlass;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlass=uv;')
    shader.fragmentShader =
      'varying vec2 vGlass;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float stripe=smoothstep(.49,.56,vGlass.y+vGlass.x*.095);
      outgoingLight+=vec3(.028,.049,.069)*stripe+vec3(.016)*smoothstep(.0,.05,vGlass.y);
      #include <opaque_fragment>
   `,
      )
  }
  pool.warmGlass = mat('#655543', 0.38, 0.22)
  pool.warmGlass.emissive.set('#ffc27d')
  pool.lightbox = mat('#ffdfa5')
  pool.lightbox.emissive.set('#ffcf83')
  function plaque(name: string, parking = false) {
    const board = canvasMap(parking ? 128 : 768, 128),
      ctx = board.ctx
    ctx.fillStyle = parking ? '#215d92' : '#1d292e'
    ctx.fillRect(0, 0, ctx.canvas.width, 128)
    ctx.strokeStyle = '#dec69a'
    ctx.lineWidth = 4
    ctx.strokeRect(5, 5, ctx.canvas.width - 10, 118)
    ctx.fillStyle = '#fff7e5'
    ctx.font = parking ? 'bold 90px Arial' : 'bold 53px Georgia'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(name, ctx.canvas.width / 2, 67, ctx.canvas.width - 22)
    return new T.MeshStandardMaterial({
      map: board.map,
      roughness: 0.66,
      emissiveMap: board.map,
      emissive: '#78664e',
    })
  }
  for (const [id, label] of Object.entries({
    villageTurn: '↖  HAMEAU DES CIMES  ·  VILLAGE',
    campTurn: '↗  LAKE & CAMP  ·  OFF-ROAD',
    mudTurn: '↖  MUD & FOREST TRAIL',
    tollAhead: '↑     TOLL PLAZA     ·     350 m',
    pont: '↖  PONT NEUF     /     MER  ↑',
    port: '↖  PORT LUMIÈRE     /     SUD  ↑',
    plage: '↖  ANSE DORÉE     /     PLAGE  ↑',
    trailTurn: '↖    OFF-ROAD TRAIL',
  }))
    pool[id] = plaque(label)
  pool.parking = plaque('P', true)
  entries.forEach(([, label], i) => {
    pool['sign' + i] = plaque(label)
  })
  const shapes: Record<string, T.BufferGeometry> = {
    parasol: new T.ConeGeometry(0.5, 1, 12),
    palmBark: new T.CylinderGeometry(0.33, 0.61, 1, 9),
    palmLeaf: palmFan(),
    hedge: new T.IcosahedronGeometry(0.62, 1),
    tyre: new T.CylinderGeometry(0.5, 0.5, 1, 16).rotateX(Math.PI / 2),
  }
  return { pool, shapes }
}

function water(ocean: boolean, photo: T.Texture, noise: T.Texture) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      light: { value: 1 },
      sky: { value: photo },
      ripple: { value: noise },
      dusk: { value: 0 },
      shore: { value: new T.Vector4() },
      beach: { value: 0 },
    },
    defines: { SEA: ocean ? 1 : 0 },
    vertexShader: `
   varying vec3 ws;varying vec2 flow;uniform float time;
   void main(){
     ws=(modelMatrix*vec4(position,1.)).xyz;
     flow=uv;
     #if SEA == 1
       vec2 swell=normalize(vec2(.85,.34));
       vec2 wind=normalize(vec2(.61,-.7));
       float a=dot(ws.xz,swell)*.197+time*1.39;
       float b=dot(ws.xz,wind)*.344+time*1.837;
       ws.xz+=swell*.098*cos(a)+wind*.052*cos(b);
       ws.y+=.141*sin(a)+.069*sin(b);
     #else
       ws.y+=.05*sin(uv.y*2.4-time*3.);
     #endif
     gl_Position=projectionMatrix*viewMatrix*vec4(ws,1.);
   }`,
    fragmentShader: `
    varying vec3 ws; varying vec2 flow;
    uniform sampler2D sky,ripple;uniform float time,light,dusk,beach; uniform vec4 shore;
    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*.1031);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise2(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 eye=normalize(cameraPosition-ws);
      vec2 st=ws.xz*vec2(.64,.25);
      #if SEA == 0
        st=vec2(flow.x*6.,flow.y*1.83);
      #endif
      float a=noise2(st+vec2(.38,.12)*time);
      float b=noise2(st.yx*2.6+vec2(-.53,.42)*time+a);
      float c=noise2(st*5.3+vec2(.58,-.31)*time+b);
      vec2 micro=texture2D(ripple,st*.33+vec2(.033,-.13)*time).rg-.5;
      vec2 n=vec2(a+b-1.,b+c-1.)+micro*.8;
      #if SEA == 1
        vec2 swell=normalize(vec2(.85,.34)),wind=normalize(vec2(.61,-.7));
        n-=swell*.132*cos(dot(ws.xz,swell)*.197+time*1.39)+wind*.11*cos(dot(ws.xz,wind)*.344+time*1.837);
      #endif
      vec3 normal=normalize(vec3(n.x*.28,1.,n.y*.21));
      vec3 ray=reflect(-eye,normal);
      vec2 p=vec2(.25+atan(ray.z,ray.x)*.159,.52+abs(ray.y)*.39);
      vec3 env=texture2D(sky,p).rgb;
      float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),5.);
      float glitter=pow(max(dot(ray,normalize(vec3(.51,.14,-.85))),0.),330.);
      float crest=a*.42+b*.38+c*.2;
      vec3 base=mix(vec3(.005,.042,.075),vec3(.033,.23,.27),crest);
      float foam=smoothstep(.78,.9,crest);
      float reflectance=.036+.37*fresnel;
      #if SEA == 1
        // Local shoreline tangent and wind-driven wash. Distortion approximates the
        // sand colour in the shallows without a full-screen refraction pass.
        vec2 delta=ws.xz-shore.xy;
        float along=dot(delta,vec2(shore.w,-shore.z));
        float depth=dot(delta,shore.zw);
        float proximity=1.-smoothstep(27.,82.,abs(along));
        float breaker=depth-1.18*sin(along*.31+time*1.52)-2.*(b-.5);
        float shallow=(1.-smoothstep(1.,10.,depth+n.y))*proximity*beach;
        base=mix(base,vec3(.13,.32,.28)*(.5+crest),shallow);
        foam+=shallow*(1.-smoothstep(.23,1.56,abs(breaker-.32)))*(.4+.6*c);
      #else
        float edge=max(0.,abs(flow.x-.5)*2.-.46);
        glitter*=.24;
        base=mix(vec3(.003,.062,.072),vec3(.042,.29,.219),edge*1.55+.49*crest);
        foam+=smoothstep(.24,.44,edge)*(.21+n.x*.32);
        reflectance=.026+.119*fresnel;
      #endif
      vec3 rgb=mix(base,env,reflectance)+vec3(1.,.72,.38)*glitter*(.33+1.7*dusk)+foam*.41;
      rgb=mix(rgb,vec3(.32,.46,.54),smoothstep(110.,610.,length(cameraPosition-ws))*.61);
      gl_FragColor=vec4(rgb*light*mix(vec3(1.),vec3(1.24,.72,.52),dusk),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
}

export class Riviera extends T.Group {
  photo = tex.load('./riviera.webp')
  ocean: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  current: T.ShaderMaterial
  backdrop: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>
  spray = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: '#e7feff',
      size: 0.41,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  )
  birds = new T.InstancedMesh(new T.ConeGeometry(1, 1, 3), mat('#36383e'), 18)
  constructor(normal: T.Texture) {
    super()
    this.photo.colorSpace = T.SRGBColorSpace
    this.photo.wrapS = T.RepeatWrapping
    this.current = water(false, this.photo, normal)
    this.ocean = new T.Mesh(
      new T.PlaneGeometry(1500, 1500, preset().rank > 2 ? 258 : 135, preset().rank > 2 ? 225 : 118),
      water(true, this.photo, normal),
    )
    this.ocean.rotation.x = -Math.PI / 2
    this.backdrop = new T.Mesh(
      new T.SphereGeometry(788, 60, 40),
      new T.MeshBasicMaterial({
        map: this.photo,
        side: T.BackSide,
        fog: false,
        toneMapped: false,
        depthWrite: false,
      }),
    )
    this.backdrop.renderOrder = -2
    this.backdrop.rotation.y = 0.68
    this.backdrop.scale.y = 0.54
    const evening = { value: 0 }
    this.backdrop.material.userData.evening = evening
    this.backdrop.material.onBeforeCompile = (s) => {
      s.uniforms.evening = evening
      s.vertexShader =
        'varying vec3 worldDir;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nworldDir=mat3(modelMatrix)*position;',
        )
      s.fragmentShader =
        'varying vec3 worldDir;uniform float evening;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `
       vec3 dir=normalize(worldDir);
       vec3 skyColor=texture2D(map,vMapUv).rgb;
       vec3 horizon=mix(vec3(.43,.58,.71),vec3(.91,.67,.45),evening);
       vec3 sky=mix(horizon,skyColor,smoothstep(.015,.31,dir.y));
       float sunDist=distance(dir,normalize(vec3(.51,.095,-.85)));
       float disc=1.-smoothstep(.012,.016,sunDist);
       vec3 flare=vec3(1.,.69,.32)*(.32*exp(-sunDist*5.)+.45*exp(-sunDist*17.)+disc*3.);
       diffuseColor.rgb*=sky+flare*evening;
     `,
        )
    }
    this.spray.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(1800), 3))
    this.spray.frustumCulled = this.birds.frustumCulled = false
    this.add(this.ocean, this.backdrop, this.spray, this.birds)
  }
  update(s: number, t: number, light: number, dusk: number) {
    const p = road(s),
      sea = coast(s)
    this.ocean.visible = this.backdrop.visible = sea
    if (sea) {
      this.ocean.position.set(p.x + 312, -0.36, p.z)
      const point = road(s, strand(local(s)))
      const a = p.a + Math.atan((strand(local(s) + 1) - strand(local(s) - 1)) * 0.5)
      this.ocean.material.uniforms.shore.value.set(point.x, point.z, Math.cos(a), Math.sin(a))
      this.ocean.material.uniforms.beach.value = Math.abs(local(s) - 20960) > 145 && p.y < 6 ? 1 : 0
      this.backdrop.position.set(p.x, p.y - 13, p.z)
      this.backdrop.material.userData.evening.value = dusk
      this.backdrop.material.color.setRGB(
        light * (1 + 0.27 * dusk),
        light * (1 - 0.29 * dusk),
        light * (1 - 0.56 * dusk),
      )
    }
    for (const m of [this.current, this.ocean.material]) {
      m.uniforms.time.value = t
      m.uniforms.light.value = light
      m.uniforms.dusk.value = dusk
    }
    this.spray.visible = river(s) && Math.abs(local(s) - 11200) < 225
    if (this.spray.visible) {
      const u = s - local(s) + 11200,
        q = road(u, riverEdge(u) + 20)
      this.spray.position.set(q.x, q.y - 2.24, q.z)
      const pts = this.spray.geometry.getAttribute('position'),
        r = random(381)
      for (let i = 0; i < 600; i++) {
        const f = (r() + t * 0.56) % 1
        pts.setXYZ(i, (1 - f) * 6 + r() * 1.5, 12 * (1 - f * f), (r() - 0.5) * (4 + f))
      }
      pts.needsUpdate = true
    }
    this.birds.visible = preset().rank > 1
    const obj = new T.Object3D()
    for (let i = 0; i < 9; i++)
      for (let wing = 0; wing < 2; wing++) {
        const side = wing ? 1 : -1
        obj.position.set(
          p.x + 41 * Math.cos(t * 0.087 + i * 0.49) + side * 0.31,
          p.y + 16 + Math.cos(i) * 4,
          p.z - 57 - 24 * Math.sin(t * 0.18 + i),
        )
        obj.scale.set(0.12, 0.8, 0.09)
        obj.rotation.z = side * (1.42 + 0.32 * Math.sin(t * 6 + i))
        obj.updateMatrix()
        this.birds.setMatrixAt(2 * i + wing, obj.matrix)
      }
    this.birds.instanceMatrix.needsUpdate = true
  }
}
