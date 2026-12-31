import { beachAccess } from './network'
import { gasForecourt, tollBulge } from './mountainNet'
import { road, local, random, width } from './route'
import {
  driveAt,
  driveway,
  driveHalf,
  driveAngle,
  homeAt,
  turnout,
  overlooks,
  entries,
  bay,
  lane,
  district,
  coast,
  river,
  riverEdge,
  nearby,
  bearing,
  span,
} from './places'
import { terrainHeight } from './terrain'
type Prop = (kind: string, ...values: number[]) => void
// All architecture is placed in a local road frame. Boxes of the same material
// become one instanced draw per section, including balcony rails and window frames.
export function populate(start: number, end: number, detail: boolean, prop: Prop) {
  const lap = Math.floor(start / span) * span
  if (local(start) < 5500) return
  const rand = random(start * 3 + 142)
  function frame(s: number, d: number, side = 1, bend = 0, ground = false) {
    const p = road(s, d),
      a = p.a + bend + (side < 0 ? Math.PI : 0),
      c = Math.cos(a),
      sn = Math.sin(a)
    if (ground) p.y = terrainHeight(p.x, p.z)
    return (
      kind: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l: number,
      pitch = 0,
      roll = 0,
      yaw = 0,
    ) => {
      prop(kind, p.x + x * c - z * sn, p.y + y, p.z + x * sn + z * c, -a + yaw, w, h, l, pitch, roll)
    }
  }
  function lamp(s: number, d: number) {
    if ((gasForecourt(s) > 0.04 && d < 2 && d > -48) || (tollBulge(s) > 0.04 && Math.abs(d) < 26)) return
    const add = frame(s, d)
    add('iron', 0, 1.85, 0, 0.09, 4.2, 0.09)
    add('iron', 0, 3.94, 0, 0.56, 0.12, 0.56)
    add('lightbox', 0, 3.72, 0, 0.31, 0.36, 0.31)
    add('iron', 0, 3.5, 0, 0.41, 0.07, 0.41)
    add('iron', 0, 0.19, 0, 0.26, 0.76, 0.26)
  }
  function palm(s: number, d: number) {
    const at = road(s, d)
    if (terrainHeight(at.x, at.z) < 0) return
    const add = frame(s, d, 1, 0, true),
      height = 5.3 + rand() * 4
    add('palmBark', 0, height * 0.5 - 0.35, 0, 0.38, height + 0.7, 0.38)
    for (let i = 0; i < 19; i++)
      add(
        'palmLeaf',
        0,
        height,
        0,
        1 + rand() * 0.3,
        0.8 + rand() * 0.64,
        1.2 + rand() * 0.7,
        0,
        rand() * 0.96 - 0.33,
        i * 2.4,
      )
  }
  function parked(s: number, d: number) {
    const p = road(s, d)
    prop(
      'tourer',
      p.x,
      p.y + 0.06,
      p.z,
      -p.a - bearing(s),
      1,
      1,
      1,
      Math.atan((road(s + 1, d).y - road(s - 1, d).y) / 2),
      Math.atan((road(s, d + 1).y - road(s, d - 1).y) / 2),
    )
  }
  function home(s: number, front: number, side: number, index: number, secondary = false) {
    const [, , kind] = entries[index]
    const waterfront = coast(s),
      urban = Math.abs(local(s) - 15680) < 560,
      modern = urban || (!secondary && ['Mansion', 'Villa', 'Resort'].includes(kind))
    const inn = !secondary && ['Café', 'Restaurant', 'Hotel', 'Resort'].includes(kind)
    const hotel = !secondary && ['Hotel', 'Resort'].includes(kind)
    const box = frame(s, front, side, bearing(s))
    const stories = urban
        ? hotel
          ? 9
          : secondary
            ? 3 + (index % 5)
            : 4 + (index % 3)
        : hotel
          ? 4
          : modern
            ? 2
            : 1 + (index % 2),
      depth = modern ? 12 : 8 + rand() * 3,
      L = hotel ? 22 : modern ? 17 : 9 + rand() * 4
    const cladding = modern
      ? 'pearl'
      : waterfront
        ? 'plaster'
        : ['timber', 'brick', 'masonry', 'plaster'][index % 4]
    const H = stories * 3.15 + 0.22
    // Raised stone terrace follows the facade and meets the parking apron.
    const terrace = secondary ? 2.15 : 5.64
    box('pavers', terrace * 0.48, -0.61, 0, terrace, 1.31, L + 1.27)
    box('masonry', terrace - 0.14, -0.67, 0, 0.31, 1.27, L + 1.49)
    box('masonry', -depth * 0.5, -0.65, 0, depth, 2.2, L + 0.15)
    box(cladding, -depth * 0.5, H * 0.5 + 0.24, 0, depth, H, L)
    if (!modern && !waterfront && stories > 1)
      box('timber', -depth * 0.5, H - 1.18, 0, depth + 0.12, 2.94, L + 0.12)
    if (modern) {
      box('pearl', -depth * 0.5 + 0.4, H + 0.36, 0, depth + 2.1, 0.48, L + 0.97)
      box('plaster', -depth * 0.69, H + 1.1, -2, depth * 0.62, 1.33, L * 0.4)
    } else {
      const rise = L * 0.16
      for (const dir of [-1, 1]) {
        box(
          'tile',
          -depth * 0.5,
          H + 0.32 + rise * 0.5,
          dir * L * 0.25,
          depth + 1.6,
          0.29,
          L * 0.56 + 0.9,
          dir * 0.31,
        )
        for (let j = 0; j < 8; j++) {
          const dy = (rise * (j + 0.5)) / 8
          box(
            'timber',
            -depth * 0.5,
            H + 0.23 + dy,
            dir * (L * 0.25) * (1 - dy / rise),
            depth + 0.06,
            rise / 8 + 0.08,
            L * 0.5 * (1 - dy / rise) + 0.1,
          )
        }
      }
      box('brick', -depth * 0.65, H + 1.1, L * 0.21, 0.8, 3.4, 0.78)
      box('iron', -depth * 0.65, H + 2.82, L * 0.21, 1.02, 0.18, 0.99)
    }
    if (urban) {
      for (let f = 1; f <= stories; f++) {
        box(f % 3 ? 'trim' : 'iron', 0.21, f * 3.15 + 0.23, 0, 0.87, 0.28, L + 0.63)
        for (const dir of [-1, 1])
          box('iron', -depth / 2, f * 3.15 + 0.23, dir * (L / 2 + 0.18), depth, 0.21, 0.47)
      }
      for (const dir of [-1, 1]) {
        box('masonry', 0.18, H * 0.5, dir * (L * 0.5 - 0.18), 0.83, H + 0.54, 0.61)
        box('iron', -depth * 0.4, H + 0.84, dir * L * 0.31, depth * 0.32, 0.98, 2.4)
      }
      if (!secondary) {
        box('lacquer', 1.85, 3.22, 0, 3.9, 0.26, L + 0.21)
        box('lightbox', 3.78, 3.14, 0, 0.08, 0.13, L + 0.2)
        if (kind === 'Service')
          for (const z of [-5.2, 5.2]) {
            box('iron', 0.49, 1.48, z, 0.46, 3.02, 4.22)
            for (let i = 0; i < 12; i++)
              box(i === 9 ? 'pane' : 'trim', 0.76, 0.18 + i * 0.24, z, 0.08, 0.205, 3.94)
          }
      }
    }
    const columns = Math.floor(L / 3)
    for (let floor = 0; floor < stories; floor++) {
      for (let j = 0; j < columns; j++) {
        const z = L * ((j + 0.5) / columns - 0.5),
          y = floor * 3.15 + 1.86
        const door = !floor && j === Math.floor(columns / 2)
        const w = modern || (!floor && inn) ? L / columns - 0.24 : 1.59
        box('iron', 0.085, y - (door ? 0.38 : 0), z, 0.19, door ? 2.52 : modern ? 2.64 : 1.78, w + 0.14)
        box(
          door ? 'timber' : rand() > 0.37 ? 'pane' : 'warmGlass',
          0.2,
          y - (door ? 0.38 : 0),
          z,
          0.06,
          door ? 2.4 : modern ? 2.48 : 1.63,
          w,
        )
        if (detail) {
          if (door) {
            box('lightbox', 0.252, 2.18, z, 0.04, 0.43, w * 0.66)
            box('brass', 0.27, 1.43, z + 0.49, 0.07, 0.24, 0.09)
          } else {
            box('trim', 0.25, y, z, 0.09, 1.72, 0.067)
            box('trim', 0.25, y + 0.18, z, 0.09, 0.074, w)
            box('masonry', 0.22, y - 0.94, z, 0.42, 0.14, w + 0.26)
            if (!modern && floor > 0)
              for (const m of [-1, 1]) box('shutter', 0.2, y, z + m * (w * 0.5 + 0.31), 0.12, 1.85, 0.42)
          }
        }
      }
      for (const dir of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const x = (-depth * (i + 0.5)) / 3,
            y = 1.86 + floor * 3.15,
            z = dir * (L * 0.5 + 0.09)
          box('iron', x, y, z, 1.57, 1.82, 0.18)
          box('pane', x, y, z + 0.11 * dir, 1.4, 1.63, 0.06)
          if (detail) {
            box('trim', x, y + 0.31, z + 0.17 * dir, 1.49, 0.064, 0.072)
            box('masonry', x, y - 0.94, z + 0.16 * dir, 1.84, 0.17, 0.49)
            if (!modern)
              for (const edge of [-1, 1])
                box(
                  index % 3 ? 'shutter' : 'timber',
                  x + edge * 1.03,
                  y,
                  z + 0.14 * dir,
                  0.39,
                  1.78,
                  0.095,
                )
            if (i === 1 && !modern) {
              box('timber', x, y - 0.68, z + 0.36 * dir, 1.48, 0.29, 0.34)
              for (let n = -2; n < 3; n++) {
                box('hedge', x + 0.28 * n, y - 0.43, z + 0.35 * dir, 0.37, 0.34, 0.4)
                box(index % 2 ? 'red' : 'linen', x + 0.28 * n, y - 0.31, z + 0.53 * dir, 0.14, 0.11, 0.14)
              }
            }
          }
          if (detail) box('trim', x, y, z + 0.16 * dir, 0.064, 1.68, 0.07)
        }
      if (floor > 0 && (!urban || floor % 3 === 1)) {
        const y = floor * 3.15 + 0.18
        box(modern ? 'pearl' : 'timber', 0.85, y, 0, 2, 0.22, L + 0.33)
        box('iron', 1.82, y + 0.98, 0, 0.1, 0.09, L + 0.24)
        if (modern) box('pane', 1.8, y + 0.54, 0, 0.09, 0.8, L)
        else if (detail)
          for (let k = 0; k < L; k += 0.34) box('timber', 1.79, y + 0.52, k - L * 0.5, 0.085, 0.94, 0.094)
        else box('timber', 1.8, y + 0.54, 0, 0.1, 0.79, L)
      }
    }
    for (let j = 0; j < 3; j++) box('masonry', 0.45 + 0.28 * j, 0.23 - 0.09 * j, 0.1, 0.52, 0.25, 2.67)
    if (!secondary) {
      box('sign' + index, inn ? 3.08 : 0.38, inn ? 2.72 : 2.96, 0, 0.15, 0.87, Math.min(L - 0.5, 6.55))
      box('lightbox', 0.29, 2.48, 1.62, 0.28, 0.38, 0.22)
      if (inn) {
        for (let i = 0; i < 12; i++)
          box(i % 2 ? 'linen' : 'awning', 1.59, 2.64, (i - 5.5) * 0.67, 2.98, 0.095, 0.675, 0, -0.21)
        for (const z of [-4, 4]) {
          box('timber', 2.8, 0.91, z, 1.26, 0.11, 1.46)
          box('iron', 2.8, 0.44, z, 0.15, 0.92, 0.16)
          for (const dir of [-1, 1]) {
            box('awning', 2.8, 0.52, z + dir * 1.06, 0.68, 0.11, 0.66)
            box('iron', 2.8, 0.26, z + dir * 1.06, 0.12, 0.56, 0.16)
            box('timber', 2.8, 0.82, z + dir * 1.38, 0.62, 0.67, 0.08)
          }
        }
      }
      for (const z of [-1, 1]) {
        box('masonry', 2.36, -0.37, z * (L * 0.5 + 1.3), 4.95, 1.96, 0.47)
        for (let n = 0; n < 6; n++)
          box('hedge', 0.36 + n * 0.81, 0.94, z * (L * 0.5 + 1.3), 1.18, 0.79 + rand() * 0.4, 1.16)
        for (let k = 0; k < 6; k++)
          box('timber', 0.61 + k * 0.78, 0.96, z * (L * 0.5 + 1.68), 0.118, 1.68, 0.12)
        box('timber', 2.6, 1.19, z * (L * 0.5 + 1.68), 4.78, 0.13, 0.095)
      }
    }
  }
  for (let index = 0; index < entries.length; index++) {
    const [station, , kind] = entries[index],
      s = station + lap
    if (s < start || s >= end) continue
    const h = homeAt(s)
    if (h) {
      home(s, h.top - 13, 1, index)
      // Low walls frame the landing while keeping the valley side open.
      const court = frame(s, h.top)
      for (const dir of [-1, 1]) {
        lamp(s + dir * 9, h.top - 9.1)
        court('masonry', 7.29, 0.14, dir * 6.6, 0.6, 0.94, 5.1)
        court('hedge', 7.32, 0.78, dir * 6.6, 0.92, 0.77, 4.85)
        for (const k of [4.3, 9]) court('masonry', 7.29, 0.46, dir * k, 0.71, 1.46, 0.73)
      }
      continue
    }
    const c = lane(s),
      front = c - 17
    const site = frame(s, front, 1, bearing(s))
    if (['Park', 'Beach', 'Viewpoint', 'Square'].includes(kind)) {
      site('pavers', -2, -0.41, 0, 13, 1.1, 18)
      site('sign' + index, 1.2, 2.52, 0, 0.16, 0.84, 6.2)
      for (const z of [-4, 4]) {
        site('timber', 0, 0.64, z, 0.76, 0.16, 3.35)
        site('timber', -0.39, 1, z, 0.1, 0.73, 3.35)
        for (const i of [-1, 1]) site('iron', 0, 0.32, z + i, 0.32, 0.61, 0.1)
        site('iron', 1.19, 1.17, z * 0.56, 0.1, 2.52, 0.1)
        site('hedge', -5, 1.46, z * 1.45, 3.4, 3.54, 3.36)
      }
    } else if (kind === 'Petrol') {
      // The two valley stations use the supplied forecourt model.
      if(local(s)===11480||local(s)===17300){
        site('pavers',0,-.33,0,19,.6,21)
        site('sign'+index,8,3.22,0,.14,1.04,5.8)
        continue
      }
      site('pearl', 0, 4.2, 0, 10, 0.66, 19)
      site('sign' + index, 5.04, 4.22, 0, 0.2, 0.87, 6)
      for (const z of [-5, 0, 5]) {
        site('iron', -1, 2, z, 0.33, 4, 0.34)
        site('red', 1.4, 0.73, z, 0.92, 1.67, 0.84)
        site('pane', 1.88, 1.07, z, 0.08, 0.47, 0.63)
        site('lightbox', 2, 3.84, z, 2, 0.1, 1.3)
      }
    } else home(s, front, 1, index)
    lamp(s - 10, c - 11.7)
    const sign = frame(s + 5, c - 10.96)
    sign('iron', 0, 1.18, 0, 0.085, 2.54, 0.085)
    sign('parking', 0, 2.23, 0, 0.82, 0.86, 0.08)
    const stop = frame(s + 3.15, bay(s + 3.15), 1, bearing(s))
    stop('rubber', 0, 0.14, 0, 1.9, 0.19, 0.22)
    if (index % 3 !== 1) parked(s + 8.8, bay(s + 8.8))
  }
  // Keep the gate and edging keyed to metres along the road across chunk seams.
  for (let j = start; j < end; j++) {
    const h = driveAt(j)
    if (!h) continue
    const u = local(j),
      away = Math.abs(u - h.s)
    const d = driveway(j, h),
      offset = lane(j) - d
    if (away < 14 || offset < 8) continue
    const fromGate = Math.min(u - h.entry, h.exit - u)
    const add = frame(j, d, 1, driveAngle(j, h))
    if (fromGate === 23) {
      for (const side of [-1, 1]) {
        const k = side * 3.44
        add('masonry', k, 0.65, 0, 0.72, 2.75, 0.72)
        add('trim', k, 2.08, 0, 0.86, 0.15, 0.86)
        add('lightbox', k, 2.42, 0, 0.39, 0.52, 0.39)
        add('iron', k, 2.73, 0, 0.55, 0.09, 0.55)
      }
      add('sign' + h.index, -5.58, 1.18, 0, 0.15, 0.67, 3.91, 0, 0, Math.PI / 2)
      add('timber', -7.37, 0.32, 0, 0.15, 1.91, 0.15)
    }
    if (j % 3 === 0 && detail && away > 21) {
      for (const side of [-1, 1]) {
        const x = d + side * (driveHalf(j, h) + 0.51)
        const post = frame(j, x)
        post('masonry', 0, 0.03, 0, 0.33, 1.08, 0.33)
        if (j % 9 === 0) post('lightbox', 0, 0.57, 0, 0.23, 0.12, 0.23)
      }
    }
    if (j % 8 === 0 && away > 27 && offset > 19) {
      const treeD = (d + lane(j)) * 0.5
      const p = road(j, treeD),
        height = 4 + rand() * 5
      if (coast(j)) palm(j, treeD)
      else {
        const gy = Math.min(p.y, terrainHeight(p.x + 1.2, p.z), terrainHeight(p.x - 1.2, p.z), terrainHeight(p.x, p.z + 1.2), terrainHeight(p.x, p.z - 1.2))
        prop('tree', p.x, gy - 0.78, p.z, rand() * 3, height * 0.5, height, 1, 0.79)
      }
    }
  }
  for (let j = start; j < end; j += 16) {
    if (district(j) && lane(j) < -27 && gasForecourt(j) < 0.05 && tollBulge(j) < 0.05) {
      const s = j + 3,
        c = lane(s)
      for (let i = 0; i < (detail ? 26 : 9); i++) {
        const a = j + rand() * 16,
          offset = lane(a),
          edge = nearby(a) ? 12.3 : 4.1
        const d =
          i < 4
            ? -69 - rand() * 12
            : i < 7
              ? -10 - rand() * 3
              : offset + (i % 2 ? -edge : 3.4) + (rand() - 0.5) * 1.1
        if ((d < offset && driveAt(a)) || (Math.abs(local(a) - 15680) < 560 && d > -30)) continue
        const p = road(a, d),
          y = terrainHeight(p.x, p.z)
        if (i < 7) {
          if (coast(a)) {
            if (i % 3 === 1) palm(a, d)
            continue
          }
          const h = 5 + rand() * (i < 4 ? 16 : 8)
          const gy = Math.min(y, terrainHeight(p.x + 1.2, p.z), terrainHeight(p.x - 1.2, p.z), terrainHeight(p.x, p.z + 1.2), terrainHeight(p.x, p.z - 1.2))
          prop('tree', p.x, gy - 0.85, p.z, rand() * 3, h * 0.56, h, 1, 0.59 + rand() * 0.33)
        } else {
          const k = 0.3 + rand() * 0.64
          prop('verge', p.x, y - 0.06, p.z, rand() * 6, k * 1.4, k, k * 1.4)
        }
      }
      if (j % 48 === 0) lamp(s, c + 4.3)
      if (j % 64 !== 0 && Math.abs(c) > 34) {
        for (let x = 0; x < 16; x += 2) {
          const a = j + x,
            d = lane(a) + 5.5,
            post = frame(a, d, 1, bearing(a))
          post('timber', 0, 0.26, 0, 0.14, 1.56, 0.15)
          for (const h of [0.37, 0.88]) post('timber', 0, h, 0, 0.112, 0.11, 2.19)
          if (rand() < 0.23) post('hedge', 1.11, 0.33, 0, 1.43, 1.5, 1.33)
        }
      }
      if (j % 32 === 0 && !nearby(s, 32) && !driveAt(s) && !driveAt(s - 12) && !driveAt(s + 12))
        home(s, c - 7.6, 1, Math.floor(local(s) / 32) % entries.length, true)
      if (j % 48 === 0 && Math.abs(c) > 36 && j % 144 !== 0 && Math.abs(local(j) - 15680) > 560)
        home(s + 6, lane(s + 6) + 12, -1, Math.floor(local(s) / 48) % entries.length, true)
    }
    if (overlooks.some(([u]) => local(j) === u)) {
      const edge = width(j) + 7.45,
        add = frame(j, edge)
      // Solid stone retaining embankment beneath every cliffside overlook parking bay so edges never float.
      for (const sOff of [-22, -11, 0, 11, 22]) {
        const wp = road(j + sOff, width(j + sOff) + 6.2)
        prop('masonry', wp.x, wp.y - 4.48, wp.z, -wp.a, 4.8, 8.4, 12.2)
      }
      lamp(j - 11, edge)
      add('iron', 0, 1.29, 0, 0.085, 2.86, 0.085)
      add('parking', 0, 2.47, 0, 0.88, 0.88, 0.15)
      for (const dz of [-11, -3.6, 3.6, 11]) add('stripe', -3.28, 0.087, dz, 3.29, 0.03, 0.12)
      for (const dz of [-8, 8]) {
        add('timber', 0, 0.58, dz, 0.66, 0.15, 2.31)
        add('timber', -0.3, 0.93, dz, 0.12, 0.6, 2.31)
        for (const side of [-1, 1]) add('iron', 0, 0.31, dz + side * 0.84, 0.35, 0.62, 0.11)
      }
    }
    if (coast(j)) {
      if (
        j % 32 === 0 &&
        !beachAccess(j) &&
        !turnout(j) &&
        tollBulge(j) < 0.01 &&
        tollBulge(j + 16) < 0.01 &&
        gasForecourt(j) < 0.01 &&
        gasForecourt(j + 16) < 0.01 &&
        Math.abs(local(j) - 20960) > 130
      )
        palm(j + rand() * 14, 8.4 + rand() * 4)
      if (Math.abs(local(j) - 19680) < 176 && j % 32 === 0) {
        const p = frame(j, 18, 1, 0, true)
        p('iron', 0, 1.3, 0, 0.075, 3, 0.075)
        p('parasol', 0, 2.43, 0, 3.6, 0.84, 3.6)
        p('linen', 1.83, 0.52, 0, 0.66, 0.15, 0.74, 0, 0.68)
        p('linen', 1, 0.29, 0, 1.92, 0.22, 0.74)
      }
    }
    if (river(j) && !turnout(j) && Math.abs(local(j) - 13360) > 89) {
      for (let k = 0; k < 4; k++) {
        const s = j + rand() * 15,
          d = riverEdge(s) - 1 + rand() * 2
        const p = road(s, d),
          w = 0.38 + rand() * 1.28
        prop('rock', p.x, p.y - 2.34, p.z, rand() * 6, w, w * 0.77, w)
      }
      if (j % 96 === 0) lamp(j, -width(j) - 1.2)
    }
  }
}
