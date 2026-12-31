import { branchSurface, plazaWidth } from './grading'
import { beachAccess, shoreLevel, trail, ramp, meadow, express, freeway } from './network'
import { gasForecourt, tollBulge } from './mountainNet'
import { driveAt, district, turnout, coast, river, riverEdge, strand, bayHeight, wrap, span } from './places'
import { estateHeight, clamp, road, mix, local, length, random, width } from './route'

// A single elevation function covers the valley and every overlapping switchback.
// All road sections, terrain tiles and vegetation query this same surface.
export const tileSize = 96
export const spacing = 2
const period = road(length)
const hash = (i: number, j: number) => {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function ease(t: number) {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
export function noise(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = ease(x - i),
    v = ease(z - j)
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
const bins = new Map<number, Array<ReturnType<typeof sample>>>()
function sample(s: number) {
  const a = road(s),
    b = road(s + 4),
    dx = b.x - a.x,
    dz = b.z - a.z
  const l = local(s),
    lakeside = ease((l < 2000 ? 1000 - l : l - (span - 180)) / 88),
    viaduct = ease((134 - Math.abs(l - 760)) / 46)
  const village = 1 - ease((Math.abs(l - 1520) - 96) / 53)
  return {
    ...a,
    s,
    dx,
    dz,
    inv: 1 / (dx * dx + dz * dz),
    dy: b.y - a.y,
    bankChange: b.bank - a.bank,
    lakeside,
    viaduct,
    village,
  }
}
const bin = (i: number, j: number) => i * 10000 + j
// Pre-index short centreline segments once, with overlap across the loop boundary.
for (let s = -480; s < length + 480; s += 4) {
  const p = sample(s)
  for (let i = Math.floor((p.x - 132) / 32); i <= Math.floor((p.x + 132) / 32); i++)
    for (let j = Math.floor((p.z - 132) / 32); j <= Math.floor((p.z + 132) / 32); j++) {
      const k = bin(i, j)
      if (!bins.has(k)) bins.set(k, [])
      bins.get(k)!.push(p)
    }
}
const summitOrigin=road(9500)
export function terrainHeight(worldX: number, worldZ: number, distances?: Float32Array, index = 0) {
  const lap = Math.floor(worldZ / period.z),
    x = worldX - period.x * lap,
    z = worldZ - period.z * lap
  const list = bins.get(bin(Math.floor(x / 32), Math.floor(z / 32)))
  let near = 0,
    lateralD = 0,
    elevation = 0
  let best = 128 * 128,
    deck = 0,
    heights = 0,
    weight = 0,
    rise = 0
  // Warp the low frequency relief so rock spurs don't run parallel to the road.
  const wx = worldX + 21 * noise(worldX * 0.019, worldZ * 0.019)
  const ridges = 1 - Math.abs(noise(wx * 0.023, worldZ * 0.023) * 2 - 1)
  const relief =
    0.54 * ridges + 0.31 * noise(wx * 0.068, worldZ * 0.067) + 0.15 * noise(worldX * 0.19, worldZ * 0.21)
  const floor = -31 + relief * 29
  // The straight section at the summit runs along -Z. Give the ridge
  // its own continuous landform beyond the 128 m highway search radius.
  const station=9500+summitOrigin.z-z
  const east=x-summitOrigin.x
  const ridge=east>0 && station>9190 && station<9950 ?
    ease(Math.min(station-9190,9950-station)/170)*ease((east-12)/30) : 0
  const rockShelf=ridge ? road(station).y + .315*Math.min(102,east-3)
    - Math.max(0,east-106)*.55 + (relief-.55)*2 : 0
  const outer=ridge?mix(floor,rockShelf,ridge*(1-ease((east-145)/142))):floor
  if (!list) return outer
  for (let i = 0; i < list.length; i++) {
    const p = list[i],
      u = x - p.x,
      v = z - p.z,
      r2 = u * u + v * v
    if (r2 >= 128 * 128) continue
    const t = clamp((u * p.dx + v * p.dz) * p.inv)
    const dx = u - t * p.dx,
      dz = v - t * p.dz,
      d2 = dx * dx + dz * dz
    const lateral = (v * p.dx - u * p.dz) * 0.25
    if (d2 < best) {
      best = d2
      near = p.s + 4 * t
      lateralD = lateral
      elevation = p.y + t * p.dy
      deck = p.y + t * p.dy - lateral * (p.bank + p.bankChange * t) - Math.abs(lateral) * 0.009 - 0.14
    }
    const k = (1 - r2 / 16384) / (r2 + 18),
      w = k * k
    const right = clamp(0.5 + lateral * 0.065)
    const lake = Math.max(p.viaduct, p.lakeside * right)
    const grade = mix(0.81, -0.56, right) * (1 - p.village)
    rise += w * mix(grade, -0.96, lake)
    heights += w * p.y
    weight += w
  }
  if (!weight) return outer
  const d = Math.sqrt(best)
  if (distances) distances[index] = d
  const route = wrap(near)
  // Retain the undisturbed valley as the outer boundary of every road cut.
  const toll = tollBulge(route),
    gas = lateralD < 0 ? gasForecourt(route) : 0
  const half = width(route)
  const shoulder = toll ? plazaWidth(route, toll) : gas ? half + 38 * gas : half
  const bypass = lateralD < 0 ? ramp(route) : 0
  if (bypass && lateralD < 0 && lateralD > bypass - 19) {
    if (distances) distances[index] = 0
    const bed = road(route, lateralD).y - 0.19
    const shoulderDistance = bypass - lateralD
    if (shoulderDistance <= 6.55) return bed
    return mix(bed, valley(), ease((shoulderDistance - 6.55) / 12.45))
  }
  const mt =
    d > half + 0.1 && !(lateralD < 0 && (trail(route) || district(route)))
      ? branchSurface(route, lateralD)
      : undefined
  if (mt && mt.weight > 0.001) {
    if (distances && (mt.distance < 10 || mt.plaza > 0.1)) distances[index] = 0
    const open = mt.distance > 1.5 ? 1 - ease((mt.distance - 1.5) / 5) : 1
    const shoulderY = mt.height - 0.165 + 0.12 * mt.plaza + (relief - 0.5) * (1 - open) * (1 - mt.plaza) * 0.68
    if (d < half + 2.45) return Math.min(deck, shoulderY)
    if (mt.weight > 0.999) return shoulderY
    const original = valley()
    return mix(original, shoulderY, mt.weight)
  }
  if (toll || gas) {
    if (d < shoulder + 8) {
      if (distances) distances[index] = 0
      const flat = road(route, lateralD).y - 0.145
      if (d < shoulder + 2) return flat
      return mix(flat, valley(), ease((d - shoulder - 2) / 6))
    }
  }
  return valley()
  function valley(): number {
    if (
      d < half + 1.5 &&
      !(lateralD < 0 && trail(route)) &&
      !((route > 13340 && route < 13440) || Math.abs(route - 20960) < 104)
    )
      return deck
    if (beachAccess(route) && lateralD > 5.6) {
      if (distances) distances[index] = -1
      return shoreLevel(route, lateralD, deck + 0.14) - 0.13 + 0.105 * (relief - 0.52)
    }
    const path = trail(route)
    if (path && lateralD < 0 && d < -path + 19) {
      if (distances) distances[index] = 0
      const track = road(route, lateralD).y - 0.22 + 0.09 * (relief - 0.5)
      return mix(track, deck + Math.max(0, d - 7.8) * relief * 0.75, ease((d + path - 5) / 14))
    }
    if ((express(route) || freeway(route)) && d < 9 + 7.5 * express(route) + freeway(route) * 4) return deck
    const cutRiver = 1 - ease((Math.abs(route - 13390) - 18) / 29)
    const cutSea = 1 - ease((Math.abs(route - 20960) - 54) / 48)
    if ((cutRiver || cutSea) && lateralD > -36 && lateralD < (cutRiver ? 12 : 38)) {
      if (distances) distances[index] = 0
      const soften = ease((lateralD + 36) / 17)
      return deck - (cutRiver * 5 + cutSea * 12) * ease((lateralD + 20) / 10) + (1 - soften) * 5.6 * relief
    }
    if (d <= 7.8) return deck
    if (lateralD > 0 && turnout(route) > 0) {
      const padOuter = Math.max(7.8, width(route) + 2.4) + turnout(route)
      if (d < padOuter) return deck
      if (d < padOuter + 10) {
        const slopeFall = coast(route)
          ? mix(elevation - 0.24, -0.36 + (strand(route) - d) * 0.092 + 0.15 * (relief - 0.5), ease((d - 7.8) / 7))
          : deck - (d - padOuter) * 0.42
        return mix(deck, slopeFall, ease((d - padOuter) / 10))
      }
    }
    if (route > 5550) {
      const zone = district(route)
      if (lateralD < 0 && zone && d < 125) {
        const house = d > 48 ? driveAt(route) : undefined
        if (distances && (d < 74 || house)) distances[index] = 0
        const ground = deck + bayHeight(route, lateralD)
        const hill = estateHeight(route, lateralD, ground) - 0.1 + 0.08 * (relief - 0.5)
        const edge = house ? 114 : 95
        return mix(
          hill + (house ? 0 : Math.max(0, d - 72) * relief * 0.54),
          floor,
          ease((d - edge) / (125 - edge)),
        )
      }
      if (lateralD > 0 && river(route)) {
        const edge = riverEdge(route)
        if (distances && d < edge + 28) distances[index] = 0
        const channel = (1 - ease((edge - d) / 4)) * (1 - ease((d - edge - 19) / 7))
        const cut = 1 - ease((Math.abs(route - 13390) - 18) / 29)
        const h = elevation - 0.36 - Math.min(d - 7.8, 6) * 0.15 - channel * 3.13 - cut * 4
        if (d < edge + 25) return h + 0.26 * (relief - 0.5)
        return mix(h, elevation + (d - edge - 25) * 0.45 * relief, ease((d - edge - 25) / 21))
      }
      if (lateralD > 0 && coast(route)) {
        const bayPinch = ease((Math.abs(route - 20960) - 92) / 145)
        const shore = 9 + (strand(route) - 9) * bayPinch
        if (distances) distances[index] = -1
        const padOuter = turnout(route) > 0 ? Math.max(7.8, width(route) + 2.4) + turnout(route) : 7.8
        const coastH = mix(elevation - 0.24, -0.36 + (shore - d) * 0.092 + 0.15 * (relief - 0.5), ease((d - padOuter) / 8))
        const seaCut = 1 - ease((Math.abs(route - 20960) - 102) / 88)
        return seaCut > 0 ? mix(coastH, Math.min(coastH, elevation - 0.5 - (d - 7.8) * 0.35), seaCut) : coastH
      }
      if (lateralD > 0 && Math.abs(route - 7340) < 540) {
        if (distances) distances[index] = 0
        return elevation - 0.25 - (d - 7.8) * 0.47
      }
    }

    const u = 30 * (1 - Math.exp(-(d - 7.8) / 30))
    const carving = rise / weight
    const slope = carving * (carving < 0 ? 1.1 : 0.08 + 1.68 * relief)
    const rock = (noise(worldX * 0.41, worldZ * 0.41) - 0.5) * (0.53 + u * 0.047)
    const outcrop = (relief - 0.5) * Math.min(26, 0.89 * u) * (1 - Math.abs(carving) * 0.41)
    const h = heights / weight - 0.29 + u * slope + rock + outcrop
    const open = lateralD > 0 ? meadow(route) : 0
    const field =
      deck + ease((d - 7.8) / 14) * ((relief - 0.5) * 1.06 + 0.025 * d + 0.42 * Math.sin(worldZ * 0.076))
    if (open > 0.6 && d < 37 && distances) distances[index] = 0
    const base=mix(mix(deck, h, ease((d - 7.8) / 5.8)), field, open)
    return mix(mix(base,rockShelf,ridge),outer,ease((d-67)/57))
  }
}
// Interpolate using buildTerrain's exact diagonal. Bounded cache avoids
// evaluating the expensive world noise per tyre at 120 Hz.
const gridHeights = new Map<number,number>()
function sampleGrid(x:number,z:number){
  const key=x*16777216+z
  const cached=gridHeights.get(key)
  if(cached!==undefined)return cached
  const y=Math.fround(terrainHeight(x,z))
  if(gridHeights.size>=8192)gridHeights.clear()
  gridHeights.set(key,y)
  return y
}
export function meshHeight(x:number,z:number){
  const a=Math.floor(x/spacing)*spacing,b=Math.floor(z/spacing)*spacing
  const u=(x-a)/spacing,v=(z-b)/spacing
  const right=sampleGrid(a+spacing,b),top=sampleGrid(a,b+spacing)
  return u+v<1 ? sampleGrid(a,b)*(1-u-v)+right*u+top*v :
    sampleGrid(a+spacing,b+spacing)*(u+v-1)+right*(1-v)+top*(1-u)
}
export function buildTerrain(i: number, j: number) {
  const n = tileSize / spacing,
    count = (n + 1) ** 2,
    stride = n + 3
  const positions = new Float32Array(count * 3),
    normals = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3),
    indices = new Uint16Array(n * n * 6)
  // One shared row beyond each edge makes normals continuous across tile seams.
  const heights = new Float32Array(stride * stride),
    distances = new Float32Array(stride * stride)
  const grove: number[] = [],
    rand = random(i * 98731 + j * 31 + 4383)
  for (let b = -1; b <= n + 1; b++)
    for (let a = -1; a <= n + 1; a++) {
      heights[(b + 1) * stride + a + 1] = terrainHeight(
        i * tileSize + a * spacing,
        j * tileSize + b * spacing,
        distances,
        (b + 1) * stride + a + 1,
      )
    }
  let offset = 0
  for (let b = 0; b <= n; b++)
    for (let a = 0; a <= n; a++) {
      const k = b * (n + 1) + a,
        ix = (b + 1) * stride + a + 1,
        x = i * tileSize + a * spacing,
        z = j * tileSize + b * spacing,
        y = heights[ix]
      const dx = heights[ix - 1] - heights[ix + 1],
        dz = heights[ix - stride] - heights[ix + stride],
        dy = spacing * 2
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz)
      positions.set([x, y, z], 3 * k)
      normals.set([dx * inv, dy * inv, dz * inv], 3 * k)
      const localNoise = noise(x * 0.096, z * 0.096)
      const distance = distances[ix]
      // Seed clusters on the intervening valley slopes outside the road sections.
      if (
        a < n &&
        b < n &&
        distance > 27 &&
        distance < 94 &&
        y > 13 &&
        y < 154 &&
        dy * inv > 0.58 &&
        rand() < 0.23 &&
        noise(x * 0.045, z * 0.045) + 0.44 * localNoise > 0.6
      ) {
        const height = (5 + rand() * 12) * clamp((166 - y) / 35, 0.57, 1)
        const baseMin = Math.min(y, heights[ix - 1], heights[ix + 1], heights[ix - stride], heights[ix + stride])
        grove.push(x, baseMin - 1.35, z, rand() * Math.PI, height, 0.41 + rand() * 0.29, 0.47 + rand() * 0.38)
      }
      colors.set(
        [
          noise(x * 0.036, z * 0.036),
          distance < 0 ? -1 : ease((y - 133 + (localNoise - 0.5) * 17) / 31),
          localNoise,
        ],
        3 * k,
      )
      if (a < n && b < n) {
        indices.set([k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2], offset)
        offset += 6
      }
    }
  return { i, j, positions, normals, colors, indices, grove: new Float32Array(grove) }
}
