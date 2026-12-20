// Five modes of one pentatonic family. Notes are relative to each bass.
// Each row also sets a partial of the struck shell and the breath's formant.
const modes = [
  { bass: 73.416, steps: [0, 3, 5, 7, 10], partial: 3.01, air: 920, reply: [8, 11, 10] }, // D
  { bass: 49.0, steps: [0, 2, 5, 7, 10], partial: 4.18, air: 1780, reply: [13, 12, 8] }, // G
  { bass: 55.0, steps: [0, 3, 5, 8, 10], partial: 2.01, air: 1250, reply: [8, 10, 13] }, // A
  { bass: 65.406, steps: [0, 2, 5, 7, 9], partial: 2.99, air: 690, reply: [10, 8, 6] }, // C
  { bass: 87.307, steps: [0, 2, 4, 7, 9], partial: 5.03, air: 2100, reply: [11, 13, 15] }, // F
]

function pitch({ bass, steps }, step) {
  return bass * 2 ** (Math.floor(step / 5) + steps[step % 5] / 12)
}
const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n))
const rand = (a, b) => a + (b - a) * Math.random()

// Render a mono friction source and a pair of decorrelated room responses.
// The first 23 ms stay clear so the note's attack keeps its location.
function texture(ctx, space) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(space ? 2 : 1, Math.ceil(rate * (space ? 1.8 : 2.3)), rate)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const samples = buffer.getChannelData(c)
    let velvet = 0
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate
      const grain = rand(-1, 1)
      velvet += (grain - velvet) * 0.28
      samples[i] = space ? (t < 0.023 ? 0 : velvet * Math.exp(-3.95 * t)) : grain
    }
    if (space) {
      for (const early of [0.027, 0.045, 0.083]) samples[Math.floor(rate * (early + 0.004 * c))] += 2
    }
  }
  return buffer
}

function gain(output, value) {
  const node = output.context.createGain()
  node.gain.value = value
  node.connect(output)
  return node
}

function position(output, x) {
  const node = output.context.createStereoPanner()
  node.pan.value = clamp(x, -0.92, 0.92)
  node.connect(output)
  return node
}

function resonator(output, frequency, q, type = 'bandpass') {
  const node = output.context.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  node.connect(output)
  return node
}

function oscillator(output, hz, wave) {
  const node = output.context.createOscillator()
  node.frequency.value = hz
  if (wave) node.setPeriodicWave(wave)
  node.connect(output)
  return node
}

function modulate(node, target, hz, depth) {
  const scale = node.context.createGain()
  scale.gain.value = depth
  scale.connect(node[target])
  oscillator(scale, hz).start()
}

function envelope(output, time, attack, release, level) {
  const g = gain(output, 0)
  g.gain.setValueAtTime(0, time)
  g.gain.linearRampToValueAtTime(level, time + attack)
  g.gain.exponentialRampToValueAtTime(0.00001, time + attack + release)
  return g
}

// Short notes and long sweeps share a decay envelope. The optional pitch
// ramp is exponential so a given time interval travels a musical interval.
function ring(output, time, hz, level, attack, release, end = hz) {
  const osc = oscillator(envelope(output, time, attack, release, level), hz)
  if (hz !== end) {
    osc.frequency.setValueAtTime(hz, time)
    osc.frequency.exponentialRampToValueAtTime(end, time + Math.max(0.045, attack))
  }
  osc.start(time)
  osc.stop(time + attack + release)
}

function noise(output, buffer) {
  const source = output.context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.connect(output)
  return source
}

function brush(output, buffer, t, start, finish, level, attack, release, q) {
  const filter = resonator(envelope(output, t, attack, release, level), start, q)
  filter.frequency.setValueAtTime(start, t)
  filter.frequency.exponentialRampToValueAtTime(finish, t + attack + release * 0.22)
  const source = noise(filter, buffer)
  source.start(t, rand(0, 2))
  source.stop(t + attack + release)
}

function mix(ctx) {
  const master = gain(ctx.destination, 0)
  // Straight through below 0.68, soft ceiling at 0.9 for overlapping tails.
  const safety = ctx.createWaveShaper()
  safety.curve = Float32Array.from({ length: 4097 }, (_, i) => {
    const x = i / 2048 - 1
    return Math.abs(x) < 0.68 ? x : Math.sign(x) * (0.68 + 0.22 * Math.tanh((Math.abs(x) - 0.68) / 0.22))
  })
  safety.connect(master)
  const dynamics = ctx.createDynamicsCompressor()
  dynamics.threshold.value = -14
  dynamics.knee.value = 9
  dynamics.ratio.value = 4
  dynamics.attack.value = 0.004
  dynamics.release.value = 0.25
  dynamics.connect(safety)

  const bus = gain(dynamics, 1)
  const space = ctx.createConvolver()
  space.buffer = texture(ctx, true)
  space.connect(gain(dynamics, 0.66))
  bus.connect(space)
  const wet = gain(space, 1)
  const echo = ctx.createDelay(1)
  echo.delayTime.value = 0.393
  echo.connect(resonator(gain(wet, 0.5), 2100, 0.55, 'lowpass'))
  const keys = gain(bus, 1)
  keys.connect(echo)
  keys.connect(wet)
  return { master, bus, keys }
}

