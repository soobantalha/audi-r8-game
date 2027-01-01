import { heightAt, surfaceAt, Obstacles, fixedBarrier } from './ground'
import { activeHome, driveSlope, homeAt, onLane, nearby, bay, wrap, entries } from './places'
import { forecourtScale, GAS_STATIONS, queryMountainSD } from './mountainNet'
import { clamp, road, project, isSnow, mix, corridor, width } from './route'

export type Inputs = {
  gas: number
  brake: number
  reverse: boolean
  hand: boolean
  steer: number
  boost: boolean
}
export type Assists = {
  car?: { model: number }
  run?: { mode: number }
  abs: boolean
  tc: boolean
  esc: boolean
  steering: number
  smoothing: number
  manual: boolean
}

export type VehicleSpec = {
  id: number
  name: string
  brand: string
  category: 'Sports' | 'SUV' | 'Off-Road'
  mass: number
  wheel: number
  base: number
  half: number
  frontZ: number
  rearZ: number
  ratios: number[]
  finalDrive: number
  reverseRatio: number
  idleRpm: number
  redline: number
  peakTorque: number
  maxSpeed: number
  drag: number
  cgHeight: number
  frontBias: number
  steerAngle: number
  inertia: number
  gripBase: number
  springK: number
  damperC: number
  antiRoll: number
  deflectScale: [number, number]
  offroadBonus: number
  maxClimbSlope: number
  dropClearance: number
  awd: boolean
  fuelCap: number // litres
}

export const SPECS: VehicleSpec[] = [
  {
    id: 0,
    name: 'Véloce V10',
    brand: 'AURÉVOLT',
    category: 'Sports',
    mass: 1630,
    wheel: 0.313,
    base: 2.643,
    half: 0.819,
    frontZ: 1.217,
    rearZ: -1.426,
    ratios: [3.13, 2.1, 1.52, 1.17, 0.94, 0.79, 0.67],
    finalDrive: 4.3,
    reverseRatio: 2.85,
    idleRpm: 900,
    redline: 8650,
    peakTorque: 551,
    maxSpeed: 91,
    drag: 0.407,
    cgHeight: 0.45,
    frontBias: 0.46,
    steerAngle: 0.54,
    inertia: 2750,
    gripBase: 1.23,
    springK: 195,
    damperC: 24,
    antiRoll: 38,
    deflectScale: [0.0024, 0.0028],
    offroadBonus: 0,
    maxClimbSlope: 0.5,
    dropClearance: 0.68,
    awd: true,
    fuelCap: 73,
  },
  {
    id: 1,
    name: 'Altis',
    brand: 'AURÉVOLT',
    category: 'SUV',
    mass: 2160,
    wheel: 0.365,
    base: 2.694,
    half: 0.76,
    frontZ: 1.368,
    rearZ: -1.326,
    ratios: [3.6, 2.09, 1.49, 1.0, 0.69, 0.58],
    finalDrive: 3.91,
    reverseRatio: 3.73,
    idleRpm: 760,
    redline: 4600,
    peakTorque: 500,
    maxSpeed: 52,
    drag: 0.93,
    cgHeight: 0.71,
    frontBias: 0.54,
    steerAngle: 0.585,
    inertia: 4070,
    gripBase: 1.04,
    springK: 132,
    damperC: 19,
    antiRoll: 24,
    deflectScale: [0.0033, 0.0038],
    offroadBonus: 0.16,
    maxClimbSlope: 0.76,
    dropClearance: 0.88,
    awd: true,
    fuelCap: 80,
  },
  {
    id: 2,
    name: 'Montclair 130',
    brand: 'AURÉVOLT',
    category: 'Off-Road',
    mass: 2580,
    wheel: 0.4055,
    base: 3.021,
    half: 0.843,
    frontZ: 1.59,
    rearZ: -1.431,
    ratios: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67],
    finalDrive: 3.55,
    reverseRatio: 3.52,
    idleRpm: 720,
    redline: 5400,
    peakTorque: 650,
    maxSpeed: 56,
    drag: 1.02,
    cgHeight: 0.79,
    frontBias: 0.52,
    steerAngle: 0.62,
    inertia: 4950,
    gripBase: 1.09,
    springK: 112,
    damperC: 18,
    antiRoll: 20,
    deflectScale: [0.0042, 0.0046],
    offroadBonus: 0.28,
    maxClimbSlope: 0.92,
    dropClearance: 1.08,
    awd: true,
    fuelCap: 90,
  },
]

