// Flat prints from the same atelier as the WebGL specimens. Work in specimen
// coordinates so projected gestures and keyboard strikes are identical.
const W = 1200,
  H = 900
const grid = 4
const accent = ['#ff5718', '#50bdff', '#bcd350', '#f181b5', '#ffb245']
const center = [4, -31, 79, -18, -22]
const { min, exp, sin, cos, PI, random } = Math
const clamp = (v, lo, hi) => min(hi, Math.max(lo, v))
const mix = (a, b, t) => a + (b - a) * t

function buffer(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}

function stamp() {
  const c = buffer(96, 96)
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.42, '#ffffffc0')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
  return c.canvas
}

// Downsample once and cache a soft silhouette for the paper shadow. Prepare a
// second tonal range from the same pigment samples for "paint with light".
function prepare(image) {
  const w = W / grid,
    h = H / grid
  const sample = buffer(w, h),
    shadow = buffer(w, h)
  sample.drawImage(image, 0, 0, w, h)
  shadow.shadowColor = 'rgba(40,17,0,.26)'
  shadow.shadowBlur = 6
  shadow.shadowOffsetX = w
  shadow.drawImage(sample.canvas, -w, 0)
  const source = sample.getImageData(0, 0, w, h)
  const pixels = source.data.slice()
  for (let i = 0; i < pixels.length; i += 4) {
    const shift = sin(((i / 4) % w) * 0.062 + Math.floor(i / (4 * w)) * 0.045)
    source.data[i] = pixels[i + 1] * 0.78 + 46 + shift * 45
    source.data[i + 1] = pixels[i + 2] * 0.82 + 61 - shift * 54
    source.data[i + 2] = pixels[i] * 0.74 + 65 + shift * 48
  }
  sample.putImageData(source, 0, 0)
  return { image, pixels, negative: sample.canvas, shadow: shadow.canvas }
}

export class Fallback {
  constructor(canvas, first) {
    this.ctx = canvas.getContext('2d')
    this.quality = 'Auto'
    this.zoom = 1
    this.panX = this.panY = 0
    this.scaleX = this.scaleY = 1
    this.originX = innerWidth / 2
    this.originY = innerHeight / 2
    this.plates = []
    this.loading = []
    this.brush = stamp()
    this.memory = buffer(W / grid, H / grid)
    this.paint = buffer(W / grid, H / grid)
    this.clear()
    this.set(first, first)
    this.resize()
    this.ready = this.load(first.id)
    for (let i = 0; i < 5; i++) if (i !== first.id) this.load(i).catch(() => {})
  }

  load(id) {
    if (!this.loading[id]) {
      const image = new Image()
      image.src = import.meta.env.BASE_URL + 'prints/' + id + '.webp'
      this.loading[id] = image
        .decode()
        .then(() => {
          // One small readback per plate. All subsequent samples use this map.
          this.plates[id] = prepare(image)
          return { id }
        })
        .catch((error) => {
          delete this.loading[id]
          throw error
        })
    }
    return this.loading[id]
  }

  set(a, b) {
    this.from = a
    this.to = b
  }

  resize() {
    const w = innerWidth,
      h = innerHeight
    const cap = this.quality === 'Eco' ? 1 : this.quality === 'Fine' ? 2.5 : 2
    this.scale = min(devicePixelRatio, cap, Math.sqrt(5200000 / (w * h)))
    this.ctx.canvas.width = Math.round(w * this.scale)
    this.ctx.canvas.height = Math.round(h * this.scale)
  }

  clear() {
    this.dust = []
    this.holes = []
    this.lastForce = this.lastBeat = this.interval = 0
    this.memory.clearRect(0, 0, W / grid, H / grid)
  }

  project(x, y) {
    return { x: (x - this.originX) / this.scaleX, y: (this.originY - y) / this.scaleY }
  }

