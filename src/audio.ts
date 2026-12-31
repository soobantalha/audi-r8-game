import { data } from './state'
import { Vehicle } from './vehicle'
import { tunnel, clamp, local } from './route'
import { coast, river } from './places'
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
  gravel!: GainNode
  gravelFilter!: BiquadFilterNode
  spray!: GainNode
  rattle!: GainNode
  turbo!: GainNode
  surf!: GainNode
  surfFilter!: BiquadFilterNode
  waterfall!: GainNode
  rainBed!: GainNode
  breeze!: GainNode
  private lastLoad = 0
  private lastChirp = -1
  private running = false
  private throttle = 0
  private recorded = new Map<string, AudioBuffer>()
  private engineSample?: {
    source: AudioBufferSourceNode
    volume: GainNode
    model: number
    idle?: { source: AudioBufferSourceNode; volume: GainNode }
  }
  private lastHorn = -1
  private async samples(a: AudioContext) {
    await Promise.all(
      ['veloce', 'altis', 'montclair'].flatMap((file, i) =>
        (i === 0 ? ['engine', 'horn', 'idle'] : ['engine', 'horn']).map(async (kind) => {
          try {
            const response = await fetch('./sounds/' + file + (kind === 'engine' ? '' : '-' + kind) + '.mp3')
            if (response.ok)
              this.recorded.set(kind + i, await a.decodeAudioData(await response.arrayBuffer()))
          } catch {
            /* The oscillator bank remains available offline. */
          }
        }),
      ),
    )
  }
  private layer(model: number, drive: boolean, rpm: number, load: number) {
    const a = this.ctx!,
      clip = this.recorded.get('engine' + model)
    if (this.engineSample && (!drive || this.engineSample.model !== model)) {
      for (const track of [this.engineSample, this.engineSample.idle]) {
        if (!track) continue
        track.volume.gain.setTargetAtTime(0, a.currentTime, 0.024)
        track.source.stop(a.currentTime + 0.14)
      }
      this.engineSample = undefined
    }
    if (!clip || !drive) return false
    const loop = (audio: AudioBuffer) => {
      const source = a.createBufferSource(),
        volume = a.createGain()
      source.buffer = audio
      source.loop = true
      volume.gain.value = 0
      if(model===0)source.connect(volume).connect(this.master)
      else{
        const warmth=a.createBiquadFilter(),intake=a.createBiquadFilter()
        warmth.type='lowshelf';warmth.frequency.value=model===2?115:165;warmth.gain.value=model===2?5.0:2.8
        intake.type='lowpass';intake.frequency.value=model===2?1680:2350;intake.Q.value=model===2?.55:.42
        source.connect(warmth).connect(intake).connect(volume).connect(this.master)
      }
      source.start()
      return { source, volume }
    }
    if (!this.engineSample) this.engineSample = { ...loop(clip), model }
    const low = this.recorded.get('idle' + model)
    if (low && !this.engineSample.idle) this.engineSample.idle = loop(low)
    const { source, volume, idle } = this.engineSample
    const rev = clamp((rpm - [850, 760, 730][model]) / [7100, 3760, 4400][model])
    const diesel=model!==0
    const blend = idle ? clamp((rev - 0.07) * 3.5 + load * 0.2) : 1
    if (idle) {
      idle.source.playbackRate.setTargetAtTime(0.88 + rev * 2.2, a.currentTime, 0.064)
      idle.volume.gain.setTargetAtTime(
        data.engine * (0.39 + 0.24 * load) * Math.sqrt(1 - blend),
        a.currentTime,
        0.058,
      )
    }
    source.playbackRate.setTargetAtTime(
      model === 2
        ? 0.8 + rev * (0.98 - 0.14 * rev) + load * 0.045
        : diesel
          ? 0.96 + rev * (1.16 - 0.16 * rev) + load * 0.036
          : 0.72 + rev * 1.34,
      a.currentTime,
      0.064,
    )
    volume.gain.setTargetAtTime(
      data.engine * (model === 2 ? 0.42 + 0.28 * load + 0.1 * rev : diesel ? 0.34 + 0.22 * load + 0.08 * rev : 0.46 + 0.34 * load + 0.11 * rev) * Math.sqrt(blend),
      a.currentTime,
      0.058,
    )
    return true
  }
  horn() {
    const a = this.ctx
    if (!a || data.muted || a.currentTime - this.lastHorn < 0.32) return
    this.lastHorn = a.currentTime
    const clip = this.recorded.get('horn' + data.car.model)
    if (clip) {
      const source = a.createBufferSource(),
        volume = a.createGain()
      source.buffer = clip
      volume.gain.value = data.engine * 0.91
      source.connect(volume).connect(this.master)
      source.start()
      return
    }
    for (const f of data.car.model === 2 ? [310, 392] : data.car.model === 1 ? [392, 493.88] : [435, 554]) {
      const g = a.createGain(),
        osc = a.createOscillator(),
        filter = a.createBiquadFilter()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(f * 0.977, a.currentTime)
      osc.frequency.exponentialRampToValueAtTime(f, a.currentTime + 0.028)
      filter.frequency.value = f * 3.3
      osc.connect(filter).connect(g).connect(this.master)
      g.gain.setValueAtTime(0.0001, a.currentTime)
      g.gain.linearRampToValueAtTime(data.engine * 0.19, a.currentTime + 0.024)
      g.gain.setTargetAtTime(0.0001, a.currentTime + 0.32, 0.023)
      osc.start()
      osc.stop(a.currentTime + 0.5)
    }
  }
  music = new Audio('./summit.mp3')
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const a = (this.ctx = new AudioContext())
    void this.samples(a)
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
    const noise = (hz: number, q: number, type: BiquadFilterType = 'bandpass') => {
      const node = a.createBufferSource(),
        b = a.createBiquadFilter(),
        g = a.createGain()
      g.gain.value = 0
      b.type = type
      b.frequency.value = hz
      b.Q.value = q
      node.buffer = this.noise
      node.loop = true
      node.connect(b).connect(g).connect(this.master)
      node.start()
      return { g, b }
    }
    const grav = noise(904, 0.82)
    this.gravel = grav.g
    this.gravelFilter = grav.b
    this.spray = noise(3450, 1.47).g
    this.rattle = noise(186, 2.65).g
    this.turbo = noise(2150, 9.5).g
    this.wind = noise(710, 0.5).g
    this.squeal = noise(1590, 27).g
    const ocean = noise(290, 0.65, 'lowpass')
    this.surf = ocean.g
    this.surfFilter = ocean.b
    this.waterfall = noise(760, 0.58, 'bandpass').g
    this.rainBed = noise(2650, 0.45, 'bandpass').g
    this.breeze = noise(430, 0.42, 'lowpass').g
    this.music.loop = true
    this.music.volume = data.muted ? 0 : data.music * data.master
    this.music.muted = data.muted
    void this.music.play().catch(() => {})
    this.fx(167, 0.33, 0.22)
  }
  revPreview(model: number) {
    this.init()
    const a = this.ctx
    if (!a || data.muted) return
    const clip = this.recorded.get('engine' + model)
    if (clip) {
      const source = a.createBufferSource(),
        gain = a.createGain()
      source.buffer = clip
      source.loop = true
      source.playbackRate.setValueAtTime(0.94, a.currentTime)
      source.playbackRate.exponentialRampToValueAtTime(model === 0 ? 2.33 : 1.89, a.currentTime + 0.43)
      source.playbackRate.exponentialRampToValueAtTime(1, a.currentTime + 1.2)
      gain.gain.setValueAtTime(0.001, a.currentTime)
      gain.gain.linearRampToValueAtTime(0.9 * data.engine, a.currentTime + 0.12)
      gain.gain.setTargetAtTime(0.0001, a.currentTime + 0.88, 0.14)
      source.connect(gain).connect(this.master)
      source.start()
      source.stop(a.currentTime + 1.7)
      return
    }
    const baseF = model === 2 ? 42 : model === 1 ? 36 : 78
    const peakF = model === 2 ? 155 : model === 1 ? 124 : 265
    for (const mult of [1, 2, model === 0 ? 2.5 : 3]) {
      const g = a.createGain(),
        o = a.createOscillator(),
        fl = a.createBiquadFilter()
      o.type = mult === 2 ? 'sawtooth' : 'triangle'
      o.frequency.setValueAtTime(baseF * mult, a.currentTime)
      o.frequency.exponentialRampToValueAtTime(peakF * mult, a.currentTime + 0.42)
      o.frequency.exponentialRampToValueAtTime(baseF * 1.15 * mult, a.currentTime + 1.05)
      fl.type = 'lowpass'
      fl.frequency.setValueAtTime(340, a.currentTime)
      fl.frequency.exponentialRampToValueAtTime(model === 0 ? 1850 : 980, a.currentTime + 0.42)
      fl.frequency.exponentialRampToValueAtTime(380, a.currentTime + 1.05)
      g.gain.setValueAtTime(0.0001, a.currentTime)
      g.gain.linearRampToValueAtTime((data.engine * 0.14) / mult, a.currentTime + 0.08)
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 1.1)
      o.connect(fl).connect(g).connect(this.master)
      o.start()
      o.stop(a.currentTime + 1.14)
    }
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
        dx = (near.userData.d ?? near.userData.dir * 2.42) - v.d,
        dist = Math.hypot(dx, dz, 1)
      const rate = ((near.userData.speed * near.userData.dir - v.speed) * dz) / dist
      set(this.passPitch.frequency, (128 * 343) / (343 + rate))
      set(this.passPan.pan, clamp(dx / dist, -1, 1))
      set(this.passGain.gain, (0.13 * data.environment) / (1 + 0.023 * dist * dist))
    } else set(this.passGain.gain, 0)
    const defender = data.car.model === 2,
      diesel = data.car.model === 1,
      rate = Math.abs(v.speed)
    if (drive && !this.running) {
      const g = a.createGain(),
        motor = a.createOscillator()
      motor.type = 'sawtooth'
      motor.frequency.setValueAtTime(defender ? 34 : diesel ? 30 : 64, a.currentTime)
      motor.frequency.exponentialRampToValueAtTime(defender ? 96 : diesel ? 84 : 155, a.currentTime + 0.37)
      g.gain.value = data.engine * 0.095
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.53)
      motor.connect(g).connect(this.filter)
      motor.start()
      motor.stop(a.currentTime + 0.55)
    }
    this.running = drive
    this.throttle += (gas - this.throttle) * 0.25
    const load = this.throttle * (v.shift > 0 ? 0.22 : 1)
    const sampled = this.layer(data.car.model, drive, v.rpm, load)
    const overrun = drive && !gas && rate > 5 ? 0.057 : 0
    const harmonics = defender
      ? [1, 1.5, 2, 3, 4.01, 6]
      : diesel
        ? [1, 2, 3, 4, 4.025, 8]
        : [1, 2, 2.5, 5, 5.01, 10]
    const red = defender ? 5400 : diesel ? 4600 : 8500
    set(
      this.engine.gain,
      drive
        ? (sampled ? 0.3 : 1) *
            data.engine *
            ((defender ? 0.2 : diesel ? 0.22 : 0.135) + 0.18 * load + overrun + (0.08 * v.rpm) / red)
        : 0,
    )
    this.rev.forEach((o, i) => set(o.frequency, (v.rpm / 60) * harmonics[i]))
    set(
      this.rattle.gain,
      drive && (diesel || defender)
        ? data.engine *
            ((defender ? 0.014 : 0.022) + load * (defender ? 0.02 : 0.026)) *
            (sampled ? 0.45 : 1) *
            (0.84 + 0.16 * Math.sin(a.currentTime * (defender ? 15 : 22)))
        : 0,
    )
    set(
      this.turbo.gain,
      drive && defender
        ? data.engine * clamp(load * (v.rpm / 3600)) * 0.042
        : drive && diesel
          ? data.engine * clamp(load * (v.rpm / 4000)) * 0.02
          : 0,
    )
    set(
      this.filter.frequency,
      defender
        ? 230 + load * 340 + v.rpm * 0.11
        : diesel
          ? 194 + load * 279 + v.rpm * 0.095
          : 270 + load * 450 + v.rpm * 0.139,
    )
    // Subtle lift-off turbo chirp (SUV diesels) & exhaust overrun burble (V10)
    const loadDrop = this.lastLoad - load
    if (drive && loadDrop > 0.35 && a.currentTime - this.lastChirp > 0.65) {
      if ((defender || diesel) && v.rpm > 2350) {
        this.lastChirp = a.currentTime
        this.fx(defender ? 2680 : 2240, 0.14, 0.065)
      } else if (!defender && !diesel && v.rpm > 4200) {
        this.lastChirp = a.currentTime
        this.fx(112, 0.085, 0.14)
      }
    }
    this.lastLoad = load
    const inTunnel = tunnel(v.s)
    set(this.echo.gain, inTunnel ? 0.51 : 0)
    const loose = ['sand', 'gravel', 'dirt', 'mud', 'rock', 'grass'].includes(v.surface)
    const surfFreq =
      v.surface === 'mud' ? 390 : v.surface === 'rock' ? 640 : v.surface === 'dirt' ? 780 : v.surface === 'grass' ? 1520 : 1120
    set(this.gravelFilter.frequency, surfFreq)
    const roll = drive && v.surface !== 'sand' ? data.environment * clamp(rate / 15) * 0.24 : 0
    set(
      this.gravel.gain,
      loose
        ? roll *
            (v.surface === 'mud' ? 0.34 : v.surface === 'rock' ? 0.38 : v.surface === 'dirt' ? 0.22 : v.surface === 'grass' ? 0.16 : 0.32) *
            (0.8 + 0.2 * Math.sin(v.travel * 6))
        : 0,
    )
    set(this.spray.gain, (data.weather >= 2 && data.weather <= 4) || v.surface === 'mud' ? roll * 0.24 : 0)
    // Positional ambient soundscape: coastal ocean surf, river/waterfall rush, forest breeze & rain patter
    const envGain = data.environment * (inTunnel ? 0.25 : 1)
    const u = local(v.s)
    const swell = 0.5 + 0.5 * Math.sin(a.currentTime * 0.38)
    set(this.surfFilter.frequency, 210 + 290 * swell)
    set(this.surf.gain, coast(u) ? envGain * (0.048 + 0.038 * swell) : 0)
    const fallBoost = Math.max(0, 1 - Math.abs(u - 11200) / 140)
    set(this.waterfall.gain, river(u) ? envGain * (0.018 + 0.088 * fallBoost) : 0)
    const raining = data.weather >= 2 && data.weather <= 4
    set(this.rainBed.gain, raining ? envGain * (data.weather === 4 ? 0.085 : data.weather === 3 ? 0.068 : 0.038) : 0)
    set(this.breeze.gain, !inTunnel ? envGain * (0.012 + (data.weather === 9 ? 0.052 : 0)) : 0)
    set(
      this.wind.gain,
      drive
        ? (v.surface === 'sand' ? 0 : 0.52) *
            data.environment *
            (rate * 0.0027 + (data.weather >= 2 && data.weather <= 4 ? 0.11 : 0.005))
        : 0,
    )
    set(
      this.squeal.gain,
      drive && !loose ? clamp(v.slip * 4 - 0.19 + clamp(-v.ax / 10) * 0.28) * data.engine * 0.49 : 0,
    )
    if (this.lastGear !== v.gear && drive) this.fx(0, 0.09, 0.29)
    this.lastGear = v.gear
  }
}
