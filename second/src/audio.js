// A score in D flat. Middle C = 60. Each row gives a bass and the voices above it.
const VOICINGS = {
  home: [37, 44, 53, 56, 63, 65],
  east: [41, 49, 56, 61, 63, 68],
  sky: [42, 49, 53, 58, 61, 68],
  drift: [44, 51, 54, 58, 61, 63],
  tide: [44, 51, 56, 60, 63, 70],
  dive: [34, 41, 49, 56, 60, 65],
  deep: [34, 41, 49, 53, 56, 61],
  west: [39, 46, 54, 58, 61, 65],
  still: [41, 48, 53, 56, 63, 68],
  open: [32, 44, 49, 56, 61, 63],
  lost: [34, 41, 48, 53, 60, 63],
  floor: [30, 42, 49, 53, 56, 61],
}

// Eight pulses per measure. A zero leaves room for the previous note to decay.
// The top line keeps trying to land on D flat. The answer arrives in the sixth movement.
const PARTS = [
  [
    ['home', 68, 0, 0, 65, 0, 0, 63],
    ['sky', 0, 0, 61, 63, 0, 0, 65],
    ['dive', 60, 0, 0, 61, 0, 0, 56],
    ['drift', 58, 0, 0, 0, 63],
    ['east', 65, 0, 68, 0, 0, 0, 72],
    ['sky', 70, 0, 0, 68, 0, 0, 65],
    ['west', 63, 0, 0, 0, 61, 0, 58],
    ['tide', 60, 0, 0, 0, 63],
  ],
  [
    ['west', 70, 0, 65, 0, 0, 61, 0, 63],
    ['east', 68, 0, 65, 0, 0, 61, 0, 63],
    ['sky', 65, 0, 61, 0, 0, 58, 0, 56],
    ['drift', 58, 0, 0, 63, 0, 0, 68],
    ['dive', 72, 0, 68, 0, 0, 65, 0, 63],
    ['sky', 70, 0, 65, 0, 0, 61, 0, 58],
    ['west', 61, 0, 0, 63, 0, 0, 65],
    ['still', 68, 0, 0, 0, 0, 63],
  ],
  [
    ['dive', 77, 0, 80, 0, 72, 0, 0, 68],
    ['east', 73, 0, 0, 75, 0, 0, 80],
    ['west', 82, 0, 77, 0, 73, 0, 0, 70],
    ['drift', 75, 0, 0, 73, 0, 0, 70],
    ['sky', 77, 0, 80, 0, 85, 0, 0, 82],
    ['still', 84, 0, 0, 80, 0, 0, 75],
    ['dive', 77, 0, 72, 0, 68, 0, 0, 65],
    ['lost', 72, 0, 0, 0, 75],
  ],
  [
    ['deep', 65, 0, 0, 61, 0, 0, 56],
    ['sky', 0, 58, 0, 0, 53],
    ['west', 0, 0, 54, 0, 58],
    ['still', 56],
    ['dive', 0, 63, 0, 65, 0, 0, 60],
    ['floor', 0, 61, 0, 0, 58],
    ['west', 54, 0, 0, 0, 53],
    ['lost'],
  ],
  [
    ['lost'],
    ['open', 0, 0, 0, 0, 63],
    ['floor'],
    ['dive', 0, 0, 65],
    ['lost'],
    ['still'],
    ['sky', 0, 0, 0, 0, 68],
    ['open'],
  ],
  [
    ['sky', 75, 0, 77, 0, 0, 0, 73],
    ['home', 68, 0, 0, 0, 65, 0, 68],
    ['dive', 72, 0, 73, 0, 0, 0, 77],
    ['tide', 75, 0, 0, 0, 72, 0, 68],
    ['sky', 70, 0, 73, 0, 77, 0, 80],
    ['east', 77, 0, 0, 73, 0, 0, 68],
    ['west', 70, 0, 65, 0, 63, 0, 61],
    ['home', 61, 0, 0, 0, 0, 0, 68],
  ],
]
const STEP = [0.46, 0.345, 0.32, 0.533, 0.65, 0.405]
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))
const freq = (n) => 440 * 2 ** ((n - 69) / 12)
const panPositions = [0, -0.15, 0.44, -0.56, 0.24, -0.26]

