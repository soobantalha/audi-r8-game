import type { Object3D } from 'three'
import { beaches, sandRoute, tracks, trail, junction, ramp } from './network'
import { fuelAisle, branchOffset, queryMountainSD, GAS_STATIONS, TOLL_STATIONS, MOUNTAIN_BRANCHES, MOUNTAIN_POIS, sampleBranchSD } from './mountainNet'
import { road, length, locations, clamp, spur, width } from './route'
import {
  activeHome,
  homeAt,
  residences,
  driveway,
  overlooks,
  districts,
  lane,
  bay,
  onLane,
  entries,
  district,
  wrap,
} from './places'
import { data } from './state'
import { Vehicle } from './vehicle'
const poiTone = (kind: string) => {
  if (kind === 'Petrol') return '#5ec8ff'
  if (kind === 'Toll') return '#b58cff'
  if (['Café', 'Restaurant', 'Hotel', 'Resort'].includes(kind)) return '#7dd3fc'
  if (['Viewpoint', 'Beach', 'Park', 'Square', 'Lake', 'Waterfall'].includes(kind)) return '#6fd0e6'
  if (['Chalet', 'House', 'Cottage', 'Villa', 'Mansion', 'Cabin'].includes(kind)) return '#c8d4e2'
  return '#9db2c7'
}
const poiMark = (kind: string) =>
  kind === 'Petrol'
    ? 'F'
    : ['Café', 'Restaurant'].includes(kind)
      ? 'R'
      : ['Hotel', 'Resort'].includes(kind)
        ? 'H'
        : ['Viewpoint', 'Beach'].includes(kind)
          ? '★'
          : kind === 'Toll'
            ? '€'
            : ''