export class Vehicle {
  suv = false
  model = 0
  surface: ReturnType<typeof surfaceAt> = 'asphalt'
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
  throttle = 0
  brakePedal = 0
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
  fuel = 1 // 0..1 normalized
  refueling = false
  spring = [0, 0, 0, 0]
  vel = [0, 0, 0, 0]
  contacts = [0, 0, 0, 0]

  get spec() {
    return SPECS[clamp(this.model, 0, SPECS.length - 1)]
  }
  reset(s: number, d = 1.85, angle = 0) {
    const p = road(s, d)
    const keepFuel = this.fuel > 0.15 ? this.fuel : 1
    Object.assign(this, new Vehicle(), {
      model: this.model,
      suv: this.model>0,
      s,
      d,
      x: p.x,
      y: heightAt(s, d),
      surface: surfaceAt(s, d),
      z: p.z,
      heading: p.a + angle,
      fuel: keepFuel,
      roll: clamp(Math.atan((heightAt(s, d + 0.8) - heightAt(s, d - 0.8)) / 1.6),-.51,.51),
      pitch: clamp(Math.atan(
        (heightAt(s + Math.cos(angle), d + Math.sin(angle)) -
          heightAt(s - Math.cos(angle), d - Math.sin(angle))) /
          2,
      ),-.68,.68),
    })
  }
  change(step: number) {
    if (this.shift <= 0) {
      this.gear = clamp(this.gear + step, 1, this.spec.ratios.length)
      this.shift = 0.15
    }
  }
  collide(intensity = 1) {
    if (this.hit <= 0) {
      this.hit = 0.55
      this.speed *= clamp(1 - 0.52 * intensity, 0.35, 0.82)
      this.side *= -0.18
      this.yaw *= 0.28
      return true
    }
    return false
  }
  // Fixed 120 Hz body integration with smooth pedal actuators, surface-specific grip matrix,
  // anti-roll suspension, sliding obstacle recovery, and gas station refueling.
  step(h: number, u: Inputs, o: Assists, wet: number, snow: number, obstacles?: Obstacles) {
    this.model = clamp(o.car?.model ?? 0, 0, SPECS.length - 1)
    const spec = SPECS[this.model]
    const suv = (this.suv = this.model >= 1)
    const explore = o.run?.mode === 0
    const { mass, wheel, base, ratios, half } = spec
    const v = this.speed,
      b = Math.abs(v),
      r = road(this.s)
    this.surface = surfaceAt(this.s, this.d)
    const off = ['sand', 'dirt', 'gravel', 'mud', 'rock', 'grass'].includes(this.surface)
    const onMountain = Math.abs(this.d)>width(this.s) && !!queryMountainSD(this.s, this.d, 10)

    // Smooth progressive pedal response eliminates jerky step inputs on keyboard/touch
    const gasTarget = this.fuel > 0.002 ? u.gas : Math.min(u.gas, 0.22)
    this.throttle = mix(this.throttle, gasTarget, 1 - Math.exp(-h * 9.5))
    this.brakePedal = mix(this.brakePedal, u.brake, 1 - Math.exp(-h * 12.5))

    // Realistic surface grip matrix tailored to sports car vs Fortuner vs Defender 130
    const baseLoss =
      this.surface === 'mud'
        ? 0.64
        : this.surface === 'sand'
          ? 0.62
          : this.surface === 'dirt'
            ? 0.48
            : this.surface === 'grass'
              ? 0.44
              : this.surface === 'gravel'
                ? 0.34
                : this.surface === 'rock'
                  ? 0.26
                  : this.surface === 'stone'
                    ? 0.12
                    : 0
    const surfaceLoss = Math.max(0, baseLoss - spec.offroadBonus * (this.surface === 'stone' ? 0.35 : 1))
    // Realistic load-sensitive tire grip (degressive µ under heavy normal load)
    const staticN = mass * 9.81
    const rawNormal = staticN + 1.55 * b * b
    const loadSens = clamp(1.06 - 0.08 * (rawNormal / staticN), 0.88, 1.07)
    this.grip = clamp(
      (spec.gripBase - 0.38 * wet - 0.48 * snow - 0.22 * isSnow(this.s) - surfaceLoss) * loadSens,
      0.32,
      1.25,
    )

    this.hit = Math.max(0, this.hit - h)
    this.shift = Math.max(0, this.shift - h)

    // Speed-sensitive progressive steering with natural caster self-centering on release
    const steerCap = spec.steerAngle / (1 + 0.0034 * b * b)
    const targetSteer = u.steer * steerCap * o.steering
    const smoothRate = o.smoothing * (b > 20 ? 0.78 : 1.0) * (Math.abs(u.steer) < 0.05 && b > 3 ? 1.32 : 1)
    this.steer = mix(this.steer, targetSteer, 1 - Math.exp(-h * smoothRate))

    this.stop = this.brakePedal > 0.15 && b < 0.45 ? this.stop + h : 0
    const besidePump = GAS_STATIONS.some(st=>Math.abs(wrap(this.s)-st.s)<14 && Math.abs(this.d-st.d)<21*forecourtScale(st.d))
    const reverse = u.reverse || ((!besidePump || this.fuel>.999 && !this.refueling) && this.throttle < 0.08 && this.brakePedal > 0.2 && (this.stop > 0.3 || v < -0.1))
    const gas = reverse ? (u.reverse ? 1 : this.brakePedal) : this.throttle
    const brake = reverse ? (v > 0.2 ? 1 : 0) : this.throttle > 0.1 && v < -0.3 ? 1 : this.brakePedal

    this.gear = Math.min(this.gear, ratios.length)
    const ratio = (reverse ? spec.reverseRatio : ratios[this.gear - 1]) * spec.finalDrive
    const targetRpm = Math.max(
      spec.idleRpm + gas * (suv ? 620 : 940),
      ((b * ratio) / wheel) * 9.549,
    )
    this.rpm = mix(this.rpm, clamp(targetRpm, spec.idleRpm - 50, spec.redline), 1 - Math.exp(-h * (suv ? 11 : 17)))

    if (!o.manual && !reverse) {
      const upshift = this.model === 2 ? 3200 + gas * 1550 : this.model === 1 ? 2950 + gas * 1080 : 7900
      const downshift = this.model === 2 ? 1400 : this.model === 1 ? 1320 : 3000
      if (targetRpm > upshift && this.gear < ratios.length) this.change(1)
      if (targetRpm < downshift && this.gear > 1) this.change(-1)
    }

    const rpmNorm = (this.rpm - spec.idleRpm) / (spec.redline - spec.idleRpm)
    const torque =
      this.model === 2
        ? spec.peakTorque * (0.72 + 0.34 * Math.sin(clamp(rpmNorm, 0, 1) * Math.PI * 0.92))
        : this.model === 1
          ? 500 - 207 * clamp((this.rpm - 2650) / 1960) ** 1.4 - 140 * clamp((1550 - this.rpm) / 790)
          : 551 - 235 * ((this.rpm - 5900) / 5900) ** 2

    // Feed torque back progressively through the clutch after a shift.
    const clutch = this.shift>0 ? .08+.92*Math.pow(1-this.shift/.15,2) : 1
    const limiter = clamp((spec.redline-targetRpm)/155) * (reverse ? clamp((13-b)/.75) : 1)
    const drive = (gas*torque*ratio*.9/wheel)*(reverse?-1:1)*(u.boost?1.13:1)*clutch*limiter

    const normal = mass * 9.81 + 1.55 * b * b
    const front = clamp(spec.frontBias - (this.ax * spec.cgHeight) / 9.81 / base, 0.25, 0.72)
    const max = normal * this.grip
    const braking = brake * (o.abs ? 0.92 * max : 20000) + (u.hand ? max * 0.48 : 0)
    this.slipRatio = Math.max(0, (Math.abs(drive) + braking) / max - 1)
    const fx =
      clamp(drive, -max * 0.96, max * 0.96) * (o.tc ? 1 : 1 - clamp(this.slipRatio * 0.25, 0, 0.48))
    const friction = Math.sqrt(Math.max(0.11, 1 - Math.pow((Math.abs(fx) + braking * 0.72) / max, 2)))
    const tire = (angle: number, load: number) =>
      -Math.sin(1.42 * Math.atan(8.4 * angle)) * load * max * friction
    const fArm = base * 0.52,
      rArm = base * 0.48
    const af = Math.atan2(this.side + this.yaw * fArm, Math.max(4, b)) - this.steer * Math.sign(v)
    const ar = Math.atan2(this.side - this.yaw * rArm, Math.max(4, b))
    const f = tire(af, front)
    const back = tire(ar, 1 - front) * (u.hand ? 0.22 : 1)
    this.slip = Math.max(Math.abs(ar), Math.abs(af) * 0.6) * (b > 3 ? 1 : 0)

    const rollResist =
      this.surface === 'mud'
        ? suv ? 68 : 112
        : this.surface === 'sand'
          ? suv ? 46 : 70
          : off
            ? suv ? 34 : 58
            : 6
    const hydroDrag = (wet * 0.06 + (this.surface === 'mud' ? 0.09 : 0)) * b * (suv ? 0.8 : 1.05)
    const engineBrake =
      gas > 0.04 ? 0 : 0.14 + 0.52 * (suv ? 1.22 : 0.94) * (this.rpm / spec.redline) * clamp(ratio / 12, 0.35, 1.55)
    this.ax =
      (fx - spec.drag * v * b - (rollResist + hydroDrag) * v) / mass - 9.81 * Math.sin(this.pitch)
    this.ay = (f + back) / mass

    let nv = v + h * (this.ax + this.yaw * this.side)
    nv = Math.sign(nv) * Math.max(0, Math.abs(nv) - h * (0.12 + braking / mass + engineBrake))
    this.speed = clamp(nv, -13, spec.maxSpeed)
    // Only apply highway cross-bank when actually on the main highway
    const bankTerm = onMountain || Math.abs(this.d) > width(this.s) + 3 ? 0 : 9.81 * r.bank
    this.side += h * (this.ay - this.yaw * v + bankTerm)
    this.yaw +=
      h * ((fArm * f - rArm * back) / spec.inertia - this.yaw * (o.esc ? 1.45 : 0.72))
    if (o.esc && !u.hand) {
      this.side *= Math.exp(-h * 2.1)
      this.yaw = clamp(this.yaw, -18 / (b + 2), 18 / (b + 2))
    }
    if (b < 4.5) {
      this.side *= Math.exp(-h * 14)
      this.yaw = mix(this.yaw, (v * Math.tan(this.steer)) / base, 1 - Math.exp(-h * 18))
    }
    this.heading += h * this.yaw

    // Smooth hill hold prevents unintended creep on steep mountain slopes when parked
    if (b < 0.085 && gas < 0.04) {
      this.speed = 0
      this.side = 0
      this.yaw = 0
      this.ax = 0
    }

    // Realistic gentle fuel burn + auto-refuel near any AURÉVOLT FUEL station!
    this.fuel = clamp(this.fuel - h * (0.00018 + gas * 0.00055 * (b > 1 ? 1 : 0.25)) * (80 / spec.fuelCap), 0, 1)
    this.refueling = besidePump && b<1.4 && !u.reverse && (this.fuel<.999 || this.refueling && u.brake>.1)
    if(this.refueling)this.fuel=clamp(this.fuel+h*.28)
    const previous = { s: this.s, d: this.d, x: this.x, z: this.z }
    const sin = Math.sin(this.heading),
      cos = Math.cos(this.heading)
    const stepX = h * (sin * this.speed + cos * this.side)
    const stepZ = h * (-cos * this.speed + sin * this.side)
    this.x += stepX
    this.z += stepZ
    const pos = project(this.x, this.z, this.s)
    this.s = pos.s
    this.d = pos.d

    let crash = false
    if (explore) {
      const d = this.d,
        s = this.s
      const solid = obstacles?.penetration(this.x, this.y, this.z, this.heading, suv) ?? 0
      const prevSolid = solid > 0 ? (obstacles?.penetration(previous.x, this.y, previous.z, this.heading, suv) ?? 0) : 0
      const obstructed = solid > 0 && solid > prevSolid
      const freeTerrain = Math.abs(d)>width(s)+1.45
      const anchor = freeTerrain ? heightAt(previous.s,previous.d) : 0
      const canTraverse=(station:number,offset:number,dist:number)=>{
        if(!freeTerrain)return true
        const delta=heightAt(station,offset)-anchor
        // A kerb is a valid small step. A sudden drop or rising cliff isn't.
        if (Math.abs(delta)>.155+dist*spec.maxClimbSlope)return false
        if(dist<.0001 || Math.abs(delta)<dist*.68)return true
        const scale=.85/dist
        const ahead=heightAt(station+(station-previous.s)*scale,offset+(offset-previous.d)*scale)
        return Math.abs(ahead-anchor)<=(dist+.85)*spec.maxClimbSlope+.13
      }
      const allowed=(station:number,offset:number,x:number,z:number)=>
        !fixedBarrier(station,offset,previous.d) &&
        !obstacles?.blocked(station,offset,previous.s,previous.d) &&
        canTraverse(station,offset,Math.hypot(x-previous.x,z-previous.z))
      if (obstructed || !allowed(s,d,this.x,this.z)) {
        // Try both tangents, never bypass a traffic or toll collision while sliding.
        let slid=false
        for(const useX of Math.abs(stepX)>Math.abs(stepZ)?[true,false]:[false,true]){
          if(Math.abs(useX?stepX:stepZ)<.00001)continue
          const x=useX?this.x:previous.x,z=useX?previous.z:this.z
          const alt=project(x,z,previous.s)
          if(!allowed(alt.s,alt.d,x,z) ||
             (obstacles?.penetration(x,this.y,z,this.heading,suv)??0)>prevSolid)continue
          this.x=x;this.z=z;this.s=alt.s;this.d=alt.d
          this.speed*=.92
          slid=true
          if (b>5)crash=this.collide(.35)
          break
        }
        if(!slid){
          Object.assign(this,previous)
          if (b>2)crash=this.collide(clamp(b/18,.35,1))
          this.speed*=.12
          this.side=0
          this.yaw*=.2
        }
      }
    } else {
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
        const entry = activeHome(this.s, this.d)
        const tangent = p.a + (entry ? Math.atan(driveSlope(this.s, entry)) : 0)
        this.heading =
          tangent +
          Math.round((this.heading - tangent) / Math.PI) * Math.PI -
          Math.sign(rebound * this.speed || 1) * 0.085
      }
    }

