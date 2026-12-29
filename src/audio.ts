import { data } from './state'
import { Vehicle } from './vehicle'
import { tunnel, clamp, width, onSpur } from './route'
export class Sound {
  ctx?: AudioContext
  master!: GainNode
  engine!: GainNode
  wind!: GainNode
  squeal!: GainNode
  echo!: GainNode
  passGain!: GainNode
  passPitch!: OscillatorNode
  passPan!: StereoPannerNode
  rev: OscillatorNode[] = []
  noise!: AudioBuffer
  filter!: BiquadFilterNode
  lastGear = 1
  music = new Audio('./summit.mp3')
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const a = (this.ctx = new AudioContext())
    this.master = a.createGain()
    this.master.connect(a.destination)
    this.passGain = a.createGain()
    this.passGain.gain.value = 0
    this.passPitch = a.createOscillator()
    this.passPitch.type = 'triangle'
    this.passPan = a.createStereoPanner()
    this.passPitch.connect(this.passGain).connect(this.passPan).connect(this.master)
    this.passPitch.start()
    this.engine = a.createGain()
    this.engine.gain.value = 0
    this.filter = a.createBiquadFilter()
    this.filter.frequency.value = 500
    this.engine.connect(this.filter).connect(this.master)
    const delay = a.createDelay()
    delay.delayTime.value = 0.121
    this.echo = a.createGain()
    this.echo.gain.value = 0
    this.filter.connect(delay).connect(this.echo).connect(this.master)
    this.echo.connect(delay)
    for (const harmonic of [1, 2, 2.5, 5, 5.01, 10]) {
      const osc = a.createOscillator(),
        g = a.createGain()
      osc.type = harmonic === 2 ? 'sawtooth' : 'triangle'
      g.gain.value = harmonic === 5 ? 0.44 : 0.21
      osc.connect(g).connect(this.engine)
      osc.start()
      this.rev.push(osc)
    }
    this.noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate)
    const n = this.noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
    const noise = (hz: number, q: number) => {
      const node = a.createBufferSource(),
        b = a.createBiquadFilter(),
        g = a.createGain()
      g.gain.value = 0
      b.type = 'bandpass'
      b.frequency.value = hz
      b.Q.value = q
      node.buffer = this.noise
      node.loop = true
      node.connect(b).connect(g).connect(this.master)
      node.start()
      return g
    }
    this.wind = noise(710, 0.5)
    this.squeal = noise(1590, 27)
    this.music.loop = true
    this.music.volume = data.muted ? 0 : data.music * data.master
    this.music.muted = data.muted
    void this.music.play().catch(() => {})
    this.fx(167, 0.33, 0.22)
  }
  fx(freq = 630, length = 0.076, strength = 0.14) {
    const a = this.ctx
    if (!a || data.muted) return
    const g = a.createGain()
    g.connect(this.master)
    const osc = freq ? a.createOscillator() : a.createBufferSource()
    if (osc instanceof OscillatorNode) {
      osc.frequency.setValueAtTime(freq, a.currentTime)
      osc.frequency.exponentialRampToValueAtTime(freq * 0.56, a.currentTime + length)
    } else osc.buffer = this.noise
    g.gain.setValueAtTime(strength * data.ui, a.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + length)
    osc.connect(g)
    osc.start()
    osc.stop(a.currentTime + length)
  }
  update(
    v: Vehicle,
    drive: boolean,
    gas: number,
    cruise: boolean,
    home: boolean,
    traffic: { visible: boolean; userData: Record<string, any> }[] = [],
  ) {
    const a = this.ctx
    if (!a) return
    const set = (x: AudioParam, target: number) => x.setTargetAtTime(target, a.currentTime, 0.04)
    set(this.master.gain, data.muted ? 0 : data.master)
    this.music.volume = data.music * data.master * (home || cruise ? 0.72 : 0)
    this.music.muted = data.muted || document.hidden || !(home || cruise)
    const near = traffic
      .filter((g) => g.visible)
      .sort((a, b) => Math.abs(a.userData.s - v.s) - Math.abs(b.userData.s - v.s))[0]
    if (near && drive) {
      const dz = near.userData.s - v.s,
        dx = near.userData.dir * 2.42 - v.d,
        dist = Math.hypot(dx, dz, 1)
      const rate = ((13 * near.userData.dir - v.speed) * dz) / dist
      set(this.passPitch.frequency, (128 * 343) / (343 + rate))
      set(this.passPan.pan, clamp(dx / dist, -1, 1))
      set(this.passGain.gain, (0.13 * data.environment) / (1 + 0.023 * dist * dist))
    } else set(this.passGain.gain, 0)
    set(this.engine.gain, drive ? data.engine * (0.135 + 0.157 * gas + (0.075 * v.rpm) / 8500) : 0)
    this.rev.forEach((o, i) => set(o.frequency, (v.rpm / 60) * [1, 2, 2.5, 5, 5.01, 10][i]))
    set(this.filter.frequency, 270 + gas * 450 + v.rpm * 0.139)
    set(this.echo.gain, tunnel(v.s) ? 0.51 : 0)
    const gravel = Math.abs(v.d) > width(v.s) && !onSpur(v.s, v.d),
      rain = data.weather >= 2 && data.weather <= 4
    set(
      this.wind.gain,
      drive
        ? data.environment * (Math.abs(v.speed) * 0.0027 + (rain ? 0.13 : gravel ? 0.085 : 0.008))
        : 0,
    )
    set(this.squeal.gain, drive ? clamp(v.slip * 4 - 0.19) * data.engine * 0.49 : 0)
    if (this.lastGear !== v.gear && drive) this.fx(0, 0.09, 0.29)
    this.lastGear = v.gear
  }
}
