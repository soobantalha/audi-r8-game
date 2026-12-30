import * as T from 'three'
import { random } from './route'
import { tex } from './car'
import { leafGlow } from './fx'

// Small firs occupy the verge. Each branch has its own attachment point,
// droop, azimuth and twig cluster on the Poly Haven foliage atlas.
export function foliage(wind: { value: number }, snow: { value: number }) {
  const rand = random(2531)
  const map = tex.load('./twigs.webp'),
    bark = tex.load('./bark.webp')
  map.colorSpace = bark.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const spruce = new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: 0.2, color: '#d5ddca' })
  const trunk = new T.MeshLambertMaterial({ map: bark, color: '#afa295' })
  const verge = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  for (const mat of [spruce, verge]) {
    mat.onBeforeCompile = (s) => {
      s.uniforms.windTime = wind
      s.uniforms.snowCover = snow
      s.vertexShader =
        'uniform float windTime;varying float tip;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       tip=position.y;
       transformed.x+=sin(instanceMatrix[3].z+windTime*2.4+tip)*tip*tip*.047;
       transformed.z+=sin(instanceMatrix[3].x+windTime*1.74)*tip*.024;
     `,
        )
      s.fragmentShader =
        'uniform float snowCover;varying float tip;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
       #include <color_fragment>
       diffuseColor.rgb+=vec3(.028,.044,.027)*(.68+tip);
       diffuseColor.rgb*=mix(.5,1.,smoothstep(0.,.3,tip));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.73,.84),smoothstep(.1,.86,snowCover)*tip);
     `,
        )
      leafGlow(s)
    }
  }
  const branches = new T.BufferGeometry(),
    blades = new T.BufferGeometry()
  let pts: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  const clusters = [
    [0.31, 0.29, 0.15, 0.275],
    [0.81, 0.345, 0.283, 0.34],
    [0.48, 0.775, 0.33, 0.38],
    [0.79, 0.825, 0.308, 0.35],
  ]
  for (let i = 0; i < 145; i++) {
    const t = i / 145,
      h = 0.16 + 0.804 * t,
      angle = i * 2.4 + rand() * 0.41,
      cs = Math.cos(angle),
      sn = Math.sin(angle)
    const radius = (0.071 + 0.23 * (1 - t)) * (0.76 + rand() * 0.39)
    const dy = radius * (0.89 * t - 0.38 + rand() * 0.18)
    const [u, v, w, l] = clusters[i % 4]
    const k = pts.length / 3
    for (const f of [0, 1])
      for (const side of [-1, 1]) {
        const r = f * radius,
          d = side * radius * (0.38 + 0.13 * f)
        pts.push(cs * r + sn * d, h + dy * f + side * radius * 0.13, sn * r - cs * d)
        uv.push(u + 0.5 * side * w, 1 - v + l * f)
      }
    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
  }
  branches.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  branches.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  branches.setIndex(idx)
  branches.computeVertexNormals()
  const colors: number[] = []
  pts = []
  idx = []
  for (let i = 0; i < 24; i++) {
    const x = (rand() - 0.5) * 1.15,
      z = (rand() - 0.5) * 1.15,
      h = 0.26 + rand() * 0.54
    const a = rand() * Math.PI * 2,
      dx = Math.cos(a) * 0.037,
      dz = Math.sin(a) * 0.037
    const k = pts.length / 3
    pts.push(x - dx, -0.19, z - dz, x + dx, -0.19, z + dz, x + dz * 5, h, z - dx * 5)
    colors.push(0.044, 0.06, 0.018, 0.055, 0.07, 0.014, 0.22 + rand() * 0.19, 0.28 + rand() * 0.16, 0.07)
    idx.push(k, k + 1, k + 2)
  }
  blades.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  blades.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  blades.setIndex(idx)
  blades.computeVertexNormals()
  return {
    materials: { spruce, trunk, verge },
    geometry: {
      spruce: branches,
      trunk: new T.CylinderGeometry(0.004, 0.023, 1.04, 6).translate(0, 0.46, 0),
      verge: blades,
    } as Record<string, T.BufferGeometry>,
  }
}