    const stepDist = Math.hypot(this.x - previous.x, this.z - previous.z)
    this.travel += stepDist
    this.spin -= (Math.sign(this.speed || 1) * stepDist) / wheel

    // Smooth 4-corner terrain contact + damped spring/anti-roll suspension
    const a = this.heading - road(this.s).a
    const onLand=explore && Math.abs(this.d)>width(this.s)+.5
    const center=onLand?heightAt(this.s,this.d):0
    const microAmp =
      this.surface === 'rock'
        ? 0.016
        : this.surface === 'mud'
          ? 0.011
          : this.surface === 'gravel' || this.surface === 'dirt'
            ? 0.008
            : this.surface === 'grass'
              ? 0.005
              : this.surface === 'stone'
                ? 0.003
                : 0
    for (let i = 0; i < 4; i++) {
      const dx = i % 2 ? half : -half,
        dz = i < 2 ? spec.frontZ : spec.rearZ
      const ss = this.s + dz * Math.cos(a) - dx * Math.sin(a),
        dd = this.d + dx * Math.cos(a) + dz * Math.sin(a)
      // Project each wheel into the local bend, rather than assuming 1m
      // of highway station equals 1m of travel at every offset.
      const point=onLand?project(this.x+dx*cos+dz*sin,this.z+dx*sin-dz*cos,this.s):null
      const ground = point ? clamp(heightAt(point.s,point.d),center-spec.dropClearance,center+spec.dropClearance)
        : explore ? heightAt(ss, dd) : road(ss, dd).y + (onLane(ss, dd) ? 0.046 : 0)
      const ripple =
        microAmp *
        clamp(b / 3) *
        (0.65 * Math.sin(this.travel * 1.9 + i * 1.7) + 0.35 * Math.cos(this.travel * 4.3 + i * 2.3))
      this.contacts[i] = ground + ripple
      const deflection = clamp(
        (this.ax - braking / mass) * dz * spec.deflectScale[0] +
          this.ay * dx * spec.deflectScale[1],
        this.model === 2 ? -0.105 : -0.07,
        this.model === 2 ? 0.105 : 0.07,
      )
      const bar = (this.spring[i ^ 1] - this.spring[i]) * spec.antiRoll
      // Asymmetric damping: stiffer rebound prevents floaty pogoing over crests and ruts.
      const cDamp = this.vel[i] < 0 ? spec.damperC * 1.42 : spec.damperC
      this.vel[i] += h * ((deflection - this.spring[i]) * spec.springK - this.vel[i] * cDamp + bar)
      this.spring[i] += h * this.vel[i]
    }
    const fl=this.contacts[0]+this.spring[0], fr=this.contacts[1]+this.spring[1]
    const rl=this.contacts[2]+this.spring[2], rr=this.contacts[3]+this.spring[3]
    const settle = 1 - Math.exp(-h * (suv ? 14 : 18))
    // Follow translation immediately. Filter the sprung pose, not road altitude,
    // otherwise the axles sink into a climb and float above the descent.
    this.y = ((fl+fr)*-spec.rearZ+(rl+rr)*spec.frontZ)/(2*base)
    this.pitch = mix(this.pitch, clamp(Math.atan((fl+fr-rl-rr)/(2*base)),-.68,.68), settle)
    this.roll = mix(this.roll, clamp(Math.atan((fr+rr-fl-rl)/(4*half)),-.51,.51), settle)
    return crash
  }
}