  // A stroke deposits a reversible pigment stain even if its scales are
  // currently aloft. The paper outside the wings stays clean.
  scatter(plate, x, y, radius, strength, s, burst) {
    const r = radius / grid
    const m = this.memory
    m.save()
    m.globalAlpha = strength
    m.drawImage(this.brush, (x + W / 2) / grid - r, (y + H / 2) / grid - r, 2 * r, 2 * r)
    m.restore()
    if (s.quiet) return
    this.holes.push({ x, y, radius, strength, age: 0 })
    const count =
      (burst ? 320 : 84) * (this.quality === 'Eco' ? 0.6 : 1) * clamp((radius * radius) / 82000, 1, 9)
    for (let i = 0; i < count; i++) {
      const angle = random() * PI * 2
      const reach = Math.sqrt(random()) * radius
      const px = x + cos(angle) * reach,
        py = y + sin(angle) * reach
      if (Math.abs(px) >= W / 2 || Math.abs(py) >= H / 2 || Math.abs(px) < 17) continue
      const idx = 4 * (Math.floor((px + W / 2) / grid) + (Math.floor((py + H / 2) / grid) * W) / grid)
      const a = plate.pixels
      if (a[idx + 3] < 140) continue
      const spin = (random() - 0.5) * 4
      this.dust.push({
        x: px,
        y: py,
        angle,
        spin,
        size: 1.2 + random() * 3.1,
        mini: random() < 0.028,
        age: 0,
        duration: 0.74 + random() * 0.82,
        reach: (64 + random() * 162) * strength,
        dx: clamp(s.vx * 0.17, -145, 145),
        dy: clamp(s.vy * 0.17, -145, 145),
        color: 'rgb(' + a[idx] + ',' + a[idx + 1] + ',' + a[idx + 2] + ')',
      })
    }
    const limit = this.quality === 'Eco' ? 690 : 1580
    if (this.dust.length > limit) this.dust.splice(0, this.dust.length - limit)
  }

  disturb(s, dt, plate) {
    const c = this.ctx
    if (s.erase) this.memory.clearRect(0, 0, W / grid, H / grid)
    if (s.quiet) this.dust.length = this.holes.length = 0
    this.interval -= dt
    const pen = s.replay || this.project(s.x, s.y)
    if (s.force > 0.03 && (s.replay || !s.away) && (this.interval <= 0 || this.lastForce <= 0.03)) {
      this.scatter(plate, pen.x, -pen.y, s.radius, clamp(s.force, 0, 1), s, this.lastForce <= 0.03)
      this.interval = 0.046
    }
    if (s.beat > this.lastBeat + 0.04) this.scatter(plate, s.hx, -s.hy, 177, clamp(s.beat, 0, 1), s, true)
    this.lastBeat = s.beat
    this.lastForce = s.force
    c.save()
    c.globalCompositeOperation = 'source-atop'
    if (s.ink > 0) {
      const m = this.paint
      m.globalCompositeOperation = 'copy'
      m.drawImage(this.memory.canvas, 0, 0)
      m.globalCompositeOperation = 'source-in'
      m.drawImage(plate.negative, 0, 0)
      c.globalAlpha = clamp(s.ink * 0.73, 0, 1)
      c.drawImage(m.canvas, -W / 2, -H / 2, W, H)
    }
    if (s.glow > 0) {
      c.fillStyle = accent[this.to.id]
      c.globalAlpha = clamp(s.glow * 0.35, 0, 1)
      c.fillRect(-W / 2, -H / 2, W, H)
    }
    if (s.quiet && s.beat > 0.02) {
      c.globalAlpha = s.beat * 0.35
      c.drawImage(this.brush, s.hx - 172, -s.hy - 172, 344, 344)
    }
    if (!s.away) {
      c.globalAlpha = s.quiet ? 0.14 + 0.25 * s.force : 0.25
      c.drawImage(this.brush, pen.x - 96, -pen.y - 96, 192, 192)
    }
    c.globalCompositeOperation = 'destination-out'
    if (this.holes.length) {
      c.beginPath()
      c.rect(-W / 2, -H / 2, W, H)
      c.ellipse(0, 20, 18, 135, 0, 0, 2 * PI)
      c.clip('evenodd')
    }
    let n = 0
    for (const h of this.holes) {
      h.age += dt
      if (h.age >= 0.85) continue
      this.holes[n++] = h
      const r = h.radius
      c.globalAlpha = h.strength * clamp(88 / h.radius, 0.13, 0.54) * (1 - h.age / 0.85)
      c.drawImage(this.brush, h.x - r, h.y - r, r * 2, r * 2)
    }
    this.holes.length = n
    c.restore()
    n = 0
    for (const p of this.dust) {
      const t = (p.age += dt / p.duration)
      if (t >= 1) continue
      this.dust[n++] = p
      const wave = sin(PI * Math.sqrt(t))
      const a = p.angle + t * p.spin
      const x = p.x + wave * (p.dx + p.reach * cos(a)),
        y = p.y + wave * (p.dy + p.reach * sin(a))
      const len = p.size * (0.4 + wave)
      const u = cos(a + t * 6) * len,
        v = sin(a + t * 6) * len
      c.fillStyle = p.color
      c.beginPath()
      if (p.mini) {
        const flap = sin(t * 28 + p.spin) * 0.3 + 0.7
        for (const side of [-1, 1]) {
          const dx = side * flap * 3
          c.moveTo(x, y)
          c.lineTo(x + v * dx - u * 2, y - u * dx - v * 2)
          c.lineTo(x + v * dx * 0.73, y - u * dx * 0.73)
          c.lineTo(x + u * 1.7 + v * dx * 0.54, y + v * 1.7 - u * dx * 0.54)
        }
        c.fill()
        continue
      }
      c.moveTo(x - u, y - v)
      c.lineTo(x + v * 0.5, y - u * 0.5)
      c.lineTo(x + u, y + v)
      c.lineTo(x - v * 0.44, y + u * 0.44)
      c.fill()
    }
    this.dust.length = n
  }