// One low reed with moving overtones, and stereo upper strings beating
// at different rates. Independent LFOs keep the room moving at rest.
function choir(bus, mode) {
  const ctx = bus.context
  const wave = ctx.createPeriodicWave(
    new Float32Array(8),
    new Float32Array([0, 1, 0.35, 0.15, 0.04, 0.045, 0.018, 0.012]),
  )
  return [
    [0, 0, 0.066, 0],
    [5, -0.39, 0.037, -4],
    [5, 0.42, 0.037, 5],
    [3, 0.58, 0.026, 2],
    [8, -0.55, 0.02, -3],
    [11, 0.32, 0.01, 4],
  ].map(([step, x, level, detune], i) => {
    const voice = gain(position(bus, x), level)
    const osc = oscillator(voice, pitch(mode, step), i < 3 ? wave : null)
    osc.detune.value = detune
    modulate(voice, 'gain', 0.044 + 0.013 * i, level * (step > 5 ? 0.92 : 0.32))
    modulate(osc, 'detune', 0.091 + 0.032 * i, 1.8)
    osc.start()
    return { osc, step }
  })
}

export class Soundscape {
  constructor() {
    this.mode = modes[0]
    this.level = 0.7
    this.visible = true
    this.active = false
    this.request = 0
  }

  async enable(on) {
    const request = ++this.request
    if (!on) {
      this.active = false
      const ctx = this.ctx
      if (ctx) {
        this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
        this.ctx = null
        setTimeout(() => ctx.close().catch(() => {}), 90)
      }
      return false
    }
    try {
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
        Object.assign(this, mix(ctx))
        this.grain = texture(ctx, false)
        this.voices = choir(this.bus, this.mode)
        this.pan = position(this.bus, 0)
        this.air = gain(this.pan, 0)
        this.wind = resonator(this.air, this.mode.air, 1.9)
        noise(this.wind, this.grain).start()
        this.pressure = gain(this.pan, 0)
        this.bow = oscillator(this.pressure, pitch(this.mode, 8))
        modulate(this.bow, 'detune', 4.6, 5)
        this.bow.start()
        this.transition = null
        this.nextGrain = 0
        this.nextReply = 6.8
        this.lastMotion = this.lastStrike = this.lastHover = this.lastSecret = -10
      }
      await this.ctx.resume()
      if (request !== this.request) return this.active
      this.active = this.ctx.state === 'running'
      this.volume(this.level)
      if (this.active) {
        if (!this.visible) this.visibility(false)
        const t = this.ctx.currentTime
        for (const [i, step] of [5, 8, 11, 15].entries()) {
          ring(
            position(this.keys, (i - 1.5) * 0.25),
            t + i * 0.106,
            pitch(this.mode, step),
            0.085 - 0.015 * i,
            0.024 + 0.014 * i,
            3.4,
          )
        }
      }
      return this.active
    } catch {
      if (request === this.request) {
        this.active = false
        this.ctx?.close().catch(() => {})
        this.ctx = null
      }
      return false
    }
  }

  volume(value) {
    this.level = clamp(value)
    if (this.ctx) this.master.gain.setTargetAtTime(this.active ? this.level : 0, this.ctx.currentTime, 0.02)
  }

  visibility(visible) {
    this.visible = visible
    if (!this.active) return
    if (visible) this.ctx.resume().catch(() => {})
    else this.ctx.suspend().catch(() => {})
  }

  hover() {
    if (!this.active || !this.visible) return
    const t = this.ctx.currentTime
    if (t - this.lastHover < 0.085) return
    this.lastHover = t
    ring(this.bus, t, pitch(this.mode, 15), 0.024, 0.003, 0.172)
    brush(this.bus, this.grain, t, 3700, 2300, 0.045, 0.002, 0.046, 1.1)
  }

  strike(x, y, power) {
    if (!this.active || !this.visible) return
    const t = this.ctx.currentTime
    if (t - this.lastStrike < 0.044) return
    const spacing = t - this.lastStrike
    this.lastStrike = t
    this.nextReply = t + 5.8
    const p = clamp(power)
    const tap = position(this.keys, x * 0.83)
    const step = 6 + Math.round(clamp((1 + y) / 2) * 6 + Math.abs(x) * 2)
    const f = pitch(this.mode, step)
    const level = (0.048 + 0.11 * p) * clamp(spacing * 5, 0.42)
    // Felt, body, beating rim and a short inharmonic click at the tip.
    brush(tap, this.grain, t, 2100 + p * 1600, 820, level, 0.003, 0.151, 0.94)
    ring(tap, t, f * 1.012, level, 0.007, 2.8, f)
    ring(tap, t, f * 2.007, level * 0.32, 0.003, 1.38)
    ring(tap, t, f * this.mode.partial, level * p * 0.22, 0.002, 0.64)
  }

  motion(x, y, speed, press, zoom) {
    if (!this.active || !this.visible) return
    const t = this.ctx.currentTime
    if (t - this.lastMotion < 0.023) return
    this.lastMotion = t
    const close = clamp((zoom - 1) / 2)
    x = clamp(x, -1, 1)
    y = clamp(y, -1, 1)
    speed = clamp(speed)
    press = clamp(press)
    this.pan.pan.setTargetAtTime(x * 0.76, t, 0.054)
    this.wind.frequency.setTargetAtTime(this.mode.air * (1 + speed * 0.8 + close * 0.5 + y * 0.46), t, 0.09)
    this.air.gain.setTargetAtTime(0.015 + 0.14 * speed + 0.08 * press + 0.03 * close, t, 0.043)
    this.pressure.gain.setTargetAtTime(0.053 * press, t, 0.095)
    this.bow.frequency.setTargetAtTime(pitch(this.mode, 8) * (1 + y * 0.008), t, 0.15)

    // One audible scale for a cloud of visible ones. The distance between
    // successive ticks contracts as the brush accelerates.
    const flutter = speed * (0.33 + 0.67 * press)
    if (flutter > 0.13 && t > this.nextGrain) {
      const tip = position(this.bus, x * 0.77 + rand(-0.17, 0.17))
      brush(
        tip,
        this.grain,
        t,
        rand(4100, 6900),
        rand(1100, 2400),
        0.085 * flutter,
        0.002,
        rand(0.033, 0.101),
        2.4,
      )
      this.nextGrain = t + rand(0.041, 0.115) / flutter
    }

    // Leave a phrase of its own in the silence between played phrases.
    if (t > this.nextReply && speed < 0.04 && press < 0.02) {
      this.nextReply = t + rand(8, 15)
      const side = rand(-0.65, 0.65)
      this.mode.reply.forEach((step, i) => {
        ring(
          position(this.keys, side * (1 - i)),
          t + [0, 0.54, 1.37][i],
          pitch(this.mode, step),
          0.034 - i * 0.004,
          0.19,
          4.2,
        )
      })
    }
  }

  change(species) {
    const mode = (this.mode = modes[species] || modes[0])
    if (!this.active) return
    const t = this.ctx.currentTime
    this.nextReply = t + 7.4
    // Fade the previous gesture on interruption, including pending attacks.
    if (this.transition) this.transition.gain.setTargetAtTime(0, t, 0.035)
    const bloom = (this.transition = gain(this.keys, 1))
    for (const { osc, step } of this.voices) {
      osc.frequency.cancelScheduledValues(t)
      osc.frequency.setTargetAtTime(pitch(mode, step), t + 0.67, 0.18)
    }
    for (const side of [-1, 1]) {
      const rush = position(bloom, side * 0.68)
      rush.pan.setValueAtTime(side * 0.68, t)
      rush.pan.linearRampToValueAtTime(-side * 0.75, t + 1.56)
      brush(rush, this.grain, t, 210, mode.air * 2.1, 0.38, 0.83 + 0.054 * side, 1.31, 0.75)
      brush(rush, this.grain, t + 0.7, 2600, 180, 0.26, 0.255, 1.77, 0.58)
      for (let i = 1; i < 8; i++) {
        brush(
          rush,
          this.grain,
          t + i * 0.102 + rand(0, 0.029),
          400 + 530 * i,
          850,
          0.025 * i,
          0.012,
          0.215,
          1.15,
        )
      }
    }
    ring(bloom, t + 0.1, mode.bass * 0.56, 0.19, 0.85, 4.4, mode.bass)
    ring(bloom, t + 0.935, 142, 0.23, 0.057, 2.4, 46)
    for (const [i, step] of [10, 8, 12, 13, 15].entries()) {
      ring(
        position(bloom, (i - 2) * 0.33),
        t + 0.95 + 0.166 * i,
        pitch(mode, step),
        0.072 - 0.009 * i,
        0.042 + i * 0.033,
        3.4,
      )
    }
  }

  secret() {
    if (!this.active || !this.visible) return
    const t = this.ctx.currentTime
    if (t - this.lastSecret < 2.5) return
    this.lastSecret = t
    for (const [i, step] of [3, 5, 8, 11, 10, 13, 15, 12, 16, 13, 17, 18].entries()) {
      const arc = position(this.keys, Math.sin(i * 0.68) * 0.72)
      ring(arc, t + 0.102 * i, pitch(this.mode, step), 0.074 - i * 0.003, 0.019, 3.8)
    }
  }
}
