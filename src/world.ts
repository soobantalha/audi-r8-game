import { spawnDriver, trafficStep } from './traffic'
import { Obstacles } from './ground'
import { tracks } from './network'
import { GAS_STATIONS, MOUNTAIN_BRANCHES, TOLL_STATION, TOLL_STATIONS } from './mountainNet'
import { MeshoptDecoder } from 'meshoptimizer'
import { architecture, Riviera } from './riviera'
import * as T from 'three'
import {loadPart} from './resources'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { leafGlow, GLSL_NOISE } from './fx'
import { buildTerrain, tileSize } from './terrain'
import { foliage } from './foliage'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildSection, size, Section } from './land'
import { clamp, road, tunnel, local, gates, width, isSnow, mod } from './route'
import { span } from './places'
import { tex, mat, box, canvasMap } from './car'
import { data, preset, mobile } from './state'
import { Vehicle } from './vehicle'
import { forecourtScale } from './mountainNet'
import { buildTraffic, roadLod, TrafficData } from './fleet'
import { SIGNALS, signalPhase } from './highway'
const cube = new T.BoxGeometry(),
  rock = new T.IcosahedronGeometry(1, 2)
const corners = rock.getAttribute('position')
for (let i = 0; i < corners.count; i++) {
  const x = corners.getX(i),
    y = corners.getY(i),
    z = corners.getZ(i)
  const cut =
    0.96 + 0.14 * Math.sin(x * 4 + y * 2) * Math.cos(z * 6) + 0.085 * Math.sin(x * 8 + z * 9 - y)
  corners.setXYZ(i, cut * x + 0.21 * y, Math.min(0.68 - 0.19 * x, cut * y), cut * z + 0.12 * y)
}
rock.computeVertexNormals()
const tree = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0)
const cross = mergeGeometries([tree, tree.clone().rotateY(Math.PI / 2)])
let compress = false
const texQueue: Array<() => void> = []
let texDraining = false
function drainTexQueue() {
  if (texDraining || !texQueue.length) return
  texDraining = true
  const step = () => {
    const job = texQueue.shift()
    if (!job) {
      texDraining = false
      return
    }
    job()
    setTimeout(step, 320)
  }
  const idle = (window as any).requestIdleCallback
  if (idle) idle(() => setTimeout(step, 160), { timeout: 1800 })
  else setTimeout(step, 400)
}
function stream(name: string, color = true) {
  const t = tex.load('./' + name + '_s.webp', () => {
    if (
      preset().rank >= 2 &&
      (!compress ||
        !color ||
        !['grass_path_2_Diffuse', 'asphalt_02_Diffuse', 'aerial_rocks_02_Diffuse'].includes(name))
    ) {
      // Stagger 2K texture upgrades one-at-a-time after initial boot frames so startup stays smooth.
      texQueue.push(() => {
        tex.load('./' + name + '.webp', (m) => {
          // The replacement can have different dimensions. Release immutable GL storage first.
          t.dispose()
          t.image = m.image
          t.needsUpdate = true
          m.dispose()
        })
      })
      setTimeout(drainTexQueue, 3400)
    }
  })
  t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = preset().rank > 2 ? 8 : 2
  return t
}
const unlit = (color: string) => new T.MeshBasicMaterial({ color, toneMapped: false })
export class World {
  group = new T.Group()
  buildings = architecture()
  riviera: Riviera
  obstacles = new Obstacles()
  tiles = new Map<number, T.Group>()
  outcrop = rock as T.BufferGeometry
  async loadRocks() {
    const gltf = await new GLTFLoader().loadAsync('./rock_07.glb')
    const stone = gltf.scene.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    const geometry = stone.geometry
    geometry.center()
    geometry.computeBoundingBox()
    const size = geometry.boundingBox!.getSize(new T.Vector3())
    geometry.scale(1.86 / size.x, 1.76 / size.y, 2 / size.z)
    stone.material.color.set('#b0b7bb')
    stone.material.roughness = 0.97
    stone.material.metalness = 0
    // The scan's UV islands are tiny on the underside. Use rock in world
    // units on larger instances so those islands never smear across a cliff.
    stone.material.normalScale.setScalar(0.18)
    stone.material.roughnessMap = null
    stone.material.aoMapIntensity = 0.32
    const cliff = this.mats.land.userData.cliff
    const slate = this.mats.land.userData.slate
    stone.material.onBeforeCompile = (s) => {
      s.uniforms.cliffRock = { value: cliff }
      s.uniforms.slateRock = { value: slate }
      s.uniforms.flakes = this.snow
      const varying = 'varying vec3 stoneP, stoneN;varying float stoneSize;\n'
      s.vertexShader =
        varying +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec3 scale3=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        stoneP=position*scale3+instanceMatrix[3].xyz;
        stoneN=normal;
        stoneSize=scale3.y;
      `,
        )
      s.fragmentShader =
        varying +
        'uniform sampler2D cliffRock,slateRock;uniform float flakes;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          vec3 k=pow(abs(normalize(stoneN)),vec3(3.));
          k/=max(.001,k.x+k.y+k.z);
          vec3 shell=texture2D(cliffRock,stoneP.xy/3.).rgb*k.z
            +texture2D(slateRock,stoneP.xz/4.).rgb*k.y
            +texture2D(cliffRock,stoneP.zy/3.).rgb*k.x;
          vec3 lichen=texture2D(slateRock,(stoneP.xy+.52*stoneP.z)/6.).rgb;
          vec3 mineral=mix(shell,lichen,.33)*vec3(.68,.8,.91);
          diffuseColor.rgb=mix(diffuseColor.rgb,mineral,.5+.46*smoothstep(.42,1.66,stoneSize));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.7,.76),smoothstep(.33,.85,stoneN.y)*min(1.,flakes*4.));
        `,
        )
    }
    this.mats.crag = stone.material
    this.outcrop = geometry
  }
  pending = new Set<number>()
  terrain = new Map<string, T.Mesh>()
  requests = new Set<string>()
  around = new Set<string>()
  lastTile = ''
  private addTerrain(tile: ReturnType<typeof buildTerrain>) {
    const { i, j, positions, normals, colors, indices } = tile
    const key = i + ',' + j
    this.requests.delete(key)
    if (!this.around.has(key) || this.terrain.has(key)) return
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
    geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    geometry.setIndex(new T.BufferAttribute(indices, 1))
    const mesh = new T.Mesh(geometry, this.mats.land)
    mesh.receiveShadow = true
    mesh.castShadow = preset().rank >= 3
    const trees = tile.grove
    const count = Math.floor((trees.length / 7) * clamp(preset().trees * 1.42))
    if (count) {
      const forest = new T.InstancedMesh(cross, this.mats.tree, count)
      const tmp = new T.Object3D()
      for (let k = 0; k < count; k++) {
        const a = 7 * Math.floor((k * trees.length) / (count * 7)),
          h = trees[a + 4],
          w = h * trees[a + 5],
          shade = trees[a + 6]
        tmp.position.set(trees[a], trees[a + 1], trees[a + 2])
        tmp.scale.set(w, h, w)
        tmp.rotation.y = trees[a + 3]
        tmp.updateMatrix()
        forest.setMatrixAt(k, tmp.matrix)
        forest.setColorAt(k, new T.Color(0.86 * shade, shade, 0.93 * shade))
      }
      mesh.add(forest)
    }
    this.terrain.set(key, mesh)
    this.group.add(mesh)
  }
  private streamTerrain(s: number, d = 0) {
    const { x, z } = road(s, d)
    const a = Math.floor(x / tileSize),
      b = Math.floor(z / tileSize),
      center = a + ',' + b
    if (center === this.lastTile) return
    this.lastTile = center
    const radius = !mobile && preset().rank >= 3 ? 3 : 2
    this.around.clear()
    for (let r = 0; r <= radius; r++)
      for (let i = a - r; i <= a + r; i++)
        for (let j = b - r; j <= b + r; j++) {
          if (Math.max(Math.abs(i - a), Math.abs(j - b)) !== r) continue
          const key = i + ',' + j
          this.around.add(key)
          if (this.terrain.has(key) || this.requests.has(key)) continue
          if (r === 0) this.addTerrain(buildTerrain(i, j))
          else {
            this.requests.add(key)
            this.worker.postMessage({ tile: true, i, j, version: this.version })
          }
        }
    for (const [key, mesh] of this.terrain)
      if (!this.around.has(key)) {
        this.group.remove(mesh)
        mesh.children.forEach((child) => {
          if (child instanceof T.InstancedMesh) child.dispose()
        })
        mesh.geometry.dispose()
        this.terrain.delete(key)
      }
  }
  worker = new Worker(new URL('./land.worker.ts', import.meta.url), { type: 'module' })
  version = 0
  center = 1e7
  wet = { value: 0 }
  snow = { value: 0 }
  time = { value: 0 }
  vegetation = foliage(this.time, this.snow)
  mats: Record<string, T.Material> = {}
  traffic: T.Group[] = []
  toll = new T.Group()
  tollArms: { pivot: T.Group; dir: number; open: number }[] = []
  tollGlb?: T.Group
  tollGlbArms: { node: T.Object3D; laneX: number; open: number; baseRotZ: number }[] = []
  gasGlbTemplate?: T.Group
  gasInstances: T.Group[] = []
  private drivers: TrafficData[] = []
  private lake?: T.Object3D
  signals: { group: T.Group; lamps: T.MeshBasicMaterial[] }[] = []
  gate = new T.Group()
  cones = new T.Group()
  water = mat('#154764', 0.76, 0.19)
  lakeReflector?: InstanceType<typeof Reflector>
  private loadingInfrastructure = false
  private trailMaps: { name: string; t: T.Texture }[] = []
  private trailTier = -1
  private upgradeTrails(s: number) {
    const u = local(s)
    const nearMain = tracks.some(([a, b]) => u > a - 430 && u < b + 430)
    const nearBranch = MOUNTAIN_BRANCHES.some((br) => u > br.anchorS - 450 && u < br.anchorS + 950)
    const tier = (nearMain || nearBranch) && preset().rank > 1 ? (!mobile && preset().rank > 3 ? 2 : 1) : 0
    if (tier === this.trailTier) return
    const first = this.trailTier === -1
    this.trailTier = tier
    if (first && !tier) return
    for (const { name, t } of this.trailMaps) {
      const suffix = tier === 2 ? '_4k' : tier === 1 ? '' : '_s'
      tex.load('./' + name + suffix + '.webp', (m) => {
        if (this.trailTier !== tier) {
          m.dispose()
          return
        }
        t.dispose()
        t.image = m.image
        t.needsUpdate = true
        m.dispose()
      })
    }
  }
  constructor(renderer: T.WebGLRenderer) {
    compress =
      preset().rank >= 2 &&
      preset().rank < 5 &&
      [
        'WEBGL_compressed_texture_astc',
        'WEBGL_compressed_texture_etc',
        'EXT_texture_compression_bptc',
        'WEBGL_compressed_texture_s3tc',
      ].some((key) => renderer.extensions.has(key))
    const aggregate = stream('asphalt_floor_Diffuse')
    const grain = stream('asphalt_floor_nor_gl', false)
    const asphalt = mat('#c8c8c8', 0.04, 0.89)
    asphalt.map = stream('asphalt_02_Diffuse')
    asphalt.normalMap = stream('asphalt_02_nor_gl', false)
    asphalt.normalScale.setScalar(mobile?.39:.56)
    asphalt.roughnessMap = asphalt.metalnessMap = asphalt.aoMap = stream('asphalt_02_arm', false)
    asphalt.aoMapIntensity = 0.05
    asphalt.displacementMap = stream('asphalt_02_Displacement', false)
    asphalt.displacementScale = 0.009
    asphalt.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        wet: this.wet,
        snow: this.snow,
        aggregate: { value: aggregate },
        grain: { value: grain },
      })
      s.fragmentShader =
        'uniform float wet,snow;uniform sampler2D aggregate,grain;\n' +
        GLSL_NOISE +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
   vec2 uv=vMapUv;
   vec2 fine=uv*2.68;
   float patchBand=smoothstep(.14,.17,fract(uv.y*.132))*(1.-smoothstep(.23,.258,fract(uv.y*.132)));
   float patches=texture2D(displacementMapWet,uv*vec2(.38,.135)).r;
   float band=texture2D(displacementMapWet,uv*vec2(.87,.046)).r;
   float wear=smoothstep(.36,.64,band);
   float x=abs(uv.x*5.4)+.09*sin(uv.y*.36);
   float laneX=min(abs(x-2.05),min(abs(x-5.38),abs(x-8.8)));
   float track=1.-smoothstep(.12,.49,abs(laneX-.84));
   float shoulder=smoothstep(3.85,5.14,x+patches*.4)*(1.-smoothstep(5.4,7.4,x));
   vec2 drift=vec2(.222*sin(uv.y*.31)+.092*sin(uv.y*.78),.06*cos(uv.x*3.));
   vec3 baseRoad=texture2D(map,uv+drift).rgb;
   vec2 chip=mat2(.8,.6,-.6,.8)*(uv*1.17+drift*.28);
   baseRoad=mix(baseRoad,texture2D(map,chip).rgb,.55*smoothstep(.23,.72,patches));
   float grit=dot(texture2D(aggregate,fine).rgb,vec3(.27,.61,.12));
   vec3 asphalt=mix(vec3(.32,.355,.394)*grit,baseRoad,.08+.45*wear);
   diffuseColor.rgb*=asphalt*(.91+.26*patches-.14*track+.09*shoulder);
   diffuseColor.rgb*=1.-.19*patchBand*smoothstep(.27,.36,band)*smoothstep(.1,.26,uv.x);
   diffuseColor.rgb+=vec3(.022,.016,.011)*shoulder*wear;
   float procRoad=${mobile?'mix(patches,band,.4)':'fxFbm(uv*vec2(2.7,1.05)+vec2(3.1,7.7))'};
   float detailFade = 1. - smoothstep(9.,42.,length(vViewPosition));
   float grainLight = clamp((grit-.35)*.25,-.058,.092);
   diffuseColor.rgb*=mix(.85,1.11,procRoad)*(1.+grainLight*detailFade);
   diffuseColor.rgb*=1.-.085*detailFade*track;
   float rain=wet*smoothstep(.16,.57,1.-patches);
   diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.6*rain),vec3(.72,.79,.83),snow*(1.-.83*track)*smoothstep(.32,.88,patches));`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=clamp(mix(max(.42,roughnessFactor-.12*track),.085,rain)+.07*(fxNoise(uv*9.)-.5),.04,1.);',
          )
          .replace(
            '#include <metalnessmap_fragment>',
            '#include <metalnessmap_fragment>\nmetalnessFactor+=rain*.38;',
          )
      s.fragmentShader = 'uniform sampler2D displacementMapWet;\n' + s.fragmentShader
      s.uniforms.displacementMapWet = { value: asphalt.displacementMap }
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        T.ShaderChunk.normal_fragment_maps
          .replace('vNormalMapUv ).xyz', 'vNormalMapUv+drift ).xyz')
          .replace(
            'mapN.xy *= normalScale;',
            'mapN.xy=mix(texture2D(grain,fine).xy*2.-1.,mapN.xy,.13+.38*wear)*normalScale*(1.-rain*.64);',
          ),
      )
    }
    const stone = stream('aerial_rocks_02_Diffuse'),
      cliff = stream('rock_face_03_Diffuse'),
      meadow = stream('leafy_grass_Diffuse'),
      stoneNormal = stream('rock_face_03_nor_gl', false),
      grassNormal = stream('leafy_grass_nor_gl', false),
      grass = stream('grass_path_2_Diffuse'),
      ice = stream('snow_02_Diffuse')
    const sand = stream('coast_sand_01_Diffuse')
    const rockTexture = { value: stone }
    const strata = stream('rock_face_04_Diffuse')
    const strataNormal = stream('rock_face_04_nor_gl', false)
    const ground = mat('#ffffff')
    ground.userData.cliff = cliff
    ground.userData.slate = strata
    ground.vertexColors = true
    ground.map = grass
    ground.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        rocks: rockTexture,
        sand: { value: sand },
        strata: { value: strata },
        strataNormal: { value: strataNormal },
        cliff: { value: cliff },
        meadow: { value: meadow },
        stoneNormal: { value: stoneNormal },
        grassNormal: { value: grassNormal },
        ice: { value: ice },
        snow: this.snow,
        t: this.time,
      })
      s.vertexShader =
        'varying vec3 vPos;varying vec3 vSlope;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPos=position;vSlope=normal;',
        )
      s.fragmentShader =
        'varying vec3 vPos;varying vec3 vSlope;uniform sampler2D rocks,sand,ice,cliff,meadow,stoneNormal,grassNormal,strata,strataNormal;uniform float snow,t;\n' +
        GLSL_NOISE +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
    vec3 N=normalize(vSlope);
    vec3 weight=pow(abs(N),vec3(4.));weight/=max(.001,dot(weight,vec3(1.)));
    vec2 groundUV=vPos.xz;
    vec2 macroUV=mat2(.69,-.72,.72,.69)*groundUV/18.;
    vec3 mineral=texture2D(rocks,macroUV).rgb;
    vec3 rock=texture2D(cliff,vPos.xy/9.).rgb*weight.z+texture2D(cliff,vPos.zy/9.).rgb*weight.x+texture2D(cliff,groundUV/9.).rgb*weight.y;
    vec2 strataUV=vec2(vPos.x*.83+vPos.z*.57,vPos.y+.272*vPos.x)/22.;
    float fracture=smoothstep(.19,.68,.67*vColor.r+.36*(1.-vColor.b));
    vec3 bed=texture2D(strata,strataUV).rgb;
    rock=mix(mix(rock,mineral,.2)*vec3(.43,.57,.69),bed*vec3(.84,1.04,1.27),fracture)*(.54+.85*vColor.b);
    vec3 grass=texture2D(meadow,groundUV/4.7).rgb*vec3(.46,.70,.38);
    vec3 floorTex=texture2D(map,macroUV*2.3).rgb*vec3(.59,.65,.5);
    vec3 meadowColor=mix(floorTex,grass,smoothstep(.12,.82,vColor.r+.23*vColor.b));
    float meadowMoisture=smoothstep(.14,.77, mineral.g*.65+vColor.b*.58);
    meadowColor*=mix(vec3(1.11,1.04,.83),vec3(.68,.93,.92),meadowMoisture);
    rock*=.86+.31*smoothstep(.09,.57,bed.g+mineral.r*.46);
    float exposure=1.-smoothstep(.63,.91,N.y+.26*(vColor.b-.5));
    float alpine=smoothstep(.03,.98,vColor.g+snow+.24*(vColor.r-.5));
    vec3 base=mix(meadowColor,rock,exposure);
    float beach=smoothstep(.06,.93,-vColor.g);
    vec3 beachTex=mix(texture2D(sand,groundUV/5.).rgb,texture2D(sand,macroUV*4.71).rgb,.77*vColor.r);
    float moisture=1.-smoothstep(-.32,.68,vPos.y+sin(vPos.z*.65+t*.92)*.135);
    base=mix(base,beachTex*vec3(1.27,1.08,.83)*(1.-.56*moisture),beach*(1.-exposure));
    base+=vec3(.32)*beach*(1.-smoothstep(.01,.15,abs(vPos.y+.34+.1*sin(vPos.z*.58+t*1.4))));
    float cloud=.84+.14*sin(vPos.z*.027+t*.07+sin(vPos.x*.04));
    vec3 snowColor=mix(texture2D(ice,groundUV/6.).rgb,texture2D(ice,macroUV*4.56).rgb,.72*vColor.b)*(.77+.29*vColor.r);
    snowColor*=vec3(.86,.93,1.);
    alpine*=1.-.5*exposure*smoothstep(.46,.78,bed.r+vColor.b*.43);
    diffuseColor.rgb=cloud*mix(base,snowColor,alpine*smoothstep(.29,.8,N.y+.19*(vColor.b-.5)));
    float fProc=${mobile?'clamp(.41*mineral.g+.39*bed.r+.35*vColor.r+.18,0.,1.)':'fxFbm(vPos.xz*.094+vPos.y*.061)'};
    float fProc2=fxNoise(vPos.xz*1.31+vPos.y*.77);
    diffuseColor.rgb*=mix(.86,1.11,fProc)*(.95+.1*fProc2);
    diffuseColor.rgb+=vec3(.028,.033,.04)*fProc2*alpine;`,
          )
          .replace(
            '#include <normal_fragment_begin>',
            `
          #include <normal_fragment_begin>
          vec3 detailN=mix(texture2D(grassNormal,groundUV/4.7).xyz,texture2D(stoneNormal,(groundUV+vPos.y)/9.).xyz,exposure)*2.-1.;
          detailN=mix(detailN,texture2D(strataNormal,strataUV).xyz*2.-1.,exposure*fracture);
          vec3 bump=vec3(detailN.x,0.,detailN.y);
          normal=normalize(normal+mat3(viewMatrix)*(bump-N*dot(bump,N))*(.44+.38*exposure)*(1.-alpine*.87));
          `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
    roughnessFactor=clamp(mix(.9,.64,exposure)-.18*alpine+.08*beach+.1*(fxNoise(groundUV*2.1)-.5),.34,.98);`,
          )
          .replace('#include <color_fragment>', '')
    }
    const grit = mat('#969a9b')
    grit.map = stone
    grit.normalMap = grain
    grit.onBeforeCompile = (s) => {
      s.uniforms.aggregate = { value: aggregate }
      s.uniforms.snow = this.snow
      s.fragmentShader =
        'uniform sampler2D aggregate;uniform float snow;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec3 gravel=texture2D(map,vMapUv*2.55).rgb;
        vec3 dust=texture2D(aggregate,vMapUv*3.7).rgb;
        diffuseColor.rgb*=mix(mix(gravel*vec3(.67,.79,.9),dust,.67),vec3(.76,.83,.91),clamp(snow*3.9,0.,1.));
      `,
        )
    }
    const boulder = mat('#b6c0cd')
    boulder.map = stone
    boulder.normalMap = stream('aerial_rocks_02_nor_gl', false)
    const needles = tex.load('./pine.webp')
    needles.colorSpace = T.SRGBColorSpace
    const fir = new T.MeshLambertMaterial({
      map: needles,
      color: '#d7e2c9',
      side: T.DoubleSide,
      alphaTest: 0.46,
    })
    fir.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb=diffuseColor.rgb*1.38+vec3(.026,.04,.032);\ndiffuseColor.rgb*=mix(.46,1.,smoothstep(0.,.32,vMapUv.y));',
      )
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `
        #include <normal_fragment_begin>
        normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.88));
      `,
      )
      s.uniforms.t = this.time
      s.vertexShader =
        'uniform float t;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.x+=uv.y*uv.y*.012*sin(t*1.3+instanceMatrix[3].x);',
        )
      leafGlow(s)
    }
    this.riviera = new Riviera(grain)
    this.group.add(this.riviera)
    const markings = mat('#eee9dc', 0, 0.78)
    markings.map = aggregate
    markings.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `
        float abrasions=texture2D(map,vMapUv*3.9).r;
        float wear=texture2D(map,vMapUv*.43).g;
        diffuseColor.rgb*=.67+.38*smoothstep(.12,.31,abrasions)-.21*wear;
        if(abrasions<.043&&wear<.25)discard;
      `,
      )
    }
    const metal = mat('#a3a7aa', 0.64, 0.38)
    const trailMaterial = (id: string) => {
      const m = mat('#dedcda', 0, 0.96)
      const detail = (map: string) => {
        const name = id + '_' + map
        const t = tex.load('./' + name + '_s.webp')
        t.colorSpace = map === 'Diffuse' ? T.SRGBColorSpace : T.NoColorSpace
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = preset().rank >= 3 ? 8 : 3
        this.trailMaps.push({ name, t })
        return t
      }
      m.map = detail('Diffuse')
      m.normalMap = detail('nor_gl')
      m.normalScale.set(0.76, 0.76)
      m.roughnessMap = detail('arm')
      m.aoMap = m.roughnessMap
      m.aoMapIntensity = 0.55
      return m
    }
    const mudTrack = mat('#4e3a28', 0.08, 0.34)
    mudTrack.map = stream('forest_floor_Diffuse')
    mudTrack.normalMap = stream('forest_floor_nor_gl', false)
    mudTrack.normalScale.set(1.15, 1.15)
    mudTrack.roughnessMap = stream('forest_floor_arm', false)
    mudTrack.onBeforeCompile = (s) => {
      s.uniforms.wet = this.wet
      s.fragmentShader =
        'uniform float wet;\n' +
        s.fragmentShader
          .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=1.-wet*.34;')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,wet);')
    }
    const rockTrack = mat('#878d91', 0.02, 0.88)
    rockTrack.map = stream('rock_face_03_Diffuse')
    rockTrack.normalMap = stream('rock_face_03_nor_gl', false)
    rockTrack.normalScale.set(1.25, 1.25)
    this.mats = {
      trail: trailMaterial('gravel_road'),
      forestBed: trailMaterial('forest_floor'),
      mudTrack,
      rockTrack,
      ...this.vegetation.materials,
      ...this.buildings.pool,
      current: this.riviera.current,
      road: asphalt,
      bypass: asphalt,
      stripe: markings,
      land: ground,
      tree: fir,
      rock: boulder,
      grit,
      rail: metal,
      post: metal,
      marker: mat('#eaeaea'),
      reflect: unlit('#ff873e'),
      tube: unlit('#fff4cd'),
      wall: mat('#626364'),
      lodge: mat('#895a40'),
      roof: mat('#292729'),
      window: mat('#263d51', 0.52, 0.19),
    }
    const limitSign = (limit: number) => {
      const { ctx, map } = canvasMap(256, 256)
      ctx.fillStyle = '#f6f3ea'
      ctx.beginPath()
      ctx.arc(128, 128, 118, 0, Math.PI * 2)
      ctx.fill()
      ctx.lineWidth = 34
      ctx.strokeStyle = '#d21f1a'
      ctx.beginPath()
      ctx.arc(128, 128, 98, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#14171a'
      ctx.font = 'bold 122px Arial'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(limit), 128, 134)
      return new T.MeshStandardMaterial({ map, roughness: 0.42 })
    }
    for (const limit of [50, 60, 70, 80, 90, 110]) this.mats['limit' + limit] = limitSign(limit)
    this.mats.tollRoof = mat('#2e3a44', 0.55, 0.34)
    this.mats.tollPost = mat('#b7bcc1', 0.72, 0.28)
    this.mats.tollBooth = mat('#e7dfcf', 0.02, 0.6)
    const board = canvasMap(768, 128),
      bc = board.ctx
    bc.fillStyle = '#12325c'
    bc.fillRect(0, 0, 768, 128)
    bc.strokeStyle = '#e3c79e'
    bc.lineWidth = 6
    bc.strokeRect(5, 5, 758, 118)
    bc.fillStyle = '#ffffff'
    bc.font = 'bold 82px Arial'
    bc.textAlign = 'center'
    bc.textBaseline = 'middle'
    bc.fillText('PÉAGE', 384, 70)
    this.mats.tollSign = new T.MeshStandardMaterial({
      map: board.map,
      roughness: 0.5,
      emissive: '#4a6da0',
      emissiveMap: board.map,
      emissiveIntensity: 0.42,
    })
    const tele = canvasMap(128, 128),
      tc = tele.ctx
    tc.fillStyle = '#08090b'
    tc.fillRect(0, 0, 128, 128)
    tc.fillStyle = '#ff8a1e'
    tc.font = 'bold 108px Arial'
    tc.textAlign = 'center'
    tc.textBaseline = 'middle'
    tc.fillText('t', 64, 70)
    this.mats.tollT = new T.MeshStandardMaterial({
      map: tele.map,
      roughness: 0.5,
      emissive: '#ff7a12',
      emissiveMap: tele.map,
      emissiveIntensity: 0.9,
    })
    for (const key of ['rightTurn', 'leftTurn']) {
      const sign = canvasMap(128, 128),
        c = sign.ctx
      c.fillStyle = '#fff'
      c.fillRect(0, 0, 128, 128)
      if (key === 'leftTurn') {
        c.translate(128, 0)
        c.scale(-1, 1)
      }
      c.fillStyle = '#e22418'
      c.beginPath()
      c.moveTo(6, 0)
      c.lineTo(69, 0)
      c.lineTo(126, 64)
      c.lineTo(69, 128)
      c.lineTo(6, 128)
      c.lineTo(62, 64)
      c.fill()
      this.mats[key] = new T.MeshStandardMaterial({ map: sign.map, roughness: 0.4 })
    }
    const facade = canvasMap(256, 256),
      fc = facade.ctx
    for (let y = 0; y < 256; y += 6) {
      fc.fillStyle = 'hsl(25,45%,' + (32 + Math.random() * 20) + '%)'
      fc.fillRect(0, y, 256, 5)
    }
    this.mats.lodge = new T.MeshStandardMaterial({ map: facade.map })
    for (const m of Object.values(this.mats)) m.side = T.DoubleSide
    if (compress) {
      void import('three/addons/loaders/KTX2Loader.js')
        .then(async ({ KTX2Loader }) => {
          const decoder = new KTX2Loader()
            .setTranscoderPath('./basis/')
            .setWorkerLimit(1)
            .detectSupport(renderer)
          const maps: [string, T.MeshStandardMaterial | T.MeshLambertMaterial][] = [
            ['asphalt_02_Diffuse', asphalt],
            ['grass_path_2_Diffuse', ground],
            ['aerial_rocks_02_Diffuse', grit],
            ['pine', fir],
          ]
          for (const [key, material] of maps) {
            try {
              const texture = await decoder.loadAsync('./' + key + '.ktx2')
              if (key === 'asphalt_02_Diffuse' && this.roadTier !== 1) {
                texture.dispose()
                continue
              }
              if (key !== 'pine') texture.wrapS = texture.wrapT = T.RepeatWrapping
              texture.anisotropy = preset().rank > 2 ? 8 : 2
              texture.colorSpace = T.SRGBColorSpace
              if (key === 'aerial_rocks_02_Diffuse') boulder.map = rockTexture.value = texture
              material.map?.dispose()
              material.map = texture
              material.needsUpdate = true
            } catch {
              /* retain the resident WebP on devices reporting incomplete texture support */
            }
          }
          decoder.dispose()
        })
        .catch(() => {})
    }
    const ripple = asphalt.normalMap.clone()
    ripple.repeat.set(65, 65)
    this.water.normalMap = ripple
    this.water.fog = false
    this.water.normalScale.set(0.18, 0.31)
    const water = new T.Mesh(new T.PlaneGeometry(1600, 1600), this.water)
    water.rotation.x = -Math.PI / 2
    this.group.add(water)
    water.name = 'lake'
    // Planar lake reflection: a mirrored render of the real scene with ripple
    // distortion, Fresnel and deep-water tint. Lower presets keep the classic water.
    this.lakeReflector = new Reflector(new T.PlaneGeometry(1600, 1600), {
      clipBias: 0.003,
      textureWidth: 1024,
      textureHeight: 1024,
      shader: {
        name: 'LakeReflection',
        uniforms: {
          color: { value: null },
          tDiffuse: { value: null },
          textureMatrix: { value: null },
          ripple: { value: ripple },
          time: { value: 0 },
          light: { value: 1 },
        },
        vertexShader: `
          uniform mat4 textureMatrix;
          varying vec4 vUv;
          varying vec3 vWorld;
          void main(){
            vWorld=(modelMatrix*vec4(position,1.)).xyz;
            vUv=textureMatrix*vec4(position,1.);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: `
          uniform sampler2D tDiffuse,ripple;
          uniform float time,light;
          varying vec4 vUv;
          varying vec3 vWorld;
          void main(){
            vec2 flow=vWorld.xz*.052;
            vec2 n=texture2D(ripple,flow*vec2(1.,2.1)+vec2(.012,-.03)*time).rg-.5;
            vec2 n2=texture2D(ripple,flow*3.7+vec2(-.02,.017)*time).rg-.5;
            vec4 uv=vUv;
            uv.xy+=(n*.055+n2*.022)*uv.w;
            vec3 refl=texture2DProj(tDiffuse,uv).rgb;
            vec3 eye=normalize(cameraPosition-vWorld);
            float fres=pow(1.-clamp(eye.y,0.,1.),4.);
            vec3 deep=vec3(.011,.085,.108)*light;
            vec3 c=mix(deep,refl,.2+.62*fres);
            c+=refl*vec3(.03,.035,.03);
            gl_FragColor=vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      },
    })
    this.lakeReflector.rotation.x = -Math.PI / 2
    this.lakeReflector.visible = false
    this.group.add(this.lakeReflector)
    const lime = unlit('#f0c577')
    for (const sign of [-1, 1]) {
      box(this.gate, lime, 0.14, 3, 0.14, sign * 4.35, 1.5, 0)
      box(this.gate, unlit('#151c1e'), 0.38, 2, 0.08, sign * 4.35, 1.65, 0)
      for (let j = 0; j < 3; j++)
        box(this.gate, lime, 0.4, 0.2, 0.09, sign * 4.35, 1.22 + j * 0.42, 0).rotation.z = -sign * 0.38
    }
    box(
      this.gate,
      new T.MeshBasicMaterial({ color: '#ffd293', transparent: true, opacity: 0.52 }),
      8.7,
      0.04,
      0.26,
      0,
      0.09,
      0,
    )
    const coneGeo = new T.ConeGeometry(0.23, 0.72, 10),
      cones = new T.InstancedMesh(coneGeo, mat('#ff540c'), 12)
    gates(5).forEach(({ s, d }, i) => {
      for (let j = 0; j < 2; j++) {
        const p = road(s, d + (j ? 1.55 : -1.55))
        cones.setMatrixAt(i * 2 + j, new T.Matrix4().makeTranslation(p.x, p.y + 0.38, p.z))
      }
    })
    this.cones.add(cones)
    this.group.add(this.gate, this.cones)
    this.worker.onmessage = ({ data: d }) => {
      if (d.version !== this.version) return
      if(d.tile) this.inbox.push(d)
      else this.inbox.unshift(d)
    }
    // Animated toll barriers fallback group (hidden once real GLB toll plaza loads)
    const armWhite = mat('#f3f1ea', 0.1, 0.45),
      armStripe = unlit('#d7201a')
    for (const side of [-1, 1]) {
      const pivot = new T.Group()
      pivot.position.set(side * 0.86, 1.22, 0)
      box(pivot, this.mats.tollPost, 0.34, 0.5, 0.4, 0, -0.55, 0)
      const tip = new T.Group()
      tip.position.x = side * 1.55
      box(tip, armWhite, 3.0, 0.15, 0.11, 0, 0, 0).castShadow = true
      for (const x of [-1.0, 0, 1.0]) box(tip, armStripe, 0.36, 0.16, 0.12, x, 0, 0)
      pivot.add(tip)
      this.toll.add(pivot)
      this.tollArms.push({ pivot, dir: side, open: 0 })
    }
    this.toll.visible = false
    this.group.add(this.toll)
    // Traffic signal heads: a small pool follows the nearest village junctions.
    for (let i = 0; i < 6; i++) {
      const g = new T.Group()
      g.name = 'signal' + i
      box(g, this.mats.iron, 0.18, 5.5, 0.18, 0, 2.75, 0)
      box(g, this.mats.iron, 4.1, 0.15, 0.15, -2.0, 5.38, 0)
      box(g, this.mats.iron, 0.52, 1.42, 0.34, -3.95, 4.72, 0)
      const lamps = [0, 1, 2].map((n) => {
        const m = new T.MeshBasicMaterial({ color: '#111111', toneMapped: false })
        const lens = new T.Mesh(new T.CircleGeometry(0.155, 18), m)
        lens.position.set(-3.95, 5.16 - n * 0.44, 0.18)
        g.add(lens)
        return m
      })
      g.visible = false
      this.group.add(g)
      this.signals.push({ group: g, lamps })
    }
  }
  async loadInfrastructure() {
    if (this.loadingInfrastructure) return
    this.loadingInfrastructure = true
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const [tollGltf, gasGltf] = await Promise.all([
      loader.loadAsync(mobile||preset().rank<=3?'./models/toll_plaza-drive.glb':'./models/toll_plaza.glb').catch((e) => {
        console.error('Toll plaza GLB failed', e)
        return null
      }),
      loadPart(loader,'regional',1).catch((e) => {
        console.error('Gas station GLB failed', e)
        return null
      }),
    ])
    if (tollGltf) {
      const scene = tollGltf.scene
      const plazaLabel = canvasMap(2048,128)
      const board=plazaLabel.ctx
      board.fillStyle='#0c403f'
      board.fillRect(0,0,2048,128)
      board.font='600 41px Arial'
      board.fillStyle='#f3e8ce'
      board.textBaseline='middle'
      board.textAlign='center'
      board.fillText('P É A G E    A U R É V O L T',1024,64)
      for (const side of [-1,1]) for(let i=0;i<3;i++){
        const x=1024+side*(166+i*332)
        board.fillStyle=side===1?'#a7f9cd':'#ff936c'
        if(i>0) board.fillText(side===1?'↓':'×',x,64)
      }
      const fascia=new T.MeshStandardMaterial({map:plazaLabel.map,emissiveMap:plazaLabel.map,emissive:'#a6bcb9',emissiveIntensity:.45})
      for(const side of [-1,1]) {
        const panel=new T.Mesh(new T.PlaneGeometry(29,1.82),fascia)
        panel.position.set(0,7.51,side*10.99)
        panel.rotation.y=side>0?0:Math.PI
        scene.add(panel)
      }
      scene.updateMatrixWorld(true)
      scene.traverse((o) => {
        if (o.name.startsWith('BARRIER_')) {
          // The source exports the boom centred on the mesh rather than the hinge.
          o.visible = false
        }
        if (!(o instanceof T.Mesh)) return
        const m = o.material as T.MeshStandardMaterial
        const nm = m.name || ''
        if (nm.startsWith('M_DirectionSign_') || nm.startsWith('M_LED_') || nm==='M_BoomBarrierCabinet'||nm==='M_Concrete_Road') {o.visible=false;return}
        // Both source LODs bake the backs of the removed direction signs
        // into the steel roof mesh. Cut just those disconnected plates,
        // in authored plaza metres, before positioning the shared GLB.
        if (nm === 'M_Steel_Light') {
          const g=o.geometry, pos=g.getAttribute('position'), ix=g.index
          const p=new T.Vector3(), outside=new Uint8Array(pos.count)
          for(let i=0;i<pos.count;i++){
            p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
            if(Math.abs(p.z)>9.84 && Math.abs(p.z)<14.6 && p.y>1.32 && p.y<2.45)outside[i]=1
          }
          const keep:number[]=[]
          for(let i=0;i<(ix?.count??pos.count);i+=3){
            const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2
            if(!outside[a]||!outside[b]||!outside[c])keep.push(a,b,c)
          }
          g.setIndex(keep)
        }
        if (nm === 'M_Canopy_Light') {
          m.color.set('#fff5e0')
          m.emissive.set('#ffe7c0')
          m.emissiveIntensity = 3.8
        } else if (nm === 'M_CanopyTopBoard') {
          o.visible=false
        } else if (nm === 'M_Steel_Light' || nm === 'M_Roof_Metal' || nm === 'M_Booth_Metal') {
          m.metalness = 0.72
          m.roughness = 0.34
        } else if (nm === 'M_Road_Asphalt') {
          // The road network already provides textured, graded pavement.
          o.visible = false
        }
        if (m.map) m.map.anisotropy = mobile ? 4 : 8
        o.castShadow = !nm.includes('Road') && !nm.includes('Glass')
        o.receiveShadow = true
      })
      // Use the baked canopy lights. Extra point lights would recompile each
      // material and relight the entire valley as the plaza enters range.
      // Subtle green/amber FASTag & CASH lane header plates above the canopy
      const mkBadge = (txt: string, bg: string, fg: string) => {
        const cm = canvasMap(256, 72)
        cm.ctx.fillStyle = bg
        cm.ctx.fillRect(0, 0, 256, 72)
        cm.ctx.strokeStyle = '#ffffff88'
        cm.ctx.lineWidth = 4
        cm.ctx.strokeRect(3, 3, 250, 66)
        cm.ctx.fillStyle = fg
        cm.ctx.font = 'bold 40px Arial'
        cm.ctx.textAlign = 'center'
        cm.ctx.textBaseline = 'middle'
        cm.ctx.fillText(txt, 128, 38)
        return new T.MeshStandardMaterial({
          map: cm.map,
          emissiveMap: cm.map,
          emissive: bg,
          emissiveIntensity: 0.75,
          roughness: 0.3,
        })
      }
      const expressTag = mkBadge('EXPRESS', '#0e7490', '#f0f8ff')
      const cashTag = mkBadge('LANE', '#cbd5e1', '#0b121c')
      const exitTag = mkBadge('×', '#951729', '#ffffff')
      const steel = mat('#303840',.38,.42), white=mat('#fffaf1',.14,.46), red=unlit('#de292d')
      for (const side of [-1,1]) for(let n=0;n<3;n++){
        const x = side*(2.35+4.7*n)
        // Approach boards are single-sided. No back-to-front lettering through the canopy.
        for(const face of [1,-1]){
          const board = new T.Mesh(new T.PlaneGeometry(3.25,.74),face===side?(n===2?cashTag:expressTag):exitTag)
          board.position.set(x,5.85,face*10.71)
          board.rotation.y=face===1?0:Math.PI
          scene.add(board)
        }
        const pivot=new T.Group()
        pivot.position.set(x-side*1.95,1.01,side*3.75)
        box(scene,steel,.44,1.27,.53,pivot.position.x,.635,pivot.position.z)
        box(pivot,white,3.72,.115,.1,side*1.86,0,0)
        for (let k=0;k<5;k++) box(pivot,red,.31,.13,.112,side*(.4+k*.73),0,0)
        scene.add(pivot)
        this.tollGlbArms.push({node:pivot,laneX:-x,open:0,baseRotZ:0})
      }
      this.tollGlb = scene
      scene.visible = false
      this.group.add(scene)
    }
    if (gasGltf) {
      const base = gasGltf.scene
      const brandBoard = canvasMap(768, 160)
      const bc = brandBoard.ctx
      bc.fillStyle = '#b41b17'
      bc.fillRect(0, 0, 768, 160)
      bc.fillStyle = '#fff9f0'
      bc.font = 'bold 74px Arial'
      bc.textAlign = 'center'
      bc.textBaseline = 'middle'
      bc.fillText('AURÉVOLT FUEL', 392, 82)
      const signMat = new T.MeshStandardMaterial({
        map: brandBoard.map,
        emissiveMap: brandBoard.map,
        emissive: '#ffd5c2',
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
      const canopyGlow = new T.MeshBasicMaterial({ color: '#fff2d8', toneMapped: false })
      const concrete = this.mats.parkingLot as T.MeshStandardMaterial
      base.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        const m = o.material as T.MeshStandardMaterial
        const nm = m.name || ''
        if (nm === '01_-_Default12' || nm === '01_-_Default') {
          o.material = concrete
        } else if (nm === 'BLUE' || nm.includes('qwqwQWQ') || nm.includes('qwqwSDDD')) {
          m.color.set('#141c24')
          m.metalness = 0.68
          m.roughness = 0.26
        } else if (nm === '19_-_DefaultRT') {
          m.color.set('#c71b18')
          m.emissive.set('#ff2b1c')
          m.emissiveIntensity = 1.65
          m.roughness = 0.22
        } else if (nm === '19_-_Default') {
          m.color.set('#279444')
          m.emissive.set('#2cd15b')
          m.emissiveIntensity = 0.7
          m.roughness = 0.28
        } else if (nm === '04_-_SDSD' || nm === '16_-_Default') {
          m.color.set('#ece9e2')
          m.roughness = 0.32
          m.metalness = 0.22
        } else if (nm === '08_-_Default') {
          m.color.set('#e8e4dc')
          m.roughness = 0.38
          m.metalness = 0.35
        } else if (nm === '04_-_Default33443' || nm === '04_-_DefaultASAS') {
          m.color.set('#a8b0b8')
          m.metalness = 0.78
          m.roughness = 0.28
        } else if (nm === '10_-_Default') {
          o.material = canopyGlow
        } else if (nm === '645-inside2') {
          m.color.set('#ffdca0')
          m.emissive.set('#ffbe6a')
          m.emissiveIntensity = 1.4
        }
        o.castShadow = !nm.includes('Default12') && !nm.includes('Default_0')
        o.receiveShadow = true
      })
      // Flush AURÉVOLT FUEL canopy fascia bands + solid paved forecourt slab (no terrain z-fighting!)
      const apron = box(base, concrete, 49, 0.32, 50, -3, -0.03, 3)
      apron.receiveShadow = true
      apron.castShadow = false
      // Mount glowing AURÉVOLT FUEL sign flush outside the black outer canopy fascia rim (GAS STATION text sits at z=+19.15)
      box(base, signMat, 19.0, 1.85, 0.35, 1.5, 13.05, 19.85)
      box(base, signMat, 19.0, 1.85, 0.35, 1.5, 13.05, -19.85)
      for (const lz of [-9, 0, 9]) {
        box(base, canopyGlow, 17, 0.14, 0.42, 0, 9.6, lz)
      }
      this.gasGlbTemplate = base
      for (let i = 0; i < GAS_STATIONS.length; i++) {
        const st = GAS_STATIONS[i]
        const inst = base.clone(true)
        inst.scale.setScalar(forecourtScale(st.d))
        inst.visible = false
        this.group.add(inst)
        this.gasInstances.push(inst)
      }
    }
  }
  // Keep uploads within a frame budget when workers finish several sections at once.
  private inbox: {tile?: ReturnType<typeof buildTerrain>; id: number}[] = []
  private flushUploads(){
    const start=performance.now()
    while(this.inbox.length){
      const parcel=this.inbox.shift()!
      if(parcel.tile)this.addTerrain(parcel.tile)
      else{
        this.pending.delete(parcel.id)
        if(Math.abs(parcel.id-this.center)<=preset().radius)this.insert(parcel as Section)
      }
      if(performance.now()-start>(mobile?1.5:3))break
    }
  }
  private roadTier = -1
  fleet: T.Group[] = []
  async loadFleet() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const suv=(!mobile || preset().rank>=3) && preset().rank>0
    const distant=(file:string)=>loader.loadAsync('./car/'+file+'-far.glb')
      .then(r=>r.scene)
      .catch(error=>{console.warn('Using near mesh for distant traffic',file,error);return null})
    const [{scene},fort,tourFar,utilityFar]=await Promise.all([
      loadPart(loader,'shared',1),
      suv?loader.loadAsync('./car/fortuner-traffic.glb').catch(error=>{console.warn('SUV traffic unavailable',error);return null}):null,
      distant('tourer'),suv?distant('utility'):null,
    ])
    const shadow = canvasMap(64, 128)
    shadow.ctx.filter = 'blur(5px)'
    shadow.ctx.fillRect(11, 11, 42, 106)
    const plane = new T.Mesh(
      new T.PlaneGeometry(2.96, 5.66),
      new T.MeshBasicMaterial({ map: shadow.map, transparent: true, opacity: 0.75, depthWrite: false }),
    )
    plane.rotation.x = -Math.PI / 2
    plane.position.y = 0.02
    scene.add(plane)
    const paint = ['#973222', '#49657e', '#e5e4df', '#202429']
    this.fleet = paint.map((color) => {
      const model = scene.clone()
      let body:T.Material|undefined
      model.traverse((obj) => {
        if (!(obj instanceof T.Mesh) || obj.material.transparent) return
        obj.castShadow = obj.receiveShadow = true
        if (obj.material.name === 'body') {
          obj.material = obj.material.clone()
          obj.material.color.set(color)
          body=obj.material
        }
      })
      return body?roadLod(model,tourFar,body):model
    })
    // Traffic uses its own copies so parked cars keep their colours and shadows.
    this.traffic = buildTraffic(scene, fort?.scene??null,tourFar,utilityFar)
    if(mobile) for(const car of [...this.traffic,...this.fleet])car.traverse(obj=>{obj.castShadow=false})
    for (const g of this.traffic) this.group.add(g)
  }
  private roadRequest = 0
  setRoadQuality(rank: number) {
    const tier = rank >= 5 ? 2 : rank >= 2 ? 1 : 0
    if (tier === this.roadTier) return
    const initial = this.roadTier < 0
    this.roadTier = tier
    const request = ++this.roadRequest
    if (initial && tier !== 2) return
    const road = this.mats.road as T.MeshStandardMaterial
    tex.load('./asphalt_02_Diffuse' + ['_s', '', '_4k'][tier] + '.webp', (texture) => {
      if (request !== this.roadRequest) {
        texture.dispose()
        return
      }
      texture.wrapS = texture.wrapT = T.RepeatWrapping
      texture.colorSpace = T.SRGBColorSpace
      texture.anisotropy = tier === 2 ? 12 : 4
      road.map?.dispose()
      road.map = texture
      road.needsUpdate = true
    })
  }
  clear() {
    this.version++
    this.inbox.length=0
    this.pending.clear()
    this.requests.clear()
    this.lastTile = ''
    for (const mesh of this.terrain.values()) {
      this.group.remove(mesh)
      mesh.children.forEach((child) => {
        if (child instanceof T.InstancedMesh) child.dispose()
      })
      mesh.geometry.dispose()
    }
    this.terrain.clear()
    for (const id of this.tiles.keys()) this.release(id)
    this.center = 1e7
  }
  release(id: number) {
    const g = this.tiles.get(id)
    if (!g) return
    this.group.remove(g)
    this.tiles.delete(id)
    this.obstacles.remove(id)
    for (const item of g.children)
      if (item instanceof T.InstancedMesh) item.dispose()
      else if (item instanceof T.Mesh) item.geometry.dispose()
  }
  insert(section: Section) {
    const { id, parts, props, detail } = section
    this.release(id)
    this.obstacles.add(id, props)
    const group = new T.Group()
    group.userData.detail = detail
    for (const [name, attr] of Object.entries(parts)) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(attr.positions, 3))
      geo.setAttribute('uv', new T.BufferAttribute(attr.uvs, 2))
      if (attr.colors.length) geo.setAttribute('color', new T.BufferAttribute(attr.colors, 3))
      geo.setIndex(new T.BufferAttribute(attr.indices, 1))
      if('normals' in attr && attr.normals instanceof Float32Array)
        geo.setAttribute('normal',new T.BufferAttribute(attr.normals,3))
      else geo.computeVertexNormals()
      const mesh = new T.Mesh(geo, this.mats[name])
      mesh.receiveShadow = detail
      mesh.castShadow = detail && name === 'rail'
      group.add(mesh)
    }
    const tmp = new T.Object3D()
    for (const [key, rows] of Object.entries(props)) {
      if (key === 'tourer') {
        if(!detail)continue
        if (this.fleet.length)
          for (const [x, y, z, a, , , , pitch, roll] of rows) {
            const vehicle = this.fleet[Math.floor(Math.abs(z)) % this.fleet.length].clone()
            vehicle.position.set(x, y, z)
            vehicle.rotation.set(pitch, a, roll, 'YXZ')
            group.add(vehicle)
          }
        continue
      }
      const scanned = detail && key === 'rock' && !!this.mats.crag && !mobile && id===this.center && preset().rank>=3
      const mesh = new T.InstancedMesh(
        this.buildings.shapes[key] ??
          this.vegetation.geometry[key] ??
          (key === 'tree' ? cross : scanned ? this.outcrop : key === 'rock' ? rock : cube),
        scanned ? this.mats.crag : this.mats[key],
        rows.length,
      )
      rows.forEach(([x, y, z, a, w, h, d, k, roll], i) => {
        tmp.position.set(x, y, z)
        tmp.rotation.set(key === 'tree' ? 0 : k || 0, a, roll || 0, 'YXZ')
        tmp.scale.set(w, h, key === 'tree' ? w : d)
        tmp.updateMatrix()
        mesh.setMatrixAt(i, tmp.matrix)
        // Related roof and facade instances share a nearby palette.
        if(key==='plaster'||key==='tile'||key==='timber'||key==='masonry'){
          const tone=.5+.5*Math.cos(Math.floor(x/22)*.9+Math.floor(z/24)*1.38)
          mesh.setColorAt(i,key==='tile'?new T.Color(.73+tone*.27,.75+tone*.12,.91-tone*.18):
            new T.Color(.78+tone*.22,.82+tone*.12,.99-tone*.23))
        }
        if (key === 'tree')
          mesh.setColorAt(i, new T.Color(k, k, k).lerp(new T.Color(1, 0.99, 1), isSnow(id * size) * 0.9))
      })
      mesh.castShadow =
        detail && (!mobile||key==='masonry'||key==='timber'||key==='tree') &&
        [
          'tree',
          'spruce',
          'timber',
          'brick',
          'masonry',
          'plaster',
          'tile',
          'pearl',
          'palmLeaf',
          'hedge',
          'rock',
          'wall',
          'lodge',
          'post',
          'rail',
        ].includes(key)
      mesh.receiveShadow = detail
      group.add(mesh)
    }
    this.tiles.set(id, group)
    this.group.add(group)
  }
  stream(s: number, d = 0) {
    if (!this.loadingInfrastructure && (TOLL_STATIONS.some(ts=>Math.abs(local(s)-ts)<1150) || GAS_STATIONS.some(st=>Math.abs(local(s)-st.s)<900))) void this.loadInfrastructure()
    const center = Math.floor(s / size)
    if (this.center === center) return this.streamTerrain(s, d)
    this.upgradeTrails(s)
    this.center = center
    const { radius, trees } = preset()
    for (const id of this.tiles.keys()) if (Math.abs(id - center) > radius) this.release(id)
    for (let i = 0; i <= radius; i++)
      for (const id of i ? [center + i, center - i] : [center]) {
        const detail = i < 2,
          density = trees * (detail ? 1 : 0.55)
        if (this.tiles.get(id)?.userData.detail === detail || this.pending.has(id)) continue
        if (i === 0) this.insert(buildSection(id, true, trees))
        else {
          this.pending.add(id)
          this.worker.postMessage({ id, density, detail, version: this.version })
        }
      }
    this.streamTerrain(s, d)
  }
  update(
    v: Vehicle,
    t: number,
    dt: number,
    wet: number,
    snow: number,
    mode: number,
    next?: { s: number; d: number },
  ) {
    this.stream(v.s, v.d)
    this.flushUploads()
    const sunlight =
      clamp(Math.sin(((data.hour - 6) * Math.PI) / 12) * 2 + 0.42, 0.055, 1) * (1 - 0.42 * wet)
    this.riviera.update(v.s, t, sunlight, clamp(1 - Math.abs(data.hour - 17.8) * 0.52))
    const m = this.buildings.pool
    m.lightbox.emissiveIntensity = 0.59 + 3 * (1 - sunlight)
    m.warmGlass.emissiveIntensity = 0.05 + 1.07 * (1 - sunlight)
    if (m.palmLeaf.userData.wind) m.palmLeaf.userData.wind.value = t
    this.wet.value = wet
    this.snow.value = tunnel(v.s) ? 0 : clamp(snow * 0.8 + 0.2 * isSnow(v.s))
    this.time.value = t
    this.water.normalMap!.offset.x = t * 0.018
    this.water.normalMap!.offset.y = t * 0.005
    const lakeSpot = road(v.s - local(v.s) + (local(v.s) > 31890 ? 32000 : 0) + 650, 450)
    const lakeVisible = local(v.s) < 1300 || local(v.s) > 31890
    const planar = !!this.lakeReflector && !mobile && preset().rank >= 3 && lakeVisible
    const lake = this.lake ??= this.group.getObjectByName('lake')!
    lake.position.set(lakeSpot.x, -5, lakeSpot.z)
    lake.visible = lakeVisible && !planar
    if (this.lakeReflector) {
      this.lakeReflector.position.set(lakeSpot.x, -5.01, lakeSpot.z)
      this.lakeReflector.visible = planar
      const lu = (this.lakeReflector.material as T.ShaderMaterial).uniforms
      lu.time.value = t
      lu.light.value = sunlight
    }
    const allowed = data.traffic && preset().rank >= 1 && (mode === 0 || mode === 6 || mode === 1)
    const active = Math.min(
      this.traffic.length,
      Math.round(4 + clamp(data.density) * (mobile?7:preset().rank >= 3 ? 18 : 10)),
    )
    const lap = Math.floor(v.s / span) * span
    const lit = data.hour < 6.5 || data.hour >= 18.5 || (data.weather >= 2 && data.weather <= 4)
    const drivers = this.drivers
    drivers.length=0
    if(allowed)for(let i=0;i<active;i++)drivers.push(this.traffic[i].userData as TrafficData)
    // Place Indian Highway Toll Plaza GLB at the nearest station among all TOLL_STATIONS & animate its 6 boom barriers!
    this.obstacles.moving.length = 0
    const nearestTollStation = TOLL_STATIONS.reduce((best, s) => {
      const db = Math.abs(mod(v.s - (lap + best) + span * 0.5, span) - span * 0.5)
      const ds = Math.abs(mod(v.s - (lap + s) + span * 0.5, span) - span * 0.5)
      return ds < db ? s : best
    }, TOLL_STATION)
    const nearToll = (s: number) => Math.abs(mod(s - (lap + nearestTollStation) + span * 0.5, span) - span * 0.5)
    if (this.tollGlb) {
      const visible = nearToll(v.s) < (mobile?235:380)
      this.tollGlb.visible = visible
      this.toll.visible = false
      if (visible) {
        const tollP = road(lap + nearestTollStation)
        this.tollGlb.position.set(tollP.x, tollP.y + .011, tollP.z)
        this.tollGlb.rotation.y = Math.PI-tollP.a
        for (const arm of this.tollGlbArms) {
          const laneX=arm.laneX
          const open =
            (nearToll(v.s)<38+Math.abs(v.speed)*2.5&&Math.abs(v.d-laneX)<4.2) ||
            drivers.some(u=>allowed && nearToll(u.s)<28&&Math.abs((u.d??0)-laneX)<3.2)
          if(!open&&arm.open<.35) this.obstacles.moving.push({s:lap+nearestTollStation-Math.sign(laneX)*3.75,d:laneX,half:1.35})
          arm.open += ((open ? 1 : 0) - arm.open) * (1 - Math.exp(-dt * 12))
          const dir = arm.laneX >= 0 ? 1 : -1
          arm.node.rotation.z = arm.baseRotZ - dir * arm.open * 1.42
        }
      }
    }
    // Position Gas Station GLB instances seamlessly on their carved forecourts
    for (let i = 0; i < this.gasInstances.length; i++) {
      const st = GAS_STATIONS[i]
      const inst = this.gasInstances[i]
      const nearGas = Math.abs(mod(v.s - (lap + st.s) + span * 0.5, span) - span * 0.5) < (mobile?176:298)
      inst.visible = nearGas
      if (nearGas) {
        const gp = road(lap + st.s, st.d)
        const curb = Math.abs(st.d) < 35
        inst.position.set(gp.x, gp.y - (curb ? .047 : .036), gp.z)
        inst.rotation.z = curb ? 0 : Math.atan((road(lap+st.s,st.d+2).y-road(lap+st.s,st.d-2).y)/4)
        inst.rotation.y = -gp.a + st.yaw
      }
    }
    this.gate.visible = !!next && mode !== 5
    this.cones.visible = mode === 5
    if (next) {
      const q = road(next.s, next.d)
      this.gate.position.set(q.x, q.y + 0.06, q.z)
      this.gate.rotation.set(0, -q.a, -q.bank, 'YXZ')
    }
    const inTunnel = tunnel(v.s) && local(v.s) > 3770 && local(v.s) < 3875
    for (const [id, g] of this.tiles) {
      const mid = road((id + 0.5) * size)
      g.visible =
        (!inTunnel || Math.abs(id - this.center) <= 1) &&
        Math.hypot(v.x - mid.x, v.z - mid.z) < (mobile ? 245 : preset().rank >= 3 ? 355 : 285)
    }
    let collision = false
    this.traffic.forEach((g, i) => {
      g.visible = allowed && i < active
      if (!g.visible) return
      const u = g.userData as TrafficData
      if (
        !u.started ||
        (Math.abs(u.s - v.s) > 520 && (u.s - v.s) * u.dir > 0) ||
        Math.abs(u.s - v.s) > 950
      ) {
        spawnDriver(
          u,
          i,
          v.s,
          drivers.filter((a) => a.started),
          !u.started,
        )
        u.started = true
      }
      const braking = trafficStep(u, i, drivers, v, dt, t)
      const laneD = u.d!
      g.visible = Math.abs(u.s - v.s) < (mobile?160:275)
      if (!g.visible) return
      const p=road(u.s,laneD)
      g.position.set(p.x, p.y + (laneD < -8 ? 0.054 : 0.012), p.z)
      g.rotation.set(
        Math.atan((road(u.s + 1, laneD).y - p.y) * u.dir),
        -p.a - (u.turn ?? 0) + (u.dir < 0 ? Math.PI : 0),
        -p.bank * u.dir,
        'YXZ',
      )
      // Headlights, brake lights and blinking indicators.
      const beam = lit || tunnel(u.s)
      u.head.color.setRGB(beam ? 1.9 : 0.55, beam ? 1.72 : 0.53, beam ? 1.32 : 0.45)
      u.tail.color.setRGB(
        braking ? 2.5 : beam ? 0.95 : 0.3,
        braking ? 0.1 : 0.035,
        braking ? 0.06 : 0.022,
      )
      const bend = road(u.s + u.dir * 26).a - p.a
      const blink =
        (Math.abs(bend) > 0.26 || Math.abs(u.turn ?? 0) > 0.18) && Math.sin(t * 6.4 + i * 1.7) > 0.15
      u.ind.color.setRGB(blink ? 2.3 : 0.2, blink ? 0.86 : 0.07, 0.02)
      if (Math.abs(v.s - u.s) < 28)
        this.obstacles.moving.push({ s: u.s, d: laneD, half: u.length * 0.5 + (v.model===2?2.77:2.48) })
      if (dt && Math.abs(v.s - u.s) < u.length * 0.5 + (v.model===2?2.68:2.4) && Math.abs(v.d - laneD) < 1.93) {
        if (Math.abs(v.speed) > 1.5 || u.speed > 1.5) collision = v.collide() || collision
        u.speed = 0
      }
    })
    // Toll barrier arms lift as the player or a traffic vehicle approaches.
    this.toll.visible=!this.tollGlb && nearToll(v.s)<235
    const toll = road(lap + nearestTollStation)
    this.toll.position.set(toll.x, toll.y + 0.03, toll.z)
    this.toll.rotation.y = -toll.a
    const near = nearToll
    if(this.toll.visible)for (const arm of this.tollArms) {
      const tollOpen =
        (near(v.s) < 15 + Math.abs(v.speed) * 1.65 && v.d * arm.dir > 0) ||
        drivers.some((u) => allowed && near(u.s) < 16 && u.d! * arm.dir > 0)
      arm.open += ((tollOpen ? 1 : 0) - arm.open) * (1 - Math.exp(-dt * 9))
      arm.pivot.rotation.z = arm.dir * arm.open * 1.36
      if (!this.tollGlb && arm.open < 0.56) this.obstacles.moving.push({ s: lap + nearestTollStation, d: arm.dir * 2.46, half: 2.3 })
    }
    // Traffic signals follow the nearest village junctions.
    let slot = 0
    for (let k = 0; k < SIGNALS.length; k++) {
      const ws = lap + SIGNALS[k]
      if (Math.abs(ws - v.s) > 230) continue
      const phase = signalPhase(k, t)
      for (const side of [1, -1]) {
        const a = this.signals[slot]
        if (!a) break
        slot++
        const p = road(ws, side * (width(ws) + 1.9))
        a.group.visible = true
        a.group.position.set(p.x, p.y, p.z)
        a.group.rotation.y = -p.a + (side < 0 ? Math.PI : 0)
        a.lamps[0].color.setRGB(
          phase === 0 ? 2.6 : 0.2,
          phase === 0 ? 0.14 : 0.02,
          phase === 0 ? 0.08 : 0.02,
        )
        a.lamps[1].color.setRGB(phase === 1 ? 2.4 : 0.2, phase === 1 ? 1.15 : 0.09, 0.03)
        a.lamps[2].color.setRGB(phase === 2 ? 0.2 : 0.02, phase === 2 ? 2.2 : 0.1, 0.6)
      }
    }
    for (; slot < this.signals.length; slot++) this.signals[slot].group.visible = false
    return collision
  }
}