function gain(ctx, dest, value) {
  const g = ctx.createGain()
  g.gain.value = value
  g.connect(dest)
  return g
}

function pan(ctx, dest, value) {
  const p = ctx.createStereoPanner()
  p.pan.value = clamp(value, -1, 1)
  p.connect(dest)
  return p
}

function filter(ctx, dest, type, frequency, q = 0.7) {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  f.Q.value = q
  f.connect(dest)
  return f
}

function envelope(ctx, dest, t, level, attack, hold, decay) {
  const g = gain(ctx, dest, 0)
  const a = g.gain
  a.setValueAtTime(0, t)
  a.linearRampToValueAtTime(level, t + attack)
  if (hold > 0) a.linearRampToValueAtTime(level * 0.87, t + attack + hold)
  const end = t + attack + hold + decay
  a.exponentialRampToValueAtTime(0.000001, end)
  a.linearRampToValueAtTime(0, end + 0.005)
  return g
}

function oscillator(ctx, dest, hz, wave) {
  const o = ctx.createOscillator()
  if (wave) o.setPeriodicWave(wave)
  o.frequency.value = hz
  o.connect(dest)
  return o
}

function lfo(ctx, param, hz, range) {
  const o = oscillator(ctx, gain(ctx, param, range), hz)
  o.start()
}

function wave(ctx, amplitudes, phases) {
  const real = new Float32Array(amplitudes.length + 1)
  const imag = real.slice()
  amplitudes.forEach((v, i) => {
    real[i + 1] = v * Math.sin(phases?.[i] || 0)
    imag[i + 1] = v * Math.cos(phases?.[i] || 0)
  })
  return ctx.createPeriodicWave(real, imag)
}

function room(ctx, dest, noise) {
  // A short cluster of hull reflections precedes a long, dark, diffuse tail.
  const reverb = ctx.createConvolver()
  const ir = ctx.createBuffer(2, Math.ceil(3.65 * ctx.sampleRate), ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch)
    let brown = 0,
      power = 0
    for (let i = Math.floor(ctx.sampleRate * 0.024); i < data.length; i++) {
      const t = i / ctx.sampleRate
      brown += (noise() - brown) * 0.32
      data[i] = brown * Math.exp(-2.15 * t) * Math.min(1, t * 16)
      power += data[i] ** 2
    }
    const norm = 1 / Math.sqrt(power)
    for (let i = 0; i < data.length; i++) data[i] *= norm
    for (const [time, v] of [
      [0.043, 0.28],
      [0.071, -0.21],
      [0.118, 0.18],
      [0.226, 0.11],
    ]) {
      data[Math.floor((time + noise() * 0.007) * ctx.sampleRate)] += v
    }
  }
  reverb.normalize = false
  reverb.buffer = ir
  reverb.connect(dest)
  return filter(ctx, reverb, 'highpass', 218)
}

