import { road, length, locations, clamp, spur } from './route'
import { data } from './state'
import { Vehicle } from './vehicle'
export class Atlas {
  zoom = 1
  dx = 0
  dy = 0
  waypoint: number | null = null
  points: { x: number; y: number; s: number }[] = []
  reset() {
    this.dx = 0
    this.dy = 0
    this.zoom = 1
  }
  draw(canvas: HTMLCanvasElement, v: Vehicle, mini: boolean, check?: number) {
    const c = canvas.getContext('2d')!,
      w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    canvas.width = w * 2
    canvas.height = h * 2
    c.scale(2, 2)
    c.fillStyle = mini ? '#0e161bb8' : '#10191d'
    c.fillRect(0, 0, w, h)
    const base = length * Math.floor(v.s / length),
      a = mini ? v.heading : 0,
      mid = mini ? v : road(base + length / 2)
    const k = mini ? w / 230 : Math.min(h / 4750, w / 2400) * this.zoom
    const project = (s: number, d = 0) => {
      const p = road(s, d),
        x = p.x - mid.x,
        z = p.z - mid.z
      return {
        x: w / 2 + (x * Math.cos(a) + z * Math.sin(a)) * k + (mini ? 0 : this.dx),
        y: h * (mini ? 0.64 : 0.52) + (z * Math.cos(a) - x * Math.sin(a)) * k + (mini ? 0 : this.dy),
        s,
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
    }
    const path = (start: number, end: number, color: string, size: number) => {
      c.strokeStyle = color
      c.lineWidth = size
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.beginPath()
      for (let s = start; s <= end; s += mini ? 3 : 8) {
        const p = project(s)
        if (!mini && size === 5) this.points.push(p)
        c.lineTo(p.x, p.y)
      }
      c.stroke()
    }
    path(
      mini ? v.s - 225 : base - 200,
      mini ? v.s + 260 : base + length + 220,
      '#e3ebee',
      mini ? 5.5 : 5,
    )
    c.beginPath()
    for (let s = base + 480; s <= base + 912; s += 4) {
      const pt = project(s, spur(s))
      c.lineTo(pt.x, pt.y)
    }
    c.lineWidth = mini ? 4 : 3
    c.strokeStyle = '#90cce7'
    c.stroke()
    if (!mini) {
      let prev = -1000
      for (const i of data.discovered)
        path(base + locations[i][0] - 65, base + locations[i][0] + 64, '#85b528', 5)
      for (const [s, name] of locations) {
        const p = project(base + s)
        c.beginPath()
        c.arc(p.x, p.y, 5, 0, Math.PI * 2)
        c.fillStyle = '#d1ff38'
        c.fill()
        if (Math.abs(p.y - prev) < 15) continue
        prev = p.y
        c.font = 'bold 11px Inter,Arial'
        c.lineWidth = 4
        c.strokeStyle = '#10191d'
        c.fillStyle = '#fff'
        const left = p.x > w * 0.65
        c.textAlign = left ? 'right' : 'left'
        const x = p.x + (left ? -11 : 11)
        c.strokeText(name, x, p.y + 4)
        c.fillText(name, x, p.y + 4)
      }
    }
    const goal = check ?? this.waypoint
    if (goal !== null) {
      const p = project(goal)
      path(Math.min(v.s, goal), Math.max(v.s, goal), '#d1ff33', 4)
      c.beginPath()
      c.arc(p.x, p.y, 8, 0, Math.PI * 2)
      c.fillStyle = '#ff8a4a'
      c.fill()
    }
    const p = project(v.s, v.d)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(v.heading - a)
    c.fillStyle = '#d1ff33'
    c.strokeStyle = '#10191d'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(0, -12)
    c.lineTo(9, 10)
    c.lineTo(0, 6)
    c.lineTo(-9, 10)
    c.closePath()
    c.stroke()
    c.fill()
    c.restore()
  }
  set(x: number, y: number) {
    let best = Infinity
    for (const p of this.points) {
      const d = Math.hypot(x - p.x, y - p.y)
      if (d < best) {
        this.waypoint = p.s
        best = d
      }
    }
  }
  scale(f: number) {
    this.zoom = clamp(this.zoom * f, 0.6, 5)
  }
}