  // Hold the seed pattern fixed in specimen space. The outgoing and incoming
  // pigments describe opposite arcs around the body as the wings fold.
  exchange(source, target, t, wave) {
    const c = this.ctx
    c.save()
    c.globalAlpha = wave * 0.9
    const range = this.quality === 'Eco' ? 960 : 2200
    for (let i = 0; i < range; i++) {
      const x = (((i * 0.7548777) % 1) - 0.5) * 1080
      const y = (((i * 0.5698403) % 1) - 0.5) * 760
      const pos = ((Math.floor((y + H / 2) / grid) * W) / grid + Math.floor((x + W / 2) / grid)) * 4
      const enter = i % 2
      const pixels = enter ? target.pixels : source.pixels
      if (pixels[pos + 3] < 160) continue
      const r = (i * 0.44244) % 1
      const angle = (enter ? 1 : -1) * wave * (t + r * 1.7)
      const reach = 1 + wave * (0.08 + 0.27 * r)
      const u = (x * cos(angle) - y * sin(angle)) * reach
      const v = (y * cos(angle) + x * sin(angle)) * reach
      const size = wave * (2 + r * 6) * (enter ? t : 1 - t)
      c.fillStyle = 'rgb(' + pixels[pos] + ',' + pixels[pos + 1] + ',' + pixels[pos + 2] + ')'
      c.fillRect(u, v, size * 0.75, size)
    }
    c.restore()
  }

  frame(s, dt) {
    const c = this.ctx
    const a = this.plates[this.from.id],
      b = this.plates[this.to.id]
    if (!a && !b) return
    const w = innerWidth,
      h = innerHeight
    const mobile = w < 720 && w < h
    const t = s.quiet ? Math.round(s.travel) : s.travel
    const wave = sin(t * PI),
      movement = s.quiet ? 0 : 1
    const k = min((w * (mobile ? 0.915 : 0.775)) / 1080, (h * (mobile ? 0.6 : 0.694)) / 655)
    const follow = s.quiet ? 1 : 1 - exp(-dt * 8)
    this.zoom = mix(this.zoom, s.zoom, follow)
    const reach = clamp(1 - 1 / this.zoom, 0, 1)
    this.panX = mix(this.panX, s.nx * reach * 590, follow)
    this.panY = mix(this.panY, s.ny * reach * 360, follow)
    this.scaleY = (k * this.zoom) / (1 + 0.18 * wave)
    this.scaleX =
      this.scaleY *
      (1 - movement * (0.012 * sin(s.time * 1.75) + s.beat * 0.047 + s.intro * 0.34 + 0.22 * wave))
    this.originX = w / 2 - this.panX * this.scaleY
    this.originY =
      h * (mobile ? 0.471 : 0.482) +
      this.scaleY *
        (this.panY - mix(center[this.from.id], center[this.to.id], t) - movement * 5 * sin(s.time * 1.75))
    c.resetTransform()
    c.clearRect(0, 0, c.canvas.width, c.canvas.height)
    c.setTransform(
      this.scale * this.scaleX,
      0,
      0,
      this.scale * this.scaleY,
      this.scale * this.originX,
      this.scale * this.originY,
    )
    if (a && b && a !== b && t > 0 && t < 1) {
      // Add premultiplied contributions so opaque overlapping wings stay opaque.
      c.save()
      c.globalAlpha = 1 - t
      c.drawImage(a.image, -W / 2, -H / 2, W, H)
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = t
      c.drawImage(b.image, -W / 2, -H / 2, W, H)
      c.restore()
      this.exchange(a, b, t, wave)
    } else c.drawImage((t === 1 && b ? b : a || b).image, -W / 2, -H / 2, W, H)
    this.disturb(s, dt, (t < 0.5 ? a : b) || a || b)
    c.save()
    c.globalCompositeOperation = 'destination-over'
    if (a && t < 1) {
      c.globalAlpha = 1 - t
      c.drawImage(a.shadow, -W / 2 + 13, -H / 2 + 26, W, H)
    }
    if (b && t > 0) {
      c.globalAlpha = t
      c.drawImage(b.shadow, -W / 2 + 13, -H / 2 + 26, W, H)
    }
    c.restore()
  }
}
