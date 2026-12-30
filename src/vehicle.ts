import { activeHome, driveSlope, homeAt, onLane, nearby, bay, wrap, entries, turnout } from './places'
import { clamp, road, project, width, isSnow, mix, corridor, spur } from './route'
export type Inputs = {
  gas: number
  brake: number
  reverse: boolean
  hand: boolean
  steer: number
  boost: boolean
}
export type Assists = {
  abs: boolean
  tc: boolean
  esc: boolean
  steering: number
  smoothing: number
  manual: boolean
}
const ratios = [3.13, 2.1, 1.52, 1.17, 0.94, 0.79, 0.67],
  mass = 1630,
  wheel = 0.313,
  base = 2.643
export class Vehicle {
  s = 0
  d = 0
  x = 0
  z = 0
  y = 0
  heading = 0
  speed = 0
  side = 0
  yaw = 0
  steer = 0
  rpm = 900
  gear = 1
  travel = 0
  spin = 0
  pitch = 0
  roll = 0
  slip = 0
  slipRatio = 0
  grip = 1
  hit = 0
  ax = 0
  ay = 0
  shift = 0
  stop = 0
  bounce = 0
  spring = [0, 0, 0, 0]
  vel = [0, 0, 0, 0]
  contacts = [0, 0, 0, 0]
  reset(s: number, d = 1.85, angle = 0) {
    const p = road(s, d)
    Object.assign(this, new Vehicle(), {
      s,
      d,
      x: p.x,
      y: p.y + (onLane(s, d) ? 0.046 : 0),
      z: p.z,
      heading: p.a + angle,
      roll: Math.atan((road(s, d + 0.8).y - road(s, d - 0.8).y) / 1.6),
      pitch: Math.atan((road(s+Math.cos(angle),d+Math.sin(angle)).y-road(s-Math.cos(angle),d-Math.sin(angle)).y)/2),
    })
  }
  change(step: number) {
    if (this.shift <= 0) {
      this.gear = clamp(this.gear + step, 1, 7)
      this.shift = 0.16
    }
  }
  collide() {
    if (this.hit <= 0) {
      this.hit = 0.65
      this.speed *= 0.42
      this.side *= -0.26
      this.yaw *= 0.25
      return true
    }
    return false
  }
  // Fixed 120 Hz body integration with a front and rear tire pair and four suspension contacts.
  step(h: number, u: Inputs, o: Assists, wet: number, snow: number) {
    const v = this.speed,
      b = Math.abs(v),
      r = road(this.s),
      off =
        !onLane(this.s, this.d) &&
        Math.abs(this.d) > width(this.s) + turnout(this.s) &&
        Math.abs(this.d - spur(this.s)) > 3.68,
      ice = isSnow(this.s)
    this.grip = clamp(1.23 - 0.44 * wet - 0.54 * snow - 0.26 * ice - (off ? 0.43 : 0), 0.28, 1.23)
    this.hit = Math.max(0, this.hit - h)
    this.shift = Math.max(0, this.shift - h)
    const target = u.steer * (0.54 / (1 + 0.0038 * b * b)) * o.steering
    this.steer = mix(this.steer, target, 1 - Math.exp(-h * o.smoothing))
    this.stop = u.brake && b < 0.4 ? this.stop + h : 0
    const reverse = u.reverse || (!u.gas && u.brake > 0 && (this.stop > 0.35 || v < -0.1))
    const gas = reverse ? 1 : u.gas,
      brake = reverse ? (v > 0.2 ? 1 : 0) : u.gas && v < -0.3 ? 1 : u.brake
    const ratio = (reverse ? 2.85 : ratios[this.gear - 1]) * 4.3
    const rpm = Math.max(900 + gas * 950, ((b * ratio) / wheel) * 9.549)
    this.rpm = mix(this.rpm, clamp(rpm, 840, 8650), h * 16)
    if (!o.manual && !reverse) {
      if (rpm > 8050 && this.gear < 7) this.change(1)
      if (rpm < 3100 && this.gear > 1) this.change(-1)
    }
    const torque = 551 - 235 * Math.pow((this.rpm - 5900) / 5900, 2)
    const drive =
      (this.shift > 0 || rpm > 8600 || (reverse && b > 12)
        ? 0
        : ((gas * torque * ratio * 0.9) / wheel) * (reverse ? -1 : 1)) * (u.boost ? 1.13 : 1)
    const normal = mass * 9.81 + 1.55 * b * b,
      front = clamp(0.46 - (this.ax * 0.45) / 9.81 / base, 0.23, 0.72)
    const max = normal * this.grip,
      braking = brake * (o.abs ? 0.94 * max : 18000) + (u.hand ? max * 0.47 : 0)
    this.slipRatio = Math.max(0, (Math.abs(drive) + braking) / max - 1)
    const fx =
      clamp(drive, -max * 0.96, max * 0.96) * (o.tc ? 1 : 1 - clamp(this.slipRatio * 0.25, 0, 0.5))
    const friction = Math.sqrt(Math.max(0.09, 1 - Math.pow((Math.abs(fx) + braking * 0.75) / max, 2)))
    const tire = (angle: number, load: number) =>
      -Math.sin(1.45 * Math.atan(8.6 * angle)) * load * max * friction
    const af = Math.atan2(this.side + this.yaw * 1.43, Math.max(4, b)) - this.steer * Math.sign(v)
    const ar = Math.atan2(this.side - this.yaw * 1.213, Math.max(4, b))
    const f = tire(af, front),
      back = tire(ar, 1 - front) * (u.hand ? 0.18 : 1)
    this.slip = Math.max(Math.abs(ar), Math.abs(af) * 0.6) * (b > 3 ? 1 : 0)
    this.ax = (fx - 0.407 * v * b - (off ? 70 : 6) * v) / mass - 9.81 * Math.sin(this.pitch)
    this.ay = (f + back) / mass
    let nv = v + h * (this.ax + this.yaw * this.side)
    nv = Math.sign(nv) * Math.max(0, Math.abs(nv) - h * (0.14 + braking / mass + (gas ? 0 : 0.24)))
    this.speed = clamp(nv, -13, 91)
    this.side += h * (this.ay - this.yaw * v + 9.81 * r.bank)
    this.yaw += h * ((1.43 * f - 1.213 * back) / 2750 - this.yaw * (o.esc ? 1.9 : 0.7))
    if (o.esc && !u.hand) {
      this.side *= Math.exp(-h * 2.5)
      this.yaw = clamp(this.yaw, -17 / (b + 2), 17 / (b + 2))
    }
    if (b < 5) {
      this.side *= Math.exp(-h * 18)
      this.yaw = mix(this.yaw, (v * Math.tan(this.steer)) / base, 1 - Math.exp(-h * 28))
    }
    this.heading += h * this.yaw
    // Hill hold prevents gravity and small numeric errors from moving a parked vehicle.
    if (b < 0.085 && !gas) {
      this.speed = 0
      this.side = 0
      this.yaw = 0
      this.ax = 0
    }
    const previous = { s: this.s, d: this.d, x: this.x, z: this.z }
    const sin = Math.sin(this.heading),
      cos = Math.cos(this.heading)
    this.x += h * (sin * this.speed + cos * this.side)
    this.z += h * (-cos * this.speed + sin * this.side)
    const pos = project(this.x, this.z, this.s)
    this.s = pos.s
    this.d = pos.d
    let crash = false
    const [low, high] = corridor(this.s, this.d)
    const place = nearby(this.s, 12)
    if (place && !homeAt(place[0]) && onLane(this.s, this.d) && Math.abs(this.d - bay(this.s)) < 2.05) {
      const along = wrap(this.s) - place[0]
      if (
        (entries.indexOf(place) % 3 !== 1 && Math.abs(along - 8.8) < 4.42) ||
        Math.abs(along - 3.15) < 1.8
      ) {
        Object.assign(this, previous)
        crash = this.collide()
        this.speed = this.side = this.yaw = 0
      }
    }
    if (this.d < low || this.d > high) {
      const rebound = this.d < low ? -1 : 1
      this.d = clamp(this.d, low, high)
      const p = road(this.s, this.d)
      this.x = p.x
      this.z = p.z
      crash = this.collide()
      const entry=activeHome(this.s,this.d)
      const tangent=p.a+(entry?Math.atan(driveSlope(this.s,entry)):0)
      this.heading =
        tangent +
        Math.round((this.heading - tangent) / Math.PI) * Math.PI -
        Math.sign(rebound * this.speed || 1) * 0.095
    }
    this.travel += b * h
    this.spin -= (h * v) / wheel
    const a = this.heading - road(this.s).a
    for (let i = 0; i < 4; i++) {
      const dx = i % 2 ? 0.819 : -0.819,
        dz = i < 2 ? 1.217 : -1.426
      const ground =
        (onLane(this.s, this.d) ? 0.046 : 0) +
        road(this.s + dz * Math.cos(a) - dx * Math.sin(a), this.d + dx * Math.cos(a) + dz * Math.sin(a)).y
      this.contacts[i] = ground + (off ? 0.031 : 0.0025) * Math.sin(this.s * 3 + i)
      const deflection = clamp(
        (this.ax - braking / mass) * dz * 0.0025 + this.ay * dx * 0.003,
        -0.065,
        0.065,
      )
      this.vel[i] += h * (deflection - this.spring[i]) * 190 - h * this.vel[i] * 21
      this.spring[i] += h * this.vel[i]
    }
    const y = this.contacts.map((c, i) => c + this.spring[i])
    this.y = (y[0] + y[1] + y[2] + y[3]) / 4
    this.pitch = Math.atan((y[0] + y[1] - y[2] - y[3]) / (2 * base))
    this.roll = Math.atan((y[1] + y[3] - y[0] - y[2]) / 3.276)
    return crash
  }
}
