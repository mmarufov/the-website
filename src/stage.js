import * as T from 'three'
import { createBody } from './body.js'
import { quad, scales, integrate, enamel, shadow } from './flight.js'

const W = 512,
  H = 256
const align = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
function texture(array, type) {
  const map = new T.DataTexture(array, W, H, T.RGBAFormat, type)
  map.needsUpdate = true
  return map
}
const archive = new Map()
export function load(id) {
  if (!archive.has(id))
    archive.set(
      id,
      fetch(import.meta.env.BASE_URL + 'plates/' + id + '.bin')
        .then((r) => {
          if (!r.ok) throw Error('Plate unavailable')
          return r.arrayBuffer()
        })
        .then((b) => {
          const src = new DataView(b)
          if (b.byteLength < 200000 || b.byteLength % 8 || b.byteLength > W * H * 4)
            throw Error('Damaged plate')
          const pos = new Float32Array(W * H * 4),
            dye = new Uint8Array(W * H * 4)
          // Opposite halves share pigments but have independent dynamics.
          for (let j = 0; j < b.byteLength; j += 8) {
            const x = src.getUint16(j, true) / 64,
              y = 365 - src.getUint16(j + 2, true) / 64
            const mark = src.getUint8(j + 4),
              hind = mark >= 128
            for (let k = j; k <= j + 4; k += 4) {
              pos[k] = k === j ? x : -x
              pos[k + 1] = y
              pos[k + 2] = (mark % 128) * 0.1 + (hind ? -22 : -4)
              pos[k + 3] = hind ? -1 : 1
              dye[k] = src.getUint8(j + 5)
              dye[k + 1] = src.getUint8(j + 6)
              dye[k + 2] = src.getUint8(j + 7)
            }
          }
          return {
            id,
            count: b.byteLength / 4,
            plate: texture(pos, T.FloatType),
            dye: texture(dye, T.UnsignedByteType),
          }
        })
        .catch((e) => {
          archive.delete(id)
          throw e
        }),
    )
  return archive.get(id)
}