export class Sound {
  constructor({ context, now, seed = 8147 } = {}) {
    this.ctx = context
    this.now = now ?? (() => this.ctx.currentTime)
    this.volume = 0.8
    this.enabled = false
    this.visible = true
    this.progress = 0
    this.x = 0
    this.scene = -1
    this.next = 0
    this.fading = []
    this.lastMix = -Infinity
    this.due = {}
    this.random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 4294967296
    }
  }

  async enable() {
    clearTimeout(this.suspendTimer)
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
      this.ctx ??= new Audio()
      const ctx = this.ctx
      this.offline = typeof ctx.startRendering === 'function'
      const ready = !this.offline && ctx.state !== 'running' ? ctx.resume() : null
      if (!this.output) this.build()
      this.enabled = true
      this.applyVolume()
      if (ready) await ready
      return this.enabled && (this.offline || ctx.state === 'running')
    } catch {
      this.enabled = false
      return false
    }
  }

  mute() {
    this.enabled = false
    this.applyVolume()
  }

  visibility(visible) {
    this.visible = visible
    if (!this.enabled) return
    if (visible) void this.enable()
    else this.applyVolume()
  }

  setVolume(value) {
    value = Number(value)
    if (!Number.isFinite(value)) return
    this.volume = clamp(value, 0, 1)
    this.applyVolume()
  }

  applyVolume() {
    if (!this.output) return
    const active = this.enabled && this.visible
    this.output.gain.setTargetAtTime(active ? this.volume : 0, this.now(), 0.025)
    if (!active && !this.offline) {
      clearTimeout(this.suspendTimer)
      this.suspendTimer = setTimeout(() => {
        if (!this.enabled || !this.visible) this.ctx.suspend().catch(() => {})
      }, 180)
    }
  }

  build() {
    const ctx = this.ctx
    const noise = () => this.random() * 2 - 1
    const hiss = ctx.createBuffer(1, 5 * ctx.sampleRate, ctx.sampleRate)
    const buf = hiss.getChannelData(0)
    for (let i = 0; i < buf.length; i++) buf[i] = noise()
    this.hiss = hiss

    this.output = gain(ctx, ctx.destination, 0)
    const limit = ctx.createWaveShaper()
    const curve = new Float32Array(4097)
    for (let i = 0; i < curve.length; i++) curve[i] = 0.875 * Math.tanh((i - 2048) / 1720)
    limit.curve = curve
    limit.connect(this.output)
    const glue = ctx.createDynamicsCompressor()
    glue.threshold.value = -15
    glue.knee.value = 12
    glue.ratio.value = 3
    glue.attack.value = 0.016
    glue.release.value = 0.33
    glue.connect(limit)
    const dry = filter(ctx, gain(ctx, glue, 0.74), 'highpass', 34)
    const wet = room(ctx, gain(ctx, dry, 0.328), noise)
    this.mix = gain(ctx, dry, 1)
    this.mix.connect(wet)
    this.music = gain(ctx, this.mix, 1)

    // Sonar returns from two distant surfaces, separated in stereo and time.
    this.radio = gain(ctx, this.mix, 1)
    for (const dir of [-1, 1]) {
      const tap = ctx.createDelay()
      tap.delayTime.value = dir === 1 ? 0.693 : 0.345
      this.radio.connect(tap)
      tap.connect(
        filter(ctx, gain(ctx, pan(ctx, this.mix, dir * 0.68), dir === 1 ? 0.105 : 0.18), 'lowpass', 1380),
      )
    }
    this.keys = wave(ctx, [1, 0.32, 0.15, 0.047, 0.026, 0.025])
    this.string = wave(
      ctx,
      [1, 0.46, 0.31, 0.24, 0.19, 0.1, 0.095, 0.08, 0.067, 0.039, 0.062, 0.045, 0.029, 0.017, 0.016, 0.008],
      Array.from({ length: 16 }, () => noise() * 3),
    )
    this.swell = wave(ctx, [1, 0.64, 0.09, 0.13, 0.02, 0.06])
    this.throat = wave(ctx, [1, 0.74, 0.21, 0.46, 0.31, 0.14, 0.19, 0.09, 0.17, 0.035, 0.049, 0.041])

    // Inside the pressure hull. The upper layer opens at the surface.
    this.surf = []
    for (const dir of [-1, 1]) {
      const g = gain(ctx, pan(ctx, dry, dir * 0.87), 0)
      const f = filter(ctx, g, 'bandpass', 520, 0.42)
      const amp = gain(ctx, f, 0.56)
      lfo(ctx, amp.gain, 0.112 + dir * 0.012, 0.24)
      this.noise(amp, 0)
      this.surf.push({ g, f })
    }
    this.ignition = gain(ctx, dry, 1)
    const motor = gain(ctx, this.ignition, 0.047)
    lfo(ctx, motor.gain, 2.07, 0.01)
    this.motor = filter(ctx, motor, 'lowpass', 115)
    this.noise(this.motor, 0)
    this.rush = gain(ctx, dry, 0)
    this.rushPan = pan(ctx, this.rush, 0)
    this.jet = filter(ctx, this.rushPan, 'bandpass', 440, 0.94)
    this.noise(this.jet, 0)
    this.bubbleTime = 0
  }

  noise(dest, time, duration) {
    const node = this.ctx.createBufferSource()
    node.buffer = this.hiss
    node.loop = true
    node.connect(dest)
    node.start(time, this.random() * 4)
    if (duration) node.stop(time + duration)
  }

  tick(progress, speed, mouseX) {
    this.progress = clamp(progress || 0, 0, 6)
    this.x = clamp(mouseX || 0, -1, 1)
    if (!this.enabled || !this.visible || !this.output) return
    const t = this.now()
    const act = Math.min(Math.round(this.progress), 5)
    if (act !== this.scene && t >= (this.changeAt ?? 0)) {
      if (this.lane) {
        this.lane.gain.setTargetAtTime(0, t, 0.59)
        if (!this.offline) this.fading.push({ lane: this.lane, until: t + 5.9 })
      }
      if (act !== 5 && this.codaBus) this.clearCoda(t)
      this.ignition.gain.setTargetAtTime(act === 4 ? 0 : 1, t, 0.15)
      this.lane = gain(this.ctx, this.music, 0)
      this.lane.gain.setTargetAtTime(1, t, 0.12)
      if (this.scene !== -1) this.pressure(t, act > this.scene, act === 5)
      this.scene = act
      this.step = 0
      this.next = t + 0.018
      this.changeAt = t + 0.27
    }

    // Retire old routes on the audio clock, even when a hidden tab paused mid-fade.
    while (this.fading.length && this.fading[0].until < t) this.fading.shift().lane.disconnect()
    if (this.next < t - 0.14) this.next = t + 0.008
    while (this.next <= t + 0.14) {
      this.playStep(Math.max(t, this.next))
      this.next += STEP[this.scene]
      this.step++
    }
    if (t - this.lastMix < 0.042) return
    const flow = Math.min(1, Math.abs(speed || 0) * 1.4)
    const daylight = clamp(Math.max(1 - this.progress, this.progress - 4), 0, 1)
    const depth = clamp(this.progress * 0.24, 0, 1) * (1 - daylight)
    if (this.lastProgress !== this.progress) {
      this.lastProgress = this.progress
      for (const { g, f } of this.surf) {
        g.gain.setTargetAtTime(0.049 + daylight * 0.06 - depth * 0.018, t, 0.24)
        f.frequency.setTargetAtTime(200 + daylight * 1240 - depth * 80, t, 0.37)
      }
    }
    this.motor.frequency.setTargetAtTime(144 - depth * 51 + flow * 170, t, 0.17)
    this.jet.frequency.setTargetAtTime(255 + flow * (speed > 0 ? 430 : 950), t, 0.16)
    this.rush.gain.setTargetAtTime(flow * 0.17, t, 0.119)
    this.rushPan.pan.setTargetAtTime(this.x * 0.8, t, 0.2)
    if (flow > 0.09 && this.bubbleTime < t) {
      this.bubbles(t, flow)
      this.bubbleTime = t + 0.22 + this.random() * 0.86 - flow * 0.14
    }
    this.lastMix = t
  }

  playStep(t) {
    const act = this.scene
    const step = this.step
    const beat = step % 8
    const bar = Math.floor(step / 8) % 8
    const cycle = Math.floor(step / 64)
    const row = PARTS[act][bar]
    const notes = VOICINGS[row[0]]
    const length = STEP[act] * 8
    const top = row[beat + 1]
    const lane = this.lane
    const v = [0.075, 0.068, 0.053, 0.056, 0.029, 0.106][act]
    if (beat === 0) {
      this.bow(t, notes[0], length, [0.091, 0.085, 0.075, 0.072, 0.056, 0.12][act], 0)
      for (let i = 1; i < (act === 4 ? 3 : 6); i++) {
        const start = t + 0.047 * i + this.random() * 0.18
        this.bow(start, notes[i], length * (0.84 + this.random() * 0.12), v * (i < 3 ? 0.81 : 0.59), i)
      }
      if (act !== 4) this.key(t, notes[0] + 12, v * 1.25, 0.03, 4.1)
      if (act === 5 && bar % 2 === 0) this.key(t + 0.054, notes[1] + 12, 0.064, -0.28, 4)
    }
    if (cycle % 3 === 1 && act !== 4 && beat === 5) {
      const reply = notes[bar % 2 ? 3 : 4] + 12
      this.key(t, reply, v * 0.71, bar % 2 ? -0.48 : 0.48, 4.25, true)
    }
    if (top && !(cycle % 3 === 2 && beat > 0 && bar % 2 === 0)) {
      const accent = 1 - 0.14 * this.random() + (beat === 0 ? 0.1 : 0)
      const piano = top + (cycle % 2 && beat === 0 && act === 3 ? 12 : 0)
      this.key(
        t + 0.009 * this.random(),
        piano,
        v * 1.64 * accent,
        (piano - 65) / 48,
        act === 1 ? 2.1 : 4.4,
        act === 2,
      )
      if (act === 5 || (act === 0 && (beat === 0 || beat === 3))) {
        const next = row.slice(beat + 2).findIndex(Boolean)
        const duration = STEP[act] * (next < 0 ? 8 - beat : next + 1)
        this.bow(t, top, duration, act === 5 ? 0.08 : 0.035, 6)
      }
    }
    if (act === 1 || act === 5) {
      const index = (beat + 2 * (cycle % 2)) % 8
      const middle = notes[[1, 2, 4, 3, 1, 3, 5, 2][index]]
      this.key(t + (beat % 2 ? 0.02 : 0), middle, v * (beat % 2 ? 0.53 : 0.37), (index - 3) * -0.13, 1.74)
    }
    if (act === 2 && beat % 2) {
      const glass = notes[2 + ((beat + bar + cycle) % 4)] + 24
      this.key(t, glass, 0.031, this.random() * 1.7 - 0.85, 3, true)
    }
    if (act === 3 || act === 1) {
      if (beat === 0 || beat === 5) this.knock(t, lane, act === 3 ? 0.78 : 1.32, 0.041)
    }
    if (act === 4 && beat === 0 && !(bar % 2)) {
      this.knock(t, lane, 0.55, 0.071)
      this.knock(t + 0.25, lane, 0.46, 0.04)
    }
  }

  vibrato(o, index, t, end) {
    // Finite modulation keeps old scenes independent of the permanent ocean bed.
    const depth = gain(this.ctx, o.detune, 4 + index * 1.6)
    const src = oscillator(this.ctx, depth, [4.21, 4.67, 5.21, 5.51][index])
    src.start(t)
    src.stop(end)
  }

  bow(t, note, duration, level, part) {
    const ctx = this.ctx
    const lead = part === 6
    const attack = lead ? Math.min(0.24, duration * 0.4) : Math.min(duration * 0.52, part === 0 ? 0.42 : 1.35)
    const tone = part === 0 ? this.swell : this.string
    const hz = freq(note)
    const bus = pan(ctx, this.lane, lead ? -0.09 : panPositions[part])
    const color = [1050, 1250, 940, 520, 345, 1920][this.scene]
    const shade = filter(ctx, bus, 'lowpass', Math.max(color, hz * 1.7), 0.52)
    shade.frequency.setValueAtTime(Math.max(color * 0.54, hz * 1.1), t)
    shade.frequency.linearRampToValueAtTime(Math.max(color, hz * 1.9), t + attack)
    shade.frequency.linearRampToValueAtTime(Math.max(color * 0.52, hz * 1.1), t + duration)
    const e = envelope(ctx, shade, t, level, attack, duration - attack, lead ? 1.22 : 3.7)
    for (let i = 0; i < 2; i++) {
      const o = oscillator(ctx, gain(ctx, e, 0.6), hz, tone)
      const cents = (i ? -1 : 1) * (2.1 + this.random() * 5.2)
      const delay = 0.012 * i
      o.detune.setValueAtTime(cents - (lead ? 19 : 6), t)
      o.detune.linearRampToValueAtTime(cents, t + attack * 0.65)
      o.detune.linearRampToValueAtTime(cents + this.random() * 4 - 2, t + duration)
      const end = t + duration + (lead ? 1.25 : 3.75)
      if (part) this.vibrato(o, (part + 2 * i) % 4, t, end)
      o.start(t + delay)
      o.stop(end)
    }
  }

  key(t, note, level, position, length, glass = false) {
    const ctx = this.ctx
    const bus = pan(ctx, this.lane, position)
    const hz = freq(note)
    const high = glass ? 2.758 : 2.003
    for (const [ratio, weight, decay] of [
      [1, 1, 1],
      [1.0031, 0.36, 0.87],
      [high, glass ? 0.26 : 0.21, 0.52],
      [glass ? 4.02 : 4.027, 0.089, 0.22],
    ]) {
      const d = length * decay
      const g = envelope(ctx, bus, t, level * weight, glass ? 0.03 : 0.008, 0, d)
      const o = oscillator(ctx, g, hz * ratio, ratio === 1 && !glass ? this.keys : null)
      if (this.scene === 3) this.vibrato(o, 0, t, t + d + 0.05)
      o.start(t)
      o.stop(t + d + 0.05)
    }
    if (!glass)
      this.noise(filter(ctx, envelope(ctx, bus, t, level * 0.25, 0.001, 0, 0.087), 'lowpass', 930), t, 0.1)
  }

  knock(t, bus, scale, level) {
    const ctx = this.ctx
    const g = envelope(ctx, bus, t, level, 0.003, 0, 0.73)
    const o = oscillator(ctx, g, 206 * scale, this.swell)
    o.frequency.setTargetAtTime(97 * scale, t, 0.027)
    o.start(t)
    o.stop(t + 0.78)
    this.noise(
      filter(ctx, envelope(ctx, bus, t, level, 0.001, 0, 0.141), 'bandpass', 1470 * scale, 1.2),
      t,
      0.16,
    )
  }

  bubbles(t, power) {
    const ctx = this.ctx
    const bus = pan(ctx, this.mix, this.random() * 1.7 - 0.85)
    const count = 1 + Math.ceil(this.random() * 4)
    for (let i = 0; i < count; i++) {
      const hz = 290 + this.random() ** 1.8 * 1430
      const g = envelope(ctx, bus, t, 0.009 * power, 0.003, 0, 0.096)
      const o = oscillator(ctx, g, hz)
      o.frequency.setValueAtTime(hz, t)
      o.frequency.exponentialRampToValueAtTime(hz * 1.56, t + 0.053)
      o.start(t)
      o.stop(t + 0.117)
      t += this.random() * 0.09
    }
  }

  pressure(t, descent, dawn) {
    const ctx = this.ctx
    const env = envelope(ctx, this.mix, t, 0.093, 0.18, 0.06, 2.68)
    const o = oscillator(ctx, env, descent && !dawn ? 131 : 43, this.swell)
    o.frequency.setValueAtTime(descent && !dawn ? 131 : 43, t)
    o.frequency.exponentialRampToValueAtTime(dawn ? 92.5 : descent ? 42 : 130, t + 0.91)
    o.start(t)
    o.stop(t + 2.97)
    const rush = filter(ctx, env, 'bandpass', descent ? 1200 : 340, 0.54)
    rush.frequency.setValueAtTime(descent ? 1200 : 340, t)
    rush.frequency.exponentialRampToValueAtTime(dawn ? 3300 : descent ? 150 : 1440, t + 0.68)
    this.noise(rush, t, 3)
  }

  // Return the attack time, or null for a muted or overlapping repeat.
  attack(id, lockout) {
    if (!this.enabled || !this.visible || !this.output) return null
    const t = this.now()
    if (this.due[id] > t + 0.00001) return null
    this.due[id] = t + lockout
    return t
  }

  beacon(t, note, long, power, x, output = this.radio) {
    const ctx = this.ctx
    const archive = this.scene === 3
    const radio = archive ? filter(ctx, filter(ctx, output, 'lowpass', 1490), 'highpass', 395) : output
    const bus = pan(ctx, radio, x)
    const hz = freq(note)
    const sustain = long ? 1.16 : 0.163
    this.knock(t, bus, 1.39, 0.068 * power)
    for (const [ratio, level, tail] of [
      [1, 0.175, 1.21],
      [2.002, 0.041, 0.54],
      [3.41, 0.017, 0.29],
      [0.5, 0.052, 1.36],
    ]) {
      const hold = ratio > 2 ? 0 : sustain
      const g = envelope(ctx, bus, t, level * power, 0.013, hold, tail)
      const o = oscillator(ctx, g, hz * ratio)
      if (archive) this.vibrato(o, 2, t, t + 0.027 + hold + tail)
      o.detune.setValueAtTime(82, t)
      o.detune.exponentialRampToValueAtTime(0.01, t + 0.042)
      o.start(t)
      o.stop(t + 0.027 + hold + tail)
    }
  }

  ping(strength = 1) {
    if (!(strength > 0)) return
    const t = this.attack('ping', 0.109)
    if (t !== null) this.beacon(t, 75, false, clamp(strength, 0, 1), this.x * 0.7)
  }

  call() {
    const t = this.attack('call', 2.1)
    if (t === null) return
    if (this.scene === 3) {
      // The wreck's recording carries the tape transport and the last few feet of leader.
      const ctx = this.ctx
      const tape = pan(ctx, this.mix, -0.16)
      this.knock(t, tape, 1.71, 0.11)
      const hiss = filter(ctx, envelope(ctx, tape, t, 0.071, 0.035, 2.18, 0.7), 'bandpass', 2040, 1.51)
      this.noise(hiss, t, 3)
      for (let i = 0; i < 19; i++) {
        const start = t + this.random() * 2.45
        this.noise(envelope(ctx, tape, start, this.random() * 0.029, 0.001, 0, 0.013), start, 0.016)
      }
      this.knock(t + 2.45, tape, 1.39, 0.09)
    }
    this.phrase(t, this.radio)
  }

  phrase(t, bus) {
    this.beacon(t, 75, false, 1, -0.07, bus)
    this.beacon(t + 0.46, 77, false, 1, 0.07, bus)
    this.beacon(t + 0.92, 73, true, 0.97, 0, bus)
  }

  answer() {
    const t = this.attack('answer', 3.1)
    if (t === null) return
    this.song(t, 51, 0.55, 0.205, -0.37)
    this.song(t + 0.61, 53, 0.55, 0.206, -0.13)
    this.song(t + 1.22, 49, 1.94, 0.235, 0.22)
    this.song(t + 1.45, 37, 1.86, 0.158, -0.32)
    this.song(t + 1.89, 56, 1.19, 0.103, 0.65)
  }

  song(t, note, length, amp, x, output = this.radio) {
    // Pitch bends and moving formants turn the mechanical call into breath.
    const ctx = this.ctx
    const hz = freq(note)
    const bus = pan(ctx, output, x)
    bus.pan.setValueAtTime(x, t)
    bus.pan.linearRampToValueAtTime(x - 0.23, t + length)
    const g = envelope(ctx, bus, t, amp, length * 0.32, length * 0.46, length * 0.8 + 0.56)
    const voice = filter(ctx, g, 'lowpass', 1150, 1.03)
    const lips = filter(ctx, voice, 'peaking', 325, 2.2)
    lips.gain.value = 5
    lips.frequency.setValueAtTime(325, t)
    lips.frequency.exponentialRampToValueAtTime(606, t + length * 0.41)
    lips.frequency.exponentialRampToValueAtTime(243, t + length * 1.17)
    voice.frequency.setValueAtTime(330, t)
    voice.frequency.exponentialRampToValueAtTime(1090, t + length * 0.39)
    voice.frequency.exponentialRampToValueAtTime(203, t + length * 1.16)
    const o = oscillator(ctx, lips, hz, this.throat)
    const quiver = oscillator(ctx, gain(ctx, o.detune, 23), 2.8 + this.random() * 0.72)
    o.frequency.setValueAtTime(hz * 0.72, t)
    o.frequency.exponentialRampToValueAtTime(hz * 1.048, t + length * 0.33)
    o.frequency.exponentialRampToValueAtTime(hz * 0.991, t + length * 0.53)
    o.frequency.exponentialRampToValueAtTime(hz * 1.016, t + length * 0.744)
    o.frequency.exponentialRampToValueAtTime(hz * 0.55, t + length * 1.26)
    const end = t + length * 1.61 + 0.59
    quiver.start(t)
    quiver.stop(end)
    o.start(t)
    o.stop(end)
    this.noise(filter(ctx, gain(ctx, lips, 0.17), 'bandpass', hz * 3.7, 1.81), t, end - t)
  }

  clearCoda(t) {
    if (!this.codaBus) return
    this.codaBus.gain.setTargetAtTime(0, t, 0.038)
    if (!this.offline) this.fading.push({ lane: this.codaBus, until: t + 0.4 })
    this.codaBus = null
    this.music.gain.cancelScheduledValues(t)
    this.music.gain.setTargetAtTime(1, t, 0.22)
  }

  coda(type) {
    const t = this.attack('coda', 0.11)
    if (t === null) return
    this.clearCoda(t)
    const bus = (this.codaBus = gain(this.ctx, this.radio, 1))
    const extra = type === 'add'
    // Pull the ensemble back so every tap from the calf has its own space.
    this.music.gain.setTargetAtTime(extra ? 0.3 : 0.045, t, 0.16)
    this.music.gain.setTargetAtTime(1, t + (extra ? 5.98 : 3.21), 0.68)
    if (extra) {
      this.phrase(t, bus)
      this.beacon(t + 2.3, 80, false, 0.85, 0.06, bus)
    }
    const start = t + (extra ? 3.05 : 1.12)
    const calf = (offset, note, length, side) => {
      this.knock(start + offset, pan(this.ctx, bus, side), 1.74, 0.124)
      this.song(start + offset, note, length, 0.205, side, bus)
    }
    calf(0, 63, 0.38, 0.42)
    calf(0.46, 65, 0.38, 0.29)
    calf(0.92, 61, 1.17, 0.16)
    if (extra) {
      calf(2.2, 68, 0.32, 0.32)
      calf(2.58, 73, 0.49, 0.57)
    }
  }

  chime() {
    const t = this.attack('ui', 0.08)
    if (t === null) return
    this.knock(t, this.mix, 2.66, 0.048)
    const o = oscillator(this.ctx, envelope(this.ctx, this.mix, t, 0.024, 0.002, 0, 0.461), freq(80))
    o.start(t)
    o.stop(t + 0.5)
  }
}