export class Atlas {
  houses: { x: number; y: number; index: number; s: number }[] = []
  zoom = 1
  dx = 0
  dy = 0
  waypoint: number | null = null
  site = -1
  sideRoad = false
  focus: number | null = null
  mountain=''
  markers:{x:number;y:number;s:number;track:string}[]=[]
  points: { x: number; y: number; s: number; side: boolean; branch?: 'ramp' | 'trail' | 'sand' }[] = []
  branch?: 'ramp' | 'trail' | 'sand'
  scenic = false
  choose(s: number, site = -1, side = false) {
    const match=MOUNTAIN_POIS.find(p=>Math.abs(wrap(s)-p.s)<.1)
    this.mountain=match?queryMountainSD(match.s,match.d)?.id??'':GAS_STATIONS.some(st=>st.s===wrap(s))?'fuel':''
    if(this.mountain)side=false
    this.branch = undefined
    this.scenic = false
    this.site = site
    this.sideRoad = site >= 0 || side
    this.waypoint = s
    this.focus = s
    this.dx = this.dy = 0
    this.zoom = site < 0 ? 12 : 42
  }
  clear() {
    this.mountain=''
    this.branch = undefined
    this.scenic = false
    this.waypoint = null
    this.site = -1
    this.sideRoad = false
  }
  get home() {
    return this.site >= 0 && this.waypoint !== null ? homeAt(this.waypoint) : undefined
  }
  targetD(s: number) {
    if(this.mountain==='fuel' && this.waypoint!==null){
      const station=GAS_STATIONS.find(st=>st.s===wrap(this.waypoint!))
      if (!station) return 0
      const access=Math.abs(station.d)<35 ? 0 : lane(s)
      return access+(fuelAisle(station.d)-access)*clamp((48-Math.abs(wrap(s)-station.s))/33)
    }
    if(this.mountain)return branchOffset(this.mountain,s)
    if (this.branch === 'sand') return sandRoute(s)
    if (this.branch === 'ramp') return ramp(s)
    if (this.branch === 'trail') return trail(s)
    if (this.scenic && sandRoute(s)) return sandRoute(s)
    if (this.scenic && (ramp(s) || trail(s) || spur(s))) return ramp(s) || trail(s) || spur(s)
    if (!this.sideRoad || this.waypoint === null || district(s) !== district(this.waypoint)) return 0
    const h = this.home
    if (h && wrap(s) >= h.entry && wrap(s) <= h.exit) return driveway(s, h)
    return this.site < 0
      ? lane(s)
      : lane(s) + (bay(s) - lane(s)) * clamp((21 - Math.abs(s - this.waypoint)) / 17)
  }
  hasAlternative(v: Vehicle) {
    if (this.waypoint === null || this.branch || this.mountain) return false
    const base = v.s - wrap(v.s),
      a = Math.min(v.s, this.waypoint) - base,
      b = Math.max(v.s, this.waypoint) - base
    return [[480, 912], [junction - 448, junction + 448], ...tracks, ...beaches].some(
      ([l, r]) => a < l && b > r,
    )
  }
  remaining(v: Vehicle) {
    const dest = this.waypoint
    if (dest === null) return 0
    const exit = this.junction(v)
    const delta = dest - v.s
    let total = 0
    const n = Math.min(128, Math.max(1, Math.ceil(Math.abs(delta) / 5)))
    let prev = { x: v.x, y: v.y, z: v.z }
    if (exit !== null) return Math.abs(exit - v.s) + Math.abs(dest - exit)
    const drive = activeHome(v.s, v.d)
    for (let i = 1; i <= n; i++) {
      const s = v.s + (delta * i) / n
      const d =
        this.targetD(s) ||
        (drive && wrap(s) > drive.entry && wrap(s) < drive.exit
          ? driveway(s, drive)
          : district(v.s) && district(s) === district(v.s) && onLane(v.s, v.d)
            ? lane(s)
            : 0)
      const p = road(s, d)
      total += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)
      prev = p
    }
    return total
  }
  // Drivers on opposite branches must go through one of the two junctions.
  junction(v: Vehicle) {
    const goal = this.waypoint,
      zone = district(v.s)
    if (goal === null || !zone || zone !== district(goal) || Math.abs(goal - v.s) > 1140) return null
    const base = v.s - wrap(v.s)
    const village = onLane(v.s, v.d)
    if (lane(v.s) < -7 && lane(goal) < -7 && village !== this.sideRoad) {
      const mid = base + zone[0]
      return mid + ((v.s + goal) * 0.5 < mid ? -528 : 528)
    }
    const home = this.home
    if (
      home &&
      village &&
      !activeHome(v.s, v.d) &&
      wrap(v.s) > home.entry + 12 &&
      wrap(v.s) < home.exit - 12
    ) {
      return base + (wrap(v.s) < home.s ? home.entry : home.exit)
    }
    return null
  }
  guidance(v: Vehicle) {
    const goal = this.waypoint
    if (goal === null) return ''
    const delta = goal - v.s,
      u = wrap(v.s)
    const distance = this.remaining(v)
    const forward = Math.cos(v.heading - road(v.s).a) > 0
    const way = delta < 0 ? -1 : 1
    const exit = this.junction(v)
    if (exit !== null)
      return (
        (exit > v.s === forward ? '↑ ' : '↶ ') + 'Junction · ' + Math.round(Math.abs(exit - v.s)) + ' m'
      )
    let hint = forward === delta > 0 ? '↑' : '↶'
    if (this.sideRoad && distance > 23 && !onLane(v.s, v.d)) {
      const target = district(goal)
      if (target && Math.abs(target[0] - u) < 710) hint = way === 1 ? '↖' : '↗'
    }
    if (this.home && onLane(v.s, v.d) && !activeHome(v.s, v.d) && distance < 124)
      hint = way === 1 ? '↖' : '↗'
    if (this.scenic || this.branch || this.mountain) {
      const next = this.targetD(v.s + way * 55)
      if (Math.abs(next) > 5 && Math.abs(v.d) < 5) hint = next * way < 0 ? '↖' : '↗'
    }
    const name =
      this.site < 0
        ? (MOUNTAIN_POIS.find(p=>Math.abs(p.s-wrap(goal))<.1)?.name ?? GAS_STATIONS.find(p=>p.s===wrap(goal))?.name ?? locations.find((l) => Math.abs(l[0] - wrap(goal)) < 0.1)?.[1] ?? 'Pin')
        : entries[this.site][1]
    return (
      hint +
      ' ' +
      name +
      ' · ' +
      (distance > 1000 ? (distance / 1000).toFixed(1) + ' km' : Math.ceil(distance) + ' m')
    )
  }
  reset() {
    this.focus = null
    this.dx = 0
    this.dy = 0
    this.zoom = 1.6
  }
  draw(canvas: HTMLCanvasElement, v: Vehicle, mini: boolean, check?: number, traffic: Object3D[] = []) {
    const c = canvas.getContext('2d')!,
      w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const ratio=mini?1.35:2
    const widthPx=Math.round(w*ratio),heightPx=Math.round(h*ratio)
    if(canvas.width!==widthPx||canvas.height!==heightPx){canvas.width=widthPx; canvas.height=heightPx}
    c.setTransform(ratio,0,0,ratio,0,0)
    c.clearRect(0,0,w,h)
    c.fillStyle = mini ? '#0b1116d6' : '#0b1116'
    c.fillRect(0, 0, w, h)
    const base = length * Math.floor(v.s / length),
      a = mini ? v.heading : 0,
      mid = mini ? v : road(this.focus ?? base + length / 2)
    const k = mini ? w / 230 : Math.min(h / 26000, w / 6400) * this.zoom
    if (!mini) {
      // Rich luxury alpine-relief GPS backdrop with soft layered elevation contours & vignette
      const grad = c.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.48, Math.max(w, h) * 0.78)
      grad.addColorStop(0, '#1e312b')
      grad.addColorStop(0.45, '#132024')
      grad.addColorStop(1, '#090e13')
      c.fillStyle = grad
      c.fillRect(0, 0, w, h)
      c.save()
      c.strokeStyle = 'rgba(94, 200, 255,0.055)'
      c.lineWidth = 1
      for (let r = 64; r < Math.max(w, h) * 1.1; r += 64) {
        c.beginPath()
        c.ellipse(w * 0.5 + (this.dx % 96) * 0.22, h * 0.48 + (this.dy % 96) * 0.22, r * 1.18, r * 0.74, 0.22, 0, Math.PI * 2)
        c.stroke()
      }
      c.strokeStyle = 'rgba(130,190,210,0.04)'
      for (let r = 96; r < Math.max(w, h); r += 110) {
        c.beginPath()
        c.ellipse(w * 0.28 + (this.dx % 96) * 0.14, h * 0.34 + (this.dy % 96) * 0.14, r * 0.9, r * 0.65, -0.35, 0, Math.PI * 2)
        c.stroke()
      }
      c.restore()
    }
    const project = (s: number, d = 0) => {
      const p = road(s, d),
        x = p.x - mid.x,
        z = p.z - mid.z
      return {
        x: w / 2 + (x * Math.cos(a) + z * Math.sin(a)) * k + (mini ? 0 : this.dx),
        y: h * (mini ? 0.64 : 0.52) + (z * Math.cos(a) - x * Math.sin(a)) * k + (mini ? 0 : this.dy),
        s,
        side: d < -1,
      }
    }
    if (!mini) {
      c.lineWidth = 0.8
      c.strokeStyle = '#253239'
      for (let x = this.dx % 42; x < w; x += 42) {
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x, h)
        c.stroke()
      }
      for (let y = this.dy % 42; y < h; y += 42) {
        c.beginPath()
        c.moveTo(0, y)
        c.lineTo(w, y)
        c.stroke()
      }
      this.points = []
      this.houses = []
      this.markers=[]
    }
    const path = (
      start: number,
      end: number,
      color: string,
      size: number,
      offset: (s: number) => number = () => 0,
    ) => {
      c.strokeStyle = color
      c.lineWidth = size
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.beginPath()
      for (let s = start; s <= end; s += mini || this.zoom > 18 ? 3 : 10) {
        const p = project(s, offset(s))
        if (!mini) {
          if (offset === sandRoute) this.points.push({ ...p, side: false, branch: 'sand' })
          else if (offset === trail || offset === ramp)
            this.points.push({ ...p, side: false, branch: offset === trail ? 'trail' : 'ramp' })
          else if (color === '#e3ebee' || offset === lane) this.points.push(p)
        }
        c.lineTo(p.x, p.y)
      }
      c.stroke()
    }
    if (!mini) {
      path(base + 10080, base + 16320, '#307b91', Math.max(3, 22 * k), () => 23)
      path(base + 18400, base + 26400, '#275a72', Math.max(5, 116 * k), () => 89)
    }
    for (const [a, b] of beaches)
      if (!mini || Math.abs(wrap(v.s) - (a + b) / 2) < 610)
        path(base + a, base + b, '#b8d7eb', mini ? 3.7 : 2.7, sandRoute)
    // Draw all mountain off-road, gravel, mud, rock, and village roads from mountainNet!
    for (const br of MOUNTAIN_BRANCHES) {
      if(mini && (wrap(v.s)<br.anchorS-235||wrap(v.s)>br.anchorS+940))continue
      const steps = Math.max(24, br.points.length * 5)
      c.save()
      c.beginPath()
      for (let i = 0; i <= steps; i++) {
        const pt = sampleBranchSD(br, i / steps)
        const sp = project(base + pt.s, pt.d)
        if(!mini&&this.zoom>15 && !(br.id==='eagle-ridge-rock' && i>steps*5/6))this.markers.push({...sp,track:br.id})
        if (i === 0) c.moveTo(sp.x, sp.y)
        else c.lineTo(sp.x, sp.y)
      }
      c.lineJoin = 'round'
      c.lineCap = 'round'
      if (br.category === 'mountain') {
        c.strokeStyle = '#84cc16'
        c.lineWidth = mini ? 3.8 : 3.2
      } else if (br.category === 'village') {
        c.strokeStyle = '#e2e8f0'
        c.lineWidth = mini ? 3.0 : 2.6
        c.setLineDash([4, 3])
      } else {
        c.strokeStyle = br.surface === 'mud' ? '#f97316' : br.surface === 'rock' ? '#cbd5e1' : '#fb923c'
        c.lineWidth = mini ? 3.0 : 2.3
        c.setLineDash([6, 4])
      }
      c.stroke()
      c.restore()
    }
    // Reserve each label across all layers. Small screens have fewer
    // labelled points, but the same selectable destinations.
    const labels: [number,number][]=[]
    function labelAt(x:number,y:number){
      if(y<48 || y>h-18 || x<6 || x>w-6 || labels.some(([i,j])=>Math.abs(i-x)<148&&Math.abs(j-y)<18))return false
      labels.push([x,y])
      return true
    }
    // Mountain POIs (Village, Viewpoints, Camps, Cabins)
    if (!mini) {
      for (const poi of MOUNTAIN_POIS) {
        const p = project(base + poi.s, poi.d)
        const track=queryMountainSD(poi.s,poi.d)?.id
        if(track)this.markers.unshift({...p,track})
        if (p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) continue
        const col =
          poi.kind === 'Village'
            ? '#f97316'
            : poi.kind === 'Camp'
              ? '#fb923c'
              : poi.kind === 'Viewpoint'
                ? '#10b981'
                : '#38bdf8'
        c.beginPath()
        c.arc(p.x, p.y, poi.kind === 'Village' ? 8 : 6.5, 0, Math.PI * 2)
        c.fillStyle = col
        c.fill()
        c.strokeStyle = '#ffffff'
        c.lineWidth = 1.6
        c.stroke()
        c.fillStyle = '#ffffff'
        c.textAlign = 'center'
        c.font = 'bold 9px Inter,Arial'
        c.fillText(poi.kind === 'Village' ? 'V' : poi.kind === 'Camp' ? 'C' : poi.kind === 'Viewpoint' ? 'O' : 'H', p.x, p.y + 3)
        if (this.zoom >= 4 && labelAt(p.x,p.y)) {
          c.textAlign = 'left'
          c.font = 'bold 11px Inter,Arial'
          c.strokeStyle = '#0d1418'
          c.lineWidth = 3.5
          c.strokeText(poi.name, p.x + 11, p.y + 4)
          c.fillStyle = '#edf6fc'
          c.fillText(poi.name, p.x + 11, p.y + 4)
        }
      }
      for (const st of GAS_STATIONS) {
        const p = project(base + st.s, st.d)
        this.markers.unshift({...p,track:'fuel'})
        c.beginPath()
        c.arc(p.x, p.y, 11, 0, Math.PI * 2)
        c.fillStyle = 'rgba(239,35,60,0.24)'
        c.fill()
        c.beginPath()
        c.arc(p.x, p.y, 7.5, 0, Math.PI * 2)
        c.fillStyle = '#ef233c'
        c.fill()
        c.strokeStyle = '#f0f6fc'
        c.lineWidth = 1.6
        c.stroke()
        c.fillStyle = '#fff'
        c.textAlign = 'center'
        c.font = 'bold 9px Inter,Arial'
        c.fillText('F', p.x, p.y + 3)
      }
      for (const ts of TOLL_STATIONS) {
        const p = project(base + ts, 0)
        if (p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) continue
        c.beginPath()
        c.arc(p.x, p.y, 11.5, 0, Math.PI * 2)
        c.fillStyle = 'rgba(249,115,22,0.26)'
        c.fill()
        c.beginPath()
        c.arc(p.x, p.y, 7.5, 0, Math.PI * 2)
        c.fillStyle = '#f97316'
        c.fill()
        c.strokeStyle = '#f0f6fc'
        c.lineWidth = 1.6
        c.stroke()
        c.fillStyle = '#fff'
        c.textAlign = 'center'
        c.font = 'bold 9px Inter,Arial'
        c.fillText('T', p.x, p.y + 3)
      }
    }
    for (const [a, b] of tracks)
      if (!mini || Math.abs(wrap(v.s) - (a + b) / 2) < 680)
        path(base + a, base + b, '#7b93ab', mini ? 3.5 : 2.5, trail)
    if (!mini || Math.abs(wrap(v.s) - junction) < 700)
      path(base + junction - 448, base + junction + 448, '#aebbc9', mini ? 4.2 : 3, ramp)
    // Dual-pass highway casing + crisp surface stroke for AAA navigation readability
    path(mini ? v.s - 225 : base - 200, mini ? v.s + 260 : base + length + 220, '#070b0f', mini ? 9.2 : 8.4)
    path(mini ? v.s - 225 : base - 200, mini ? v.s + 260 : base + length + 220, '#e3ebee', mini ? 5.6 : 5.1)
    for (const [a] of districts) {
      if (mini && Math.abs(wrap(v.s) - a) > 820) continue
      path(base + a - 560, base + a + 560, '#aebbc9', 3.25, lane)
    }
    for (const h of residences) {
      if (mini ? Math.abs(wrap(v.s) - h.s) > 210 : this.zoom < 6) continue
      path(base + h.entry, base + h.exit, '#b4c9dc', mini ? 2.6 : 2.4, (s) => driveway(s, h))
    }
    for (const [a, name] of overlooks) {
      if (mini ? Math.abs(wrap(v.s) - a) > 132 : this.zoom < 7) continue
      const p = project(base + a, 9)
      c.fillStyle = '#669cbb'
      c.fillRect(p.x - 6, p.y - 6, 12, 12)
      c.fillStyle = 'white'
      c.textAlign = 'center'
      c.font = 'bold 9px Inter'
      c.fillText('P', p.x, p.y + 3)
      if (!mini && this.zoom >= 16 && labelAt(p.x,p.y)) {
        c.textAlign = 'left'
        c.font = 'bold 11px Inter'
        c.fillText(name, p.x + 10, p.y + 4)
      }
    }
    for (const [a, name, kind] of entries) {
      if (mini ? Math.abs(wrap(v.s) - a) > 140 : this.zoom < 6) continue
      const home = homeAt(a),
        p = project(base + a, home?.top ?? bay(a))
      if (p.x < -60 || p.y < 0 || p.x > w + 60 || p.y > h) continue
      if (home) {
        if (!mini) this.houses.push({ ...p, index: home.index })
        c.fillStyle = '#b8d7f0'
        c.beginPath()
        c.moveTo(p.x - 7, p.y)
        c.lineTo(p.x, p.y - 7)
        c.lineTo(p.x + 7, p.y)
        c.fill()
        c.fillRect(p.x - 5, p.y - 1, 10, 7)
        c.fillStyle = '#111923'
        c.fillRect(p.x - 1.5, p.y + 1, 3, 5)
      } else if (!mini) {
        c.fillStyle = poiTone(kind)
        c.beginPath()
        c.moveTo(p.x, p.y - 8)
        c.lineTo(p.x + 8, p.y)
        c.lineTo(p.x, p.y + 8)
        c.lineTo(p.x - 8, p.y)
        c.closePath()
        c.fill()
        c.strokeStyle = '#10191d'
        c.lineWidth = 1.6
        c.stroke()
        const mark = poiMark(kind)
        if (mark) {
          c.fillStyle = '#12171c'
          c.textAlign = 'center'
          c.font = 'bold 10px Inter,Arial'
          c.fillText(mark, p.x, p.y + 3.6)
        }
      } else {
        c.fillStyle = poiTone(kind)
        c.fillRect(p.x - 5, p.y - 5, 10, 10)
        c.fillStyle = 'white'
        c.textAlign = 'center'
        c.font = 'bold 8px Inter,Arial'
        c.fillText(poiMark(kind) || 'P', p.x, p.y + 3)
      }
      c.fillStyle = 'white'
      if (!mini && this.zoom >= 16 && labelAt(p.x,p.y)) {
        c.textAlign = 'right'
        c.font = 'bold 11px Inter'
        c.fillText(name, p.x - 10, p.y + 3)
      }
    }
    c.beginPath()
    for (let s = base + 480; s <= base + 912; s += 4) {
      const pt = project(s, spur(s))
      c.lineTo(pt.x, pt.y)
    }
    c.lineWidth = mini ? 4 : 3
    c.strokeStyle = '#90cce7'
    c.stroke()
    if (!mini) {
      for (const i of data.discovered)
        path(base + locations[i][0] - 65, base + locations[i][0] + 64, '#5aa9d6', 5)
      for (const [s, name, category] of locations) {
        if (category.endsWith('parking')) continue
        const p = project(base + s)
        if (p.x < 10 || p.x > w - 10 || p.y < 14 || p.y > h - 14) continue
        const major = category === 'Village' || category === 'Toll' || category === 'Petrol' || category === 'Viewpoint'
        const rad = major ? 9.5 : 5.5
        c.beginPath()
        c.arc(p.x, p.y, rad, 0, Math.PI * 2)
        c.fillStyle = poiTone(category)
        c.fill()
        c.strokeStyle = '#0c1116'
        c.lineWidth = 1.8
        c.stroke()
        if (major) {
          c.fillStyle = '#0b0e12'
          c.textAlign = 'center'
          c.font = 'bold 10px Inter,Arial'
          const glyph = category === 'Petrol' ? 'F' : category === 'Toll' ? 'T' : category === 'Village' ? 'H' : '★'
          c.fillText(glyph, p.x, p.y + 3.5)
        }
        // Keep map clean & visual: show text labels only for major spots or when zoomed in
        if (!major && this.zoom < 10) continue
        if(!labelAt(p.x,p.y))continue
        c.font = 'bold 10.5px Inter,Arial'
        c.lineWidth = 3.5
        c.strokeStyle = '#090d11'
        c.fillStyle = '#f0f6fc'
        const left = p.x > w * 0.62
        c.textAlign = left ? 'right' : 'left'
        const x = p.x + (left ? -13 : 13)
        c.strokeText(name, x, p.y + 3.5)
        c.fillText(name, x, p.y + 3.5)
      }
    }
    const goal = check ?? this.waypoint
    if (goal !== null) {
      const p = project(goal, this.targetD(goal))
      const branch = onLane(v.s, v.d)
      const current = branch ? district(v.s) : null
      const exit = check === undefined ? this.junction(v) : null
      const segment = (a: number, b: number, offset: (s: number) => number) => {
        const start = Math.min(a, b),
          end = Math.max(a, b)
        path(
          mini ? Math.max(v.s - 220, start) : start,
          mini ? Math.min(v.s + 225, end) : end,
          'rgba(94, 200, 255,0.28)',
          9.5,
          offset,
        )
        path(
          mini ? Math.max(v.s - 220, start) : start,
          mini ? Math.min(v.s + 225, end) : end,
          '#a3e635',
          4.2,
          offset,
        )
      }
      const currentHome = activeHome(v.s, v.d)
      const fromCar = (s: number) => {
        if (currentHome && wrap(s) >= currentHome.entry && wrap(s) <= currentHome.exit)
          return driveway(s, currentHome)
        return current && district(s) === current ? lane(s) : 0
      }
      if (exit !== null) {
        segment(v.s, exit, fromCar)
        segment(exit, goal, (s) => this.targetD(s))
      } else
        segment(v.s, goal, (s) => {
          return this.targetD(s) || fromCar(s)
        })
      c.beginPath()
      c.arc(p.x, p.y, 13, 0, Math.PI * 2)
      c.fillStyle = 'rgba(132,204,22,0.3)'
      c.fill()
      c.beginPath()
      c.arc(p.x, p.y, 7.5, 0, Math.PI * 2)
      c.fillStyle = '#a3e635'
      c.fill()
      c.strokeStyle = '#fff'
      c.lineWidth = 1.8
      c.stroke()
    }
    // Live traffic dots in their lane colours.
    for (const g of traffic) {
      if (!g.visible) continue
      const u = g.userData as { s: number; dir: number; d?: number }
      const rel = Math.abs(u.s - v.s)
      if (mini ? rel > 280 : rel > 1600) continue
      const tp = project(u.s, u.d ?? u.dir * width(u.s) * 0.47)
      c.fillStyle = u.dir > 0 ? '#d4f0ff' : '#9ed9ff'
      c.beginPath()
      c.arc(tp.x, tp.y, mini ? 2.2 : 3, 0, Math.PI * 2)
      c.fill()
    }
    const p = project(v.s, v.d)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(v.heading - a)
    // Soft translucent forward heading cone + glowing halo ring
    const cone = c.createRadialGradient(0, 0, 2, 0, -28, 34)
    cone.addColorStop(0, 'rgba(163,230,53,0.42)')
    cone.addColorStop(1, 'rgba(163,230,53,0)')
    c.fillStyle = cone
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, mini ? 30 : 34, -Math.PI * 0.68, -Math.PI * 0.32)
    c.closePath()
    c.fill()
    c.fillStyle = '#a3e635'
    c.strokeStyle = '#090e13'
    c.lineWidth = 2.2
    c.beginPath()
    c.moveTo(0, -12)
    c.lineTo(9, 10)
    c.lineTo(0, 5.5)
    c.lineTo(-9, 10)
    c.closePath()
    c.stroke()
    c.fill()
    c.restore()
    if (!mini) {
      c.save()
      c.translate(w - 38, 38)
      c.beginPath()
      c.arc(0, 0, 24, 0, Math.PI * 2)
      c.fillStyle = 'rgba(10,15,21,0.82)'
      c.fill()
      c.strokeStyle = 'rgba(132,204,22,0.48)'
      c.lineWidth = 1.4
      c.stroke()
      c.fillStyle = '#a3e635'
      c.beginPath()
      c.moveTo(0, -13)
      c.lineTo(6, 5)
      c.lineTo(0, 1.5)
      c.lineTo(-6, 5)
      c.closePath()
      c.fill()
      c.fillStyle = '#edf6fc'
      c.font = 'bold 9.5px Inter,Arial'
      c.textAlign = 'center'
      c.fillText('N', 0, 16)
      c.restore()
      const options = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
      let meters = options[0]
      for (const m of options) if (m * k <= 130) meters = m
      c.save()
      c.translate(20, h - 68)
      c.strokeStyle = '#ffffffc9'
      c.lineWidth = 1.6
      const span = meters * k
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(span, 0)
      c.moveTo(0, -5)
      c.lineTo(0, 5)
      c.moveTo(span, -5)
      c.lineTo(span, 5)
      c.stroke()
      c.fillStyle = '#fff'
      c.font = 'bold 10px Inter,Arial'
      c.textAlign = 'left'
      c.fillText(meters >= 1000 ? meters / 1000 + ' km' : meters + ' m', 0, -8)
      c.restore()
    }
  }
  set(x: number, y: number) {
    let best = Infinity
    for (const { x: px, y: py, index, s } of this.houses) {
      if (Math.hypot(x - px, y - py) < 11) {
        this.choose(s, index)
        return
      }
    }
    this.mountain=''
    let track=''
    for(const p of this.markers){
      const gap=Math.hypot(x-p.x,y-p.y)
      if(gap<10&&gap<best){
        best=gap
        this.site=-1
        this.scenic=false
        this.branch=undefined
        this.sideRoad=false
        this.waypoint=p.s
        track=p.track
      }
    }
    if(track){ this.mountain=track;return }
    for (const p of this.points) {
      const d = Math.hypot(x - p.x, y - p.y)
      if (d < best) {
        this.site = -1
        this.scenic = false
        this.branch = p.branch
        this.sideRoad = p.side
        this.waypoint = p.s
        best = d
      }
    }
  }
  scale(f: number) {
    this.zoom = clamp(this.zoom * f, 0.6, 90)
  }
}