function target(count = 1) {
  return new T.WebGLRenderTarget(W, H, {
    count,
    depthBuffer: false,
    ...(count === 2 ? { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter } : {}),
  })
}
const tint = [0xff5718, 0x50bdff, 0xbcd350, 0xf181b5, 0xffb245]
export class Stage {
  constructor(canvas, first) {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
    if (
      !context ||
      !(context.getExtension('EXT_color_buffer_float') || context.getExtension('EXT_color_buffer_half_float'))
    )
      throw Error('WebGL unavailable')
    const renderer = (this.renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true }))
    renderer.autoClear = false
    renderer.info.autoReset = false
    const cam = (this.camera = new T.PerspectiveCamera(31, 1, 100, 6000))
    cam.position.z = 1900
    this.mouse = new T.Vector2(2000, 2000)
    this.point = new T.Vector3()
    this.world = new T.Scene()
    this.body = createBody()
    this.world.add(this.body.group)
    this.read = target(2)
    this.write = target(2)
    this.mask = target()
    this.blur = target()
    const u = (this.u = {})
    const initial = {
      kind: 0,
      offsets: null,
      velocities: null,
      plateA: null,
      plateB: null,
      dyeA: null,
      dyeB: null,
      time: 0,
      dt: 0,
      travel: 0,
      opening: 0,
      lift: 0,
      angle: 0,
      quiet: 0,
      ink: 0,
      shimmer: 0,
      shade: 0,
      force: 0,
      beat: 0,
      radius: 120,
      clearInk: 0,
      pen: this.mouse,
      flow: new T.Vector2(),
      hit: new T.Vector2(2000, 2000),
      accent: new T.Color(),
      direction: new T.Vector2(),
      mask: null,
      last: 0,
      opacity: 0.207,
    }
    for (const key in initial) u[key] = { value: initial[key] }
    const plane = new T.PlaneGeometry(2, 2)
    const pass = (fragmentShader, params = {}) => {
      const m = new T.Mesh(
        plane,
        new T.ShaderMaterial({
          vertexShader: quad,
          fragmentShader,
          uniforms: u,
          depthWrite: false,
          depthTest: false,
          ...params,
        }),
      )
      m.frustumCulled = false
      return m
    }
    this.sim = pass(integrate, { glslVersion: T.GLSL3 })
    this.soft = pass(shadow, { transparent: true })
    const g = new T.InstancedBufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 0, -1, 0, 1, -1, 0, -1, 1, 0, 0, 1, 0, 1, 1, 0], 3),
    )
    g.setIndex([0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4])
    const wings = (this.wings = new T.Mesh(
      g,
      new T.ShaderMaterial({ vertexShader: scales, fragmentShader: enamel, uniforms: u, side: T.DoubleSide }),
    ))
    wings.frustumCulled = false
    this.world.add(wings)
    this.from = this.to = first
    this.set(first, first)
    this.quality = 'Auto'
    this.index = first.id
    this.scale = 1
    this.pan = new T.Vector2()
    this.slow = 0
    this.fast = 0
    this.auto = 2
    this.zoom = 1
    this.stats = new URLSearchParams(location.search).has('bench') ? (window.__moltStats = {}) : null
    this.resize()
    this.clear()
  }
  clear() {
    this.renderer.setRenderTarget(this.read)
    this.renderer.setClearColor(0, 0)
    this.renderer.clear()
    this.renderer.setRenderTarget(null)
  }
  set(a, b) {
    this.from = a
    this.to = b
    const u = this.u
    u.plateA.value = a.plate
    u.plateB.value = b.plate
    u.dyeA.value = a.dye
    u.dyeB.value = b.dye
    u.kind.value = b.id
    u.accent.value.setHex(tint[b.id])
    this.wings.geometry.instanceCount = Math.max(a.count, b.count)
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    const q = this.quality
    const cap = q === 'Eco' ? 1 : q === 'Fine' ? 2.5 : this.auto
    const scale = (this.scale = Math.min(
      devicePixelRatio,
      q === 'Auto' && w * h < 400000 ? Math.max(cap, 1.5) : cap,
      Math.sqrt((q === 'Fine' ? 11500000 : 6300000) / (w * h)),
    ))
    const renderer = this.renderer
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false)
    this.mask.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    this.blur.setSize(this.mask.width, this.mask.height)
    this.camera.aspect = w / h
  }
  project(x, y) {
    const point = this.point
      .set((x * 2) / innerWidth - 1, 1 - (y * 2) / innerHeight, 0.5)
      .unproject(this.camera)
    const pos = this.camera.position
    point
      .sub(pos)
      .multiplyScalar(-pos.z / point.z)
      .add(pos)
    this.world.worldToLocal(point)
    return point
  }
  frame(s, dt) {
    const { renderer: r, camera: c, world, u } = this
    const w = innerWidth,
      h = innerHeight
    const mobile = w < 720 && w < h,
      quiet = s.quiet
    const travel = quiet ? Math.round(s.travel) : s.travel,
      wave = Math.sin(travel * Math.PI)
    const motion = quiet ? 0 : 1
    const x = s.nx,
      y = s.ny
    const k = Math.min((w * (mobile ? 0.915 : 0.775)) / 1080, (h * (mobile ? 0.6 : 0.694)) / 655)
    const height = h / k
    const gap = mobile ? -0.017 : -0.009
    this.zoom = align(this.zoom, s.zoom, quiet ? 40 : 8, dt)
    const mag = this.zoom / (1 + wave * 0.18 * motion + s.intro * 0.33 * motion)
    c.fov = (Math.atan(height / 3800) * 360) / Math.PI
    c.position.z = 1900 / mag
    const follow = clamp(1 - 1 / this.zoom, 0, 1)
    this.pan.x = align(this.pan.x, x * follow * 590, 7, dt)
    this.pan.y = align(this.pan.y, y * follow * 360, 7, dt)
    c.position.x = this.pan.x
    c.position.y = this.pan.y
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    const look = motion * clamp(2 - this.zoom, 0.25, 1)
    world.rotation.y = align(world.rotation.y, x * 0.153 * look + wave * 0.36 * motion, 5, dt)
    world.rotation.x = align(
      world.rotation.x,
      -y * 0.15 * look + 0.038 * look * Math.cos(s.time * 1.34),
      5,
      dt,
    )
    world.rotation.z = align(
      world.rotation.z,
      -0.028 * x * look + 0.015 * look * Math.sin(s.time * 1.3) + 0.14 * wave * motion,
      4,
      dt,
    )
    const center = [4, -31, 79, -18, -22]
    world.position.y =
      (height * -gap) / mag +
      center[this.from.id] * (1 - travel) +
      center[this.to.id] * travel +
      5 * Math.sin(s.time * 1.75) * motion
    world.updateMatrixWorld()
    const p = this.project(s.x, s.y)
    if (s.replay) this.mouse.set(s.replay.x, s.replay.y)
    else if (s.away) this.mouse.set(2000, 2000)
    else this.mouse.set(p.x, p.y)
    u.dt.value = dt
    u.time.value = s.time
    u.travel.value = travel
    u.quiet.value = +quiet
    u.opening.value = s.intro
    u.lift.value = align(u.lift.value, 0.12 * s.force + s.beat * 0.57 + wave, 9, dt)
    u.angle.value = world.rotation.y
    u.force.value = s.force
    u.radius.value = s.radius
    u.beat.value = s.beat
    u.flow.value.set(s.vx / k, -s.vy / k).clampLength(0, 760)
    u.hit.value.set(s.hx, s.hy)
    u.shimmer.value = s.glow
    u.ink.value = s.ink
    u.clearInk.value = s.erase
    this.body.update(s.time, this.mouse.x, this.mouse.y, u.lift.value, this[travel < 0.5 ? 'from' : 'to'].id)
    r.info.reset()
    u.offsets.value = this.read.textures[0]
    u.velocities.value = this.read.textures[1]
    r.setRenderTarget(this.write)
    r.render(this.sim, c)
    const last = this.read
    this.read = this.write
    this.write = last
    u.offsets.value = this.read.textures[0]
    u.velocities.value = this.read.textures[1]
    // A second projection of the live scales onto the paper, then two
    // separable blur passes. Only the final composite uses the full resolution.
    u.shade.value = 1
    this.body.group.visible = false
    r.setRenderTarget(this.mask)
    r.clear()
    r.render(world, c)
    this.body.group.visible = true
    u.shade.value = 0
    u.mask.value = this.mask.texture
    u.last.value = 0
    u.direction.value.set(4.5 / w, 0)
    this.soft.material.blending = T.NoBlending
    r.setRenderTarget(this.blur)
    r.render(this.soft, c)
    u.mask.value = this.blur.texture
    u.last.value = 1
    u.direction.value.set(0, 4.5 / h)
    this.soft.material.blending = T.NormalBlending
    r.setRenderTarget(null)
    r.clear()
    r.render(this.soft, c)
    r.render(world, c)
    if (this.stats)
      Object.assign(this.stats, {
        calls: r.info.render.calls,
        triangles: r.info.render.triangles,
        ...r.info.memory,
        programs: r.info.programs.length,
        scale: this.scale,
        quality: this.quality,
        scales: this.wings.geometry.instanceCount,
      })
    if (this.quality === 'Auto') {
      // A regular 30 Hz frame clock can occur even on an empty document.
      // Count jitter and genuine overruns, without degrading a clocked display.
      const clocked = Math.abs(dt - 1 / 30) < 0.0006
      this.slow = dt > 0.022 && !clocked ? this.slow + 1 : Math.max(0, this.slow - 1)
      this.fast = dt < 0.018 || clocked ? this.fast + 1 : Math.max(0, this.fast - 4)
      const floor = Math.min(devicePixelRatio, w * h < 400000 ? 1.5 : 0.85)
      if (this.slow > 28 && this.auto > floor) {
        this.auto = Math.max(floor, Math.min(this.auto, this.scale) - 0.25)
        this.slow = 0
        this.resize()
      }
      if (this.fast > 500 && this.auto < Math.min(2, devicePixelRatio)) {
        this.auto += 0.25
        this.fast = 0
        this.resize()
      }
    }
  }
}
