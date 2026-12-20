import { makeJellies } from './jellies.js'
import { makeWreck } from './wreck.js'
import * as T from 'three'
import { vec, makeNoise, at, lerp, clamp, smooth, uniforms, rad } from './util.js'
import { makeWater } from './water.js'
import { reef, school, snow, lamps } from './life.js'
import { makeSub } from './submersible.js'
import { makeWhale } from './whales.js'

const stations = [
  vec(0, 0, 0),
  vec(-14, -34, -14),
  vec(-18, -74, -40),
  vec(-48, -112, -63),
  vec(-89, -148, -96),
  vec(-146, -101, -125),
]
const path = new T.CatmullRomCurve3(stations)
const key = [
  // azimuth, elevation, arm, lens, roll, hero screen X, Y (from top), hero distance, heading, pitch, mobile x,y
  [0, -6, 10, 41, -3, 0.717, 0.516, 11.6, -145, -8, 0.51, 0.515],
  [-44, 24, 9, 56, 7, 0.52, 0.48, 6.3, -104, -34, 0.5, 0.43],
  [-9, 3, 13, 51, 0, 0.38, 0.54, 16, -42, -3, 0.47, 0.35],
  [23, 32, 17, 59, -8, 0.52, 0.45, 11, -83, -26, 0.48, 0.41],
  [0, -8, 14, 47, -1, 0.51, 0.58, 20, -142, 8, 0.64, 0.43],
  [-18, -3, 18, 59, 8, 0.5, 0.52, 9.5, -87, -22, 0.53, 0.4],
  [44, -5, 28, 47, -6, 0.512, 0.699, 18, -144, 12, 0.48, 0.462],
  [64, 26, 18, 56, -4, 0.524, 0.48, 8, -67, -39, 0.54, 0.43],
  [-16, -10, 24, 48, 4, 0.244, 0.685, 24, -29, 29, 0.39, 0.474],
  [-8, -32, 19, 61, 9, 0.46, 0.5, 12, -41, 34, 0.5, 0.43],
  [23, -19, 28, 45, -4, 0.811, 0.68, 25, -147, 21, 0.704, 0.486],
]
function sample(x, i) {
  let j = Math.min(key.length - 2, Math.floor(x)),
    t = x - j
  const y = key[j][i],
    z = key[j + 1][i],
    m = (z - key[Math.max(0, j - 1)][i]) * 0.5,
    n = (key[Math.min(key.length - 1, j + 2)][i] - y) * 0.5
  return lerp(y, z, smooth(t, 0, 1)) + t * (1 - t) * ((1 - t) * m - t * n)
}
function title(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 2600
  canvas.height = 670
  const ctx = canvas.getContext('2d')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.NoColorSpace
  function paint() {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.font = '640px Anton, Impact, sans-serif'
    ctx.fillStyle = '#d3ded9'
    ctx.letterSpacing = '-16px'
    const r = ctx.measureText('FATHOM')
    ctx.save()
    ctx.scale(
      2592 / (r.actualBoundingBoxRight + r.actualBoundingBoxLeft),
      662 / (r.actualBoundingBoxAscent + r.actualBoundingBoxDescent),
    )
    ctx.fillText('FATHOM', r.actualBoundingBoxLeft + 2, r.actualBoundingBoxAscent + 2)
    ctx.restore()
    tex.needsUpdate = true
  }
  paint()
  document.fonts.load('640px Anton').then(paint)
  const u = uniforms({ map: tex, alpha: 1, rect: new T.Vector4(), z: 0.997 })
  const m = new T.ShaderMaterial({
    transparent: true,
    uniforms: u,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `varying vec2 q;uniform vec4 rect;uniform float z;
 void main(){q=uv;gl_Position=vec4((rect.xy+uv*rect.zw)*2.-1.,z,1.);}`,
    fragmentShader: `varying vec2 q;uniform sampler2D map;uniform float alpha;
 void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb*mix(.925,1.,q.y),c.a*alpha);}`,
  })
  const o = new T.Mesh(new T.PlaneGeometry(1, 1), m)
  o.frustumCulled = false
  o.renderOrder = -2
  scene.add(o)
  return (p, ar, phone, mx, my, alpha) => {
    o.visible = p < 0.35 && alpha > 0
    let w = phone ? 0.872 : Math.min(0.51, 1.13 / ar),
      h = w * ar * (phone ? 0.389 : 0.327),
      cx = phone ? 0.5 : 0.059 + w * 0.5,
      cy = phone ? 0.737 : 0.527
    let zoom = 1 + p * 1.26
    u.rect.value.set(
      cx - (w * zoom) / 2 + 0.007 * mx - p * 0.6,
      cy - (h * zoom) / 2 - 0.005 * my + p * 0.5,
      w * zoom,
      h * zoom,
    )
    u.alpha.value = (1 - smooth(p, 0.014, 0.26)) * alpha
    u.z.value = 1 - 0.2 / 22 + 0.2 / 130
  }
}

export function buildScene(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    powerPreference: 'high-performance',
    antialias: false,
    stencil: false,
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.info.autoReset = false
  const camera = new T.PerspectiveCamera(41, 1, 0.1, 130)
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0x064766, 0.027)
  const fill = new T.HemisphereLight(0xa8eaff, 0x1b3048, 1.6),
    keyLight = new T.DirectionalLight(0xfffbef, 3.6),
    rim = new T.DirectionalLight(0x65cfff, 4)
  keyLight.position.set(-4, 8, 4)
  rim.position.set(2, 4, -6)
  scene.add(fill, keyLight, rim)
  let water = makeWater(renderer, scene, camera, makeNoise()),
    u = water.u
  const sub = makeSub()
  scene.add(sub.group)
  const lamp = lamps(sub.group)
  const logo = title(scene)
  const dust = snow(scene, 16384)
  const chapters = stations.map((s) => {
    const g = new T.Group()
    g.position.copy(s)
    scene.add(g)
    return g
  })
  const actors = []
  function place(i, object, pos = [0, 0, 0], yaw = 0, s = 1) {
    const g = object.group
    g.position.set(...pos)
    g.rotation.y = yaw * rad
    g.scale.setScalar(s)
    chapters[i].add(g)
    actors.push([i, object])
    return g
  }
  place(0, school(6, 352, 13, 1.75, 0.355, 0x143143), [-7, 6.3, -13], -17)
  place(0, school(68, 720, 14, 3.35, 0.48, 0x154263), [13, -6.3, -7], -18)
  place(0, school(75, 58, 8, 0.81, 0.52, 0x15334c), [-6, -5, -5], 13)
  place(2, makeJellies())
  const wreck = place(3, makeWreck(), [0.4, -2, -2], 0, 1)
  wreck.rotation.z = -0.154
  wreck.rotation.x = 0.09
  const beds = [place(1, reef(87, true))]
  place(1, school(61, 740, 10, 1.4, 0.39, 0x9dac8a), [-2, 2, -4], 21)
  place(1, school(832, 155, 12, 1.5, 0.41, 0xc19448), [0, -3, 3], -22)
  beds.push(place(3, reef(542, false), [0, -2, 0]))
  place(3, school(512, 376, 10, 1.6, 0.48, 0x5b8f99), [2, 6, -3], -5)
  const lead = place(4, makeWhale(0), [4, 1, -1], -5, 1.17)
  const pod = [
    place(5, makeWhale(3), [-2, 2, 0], -16, 1.05),
    place(5, makeWhale(4, true), [3, -2, 2], 12, 0.54),
    place(5, makeWhale(6, true), [-17, 5, -12], -29, 0.71),
    place(5, makeWhale(5, true), [-11, 8, -28], -1, 1.1),
  ]
  place(5, school(911, 850, 27, 4, 0.68, 0x326171), [2, 8, -8], 15)
  const fogColors = [0x065778, 0x064937, 0x121e48, 0x032732, 0x031221, 0x147785].map((x) => new T.Color(x))
  let phone = false
  function size(w, h, r) {
    camera.aspect = w / h
    phone = w / h < 0.84
    renderer.setSize(Math.round(w * r), Math.round(h * r), false)
    water.resize(canvas.width, canvas.height)
  }
  const aim = vec(),
    temp = vec(),
    offset = vec(),
    project = vec()
  function frame({
    p = 0,
    t = 0,
    speed = 0,
    mx = 0,
    my = 0,
    age = -1,
    found = 0,
    final = 0,
    pan = 0,
    alpha = 1,
    quiet = false,
    listen = 0,
  }) {
    renderer.info.reset()
    const k = (i) => sample(p * 2, i)
    const shift = 1 - smooth(Math.abs(p - 3), 0, 0.49)
    const a =
        k(0) * rad +
        mx * 0.104 +
        pan * (1 - 0.515 * shift - (phone ? 0.49 : 0.294) * smooth(p, 3.51, 3.99)) -
        (phone ? 0.105 * shift : 0),
      e = k(1) * rad - my * 0.074 + (phone ? 0.17 * shift : 0)
    const radius =
        k(2) *
        (phone
          ? 1.12 -
            0.131 * shift +
            0.239 * (1 - smooth(Math.abs(p - 4), 0, 0.71)) +
            0.285 * smooth(p, 4.3, 4.98)
          : 1),
      ar = camera.aspect
    path.getPoint(p / 5, aim)
    if (phone) {
      aim.x += at(p, [0, 0, -3.4, 6.3, 5, 0.5])
      aim.y += at(p, [0, 3, 0.9, 9.465, 5.74, 5.51]) * -1
    }
    aim.z -= phone ? 2.3 * (1 - smooth(Math.abs(p - 3), 0, 0.56)) : 0
    aim.y += 0.1 * Math.sin(t * 0.35)
    camera.fov = k(3) - (quiet ? 0 : 5.5 * listen) + (phone ? 7 : 0) + Math.min(3, Math.abs(speed) * 0.7)
    camera.updateProjectionMatrix()
    camera.position
      .copy(aim)
      .add(
        offset.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(radius),
      )
    camera.lookAt(aim)
    camera.rotateZ(k(4) * rad + mx * 0.009)
    camera.updateMatrixWorld()
    const sx = lerp(k(phone ? 10 : 5), 0.5, listen * (quiet ? 0 : 0.56)),
      sy = lerp(k(phone ? 11 : 6), 0.45, listen * (quiet ? 0 : 0.5))
    const distance =
      k(7) *
      (phone
        ? lerp(
            1.02 + 0.17 * (1 - smooth(Math.abs(p - 3.5), 0, 0.475)) + 0.114 * smooth(p, 4.21, 4.98),
            Math.max(1.08, 0.795 / ar),
            1 - smooth(p, 0, 0.73),
          )
        : Math.max(0.86, Math.min(1.34, 1.66 / ar)) ** (1 - smooth(p, 0, 0.75)))
    const l = Math.tan(camera.fov * rad * 0.5) * distance
    const base = temp.set((sx * 2 - 1) * l * ar, (1 - sy * 2) * l, -distance).applyMatrix4(camera.matrixWorld)
    const model = sub.group
    model.position.copy(base)
    model.position.y += 0.081 * Math.sin(0.91 * t) + my * 0.19
    model.position.x += 0.17 * mx + 0.058 * Math.sin(0.675 * t)
    model.rotation.order = 'YXZ'
    model.rotation.set(
      0.038 * Math.sin(t * 0.73) + my * 0.087,
      k(8) * rad + mx * 0.18 + Math.sin(t * 0.41) * 0.045,
      k(9) * rad + 0.034 * Math.cos(t * 0.82) - my * 0.065,
    )
    const power = age >= 0 ? Math.exp(-age * 1.04) * (0.75 + 0.25 * Math.cos(13.64 * age)) : 0
    const ans = age > 2.35 ? Math.exp(-0.65 * (age - 2.35)) : 0
    sub.update(t, power)
    lamp.strength.value = at(p, [0.92, 0.73, 0.91, 1.25, 1.1, 0.6]) + power * 1.6
    const n = Math.min(4, Math.floor(p)),
      q = smooth(p - n, 0.07, 0.93),
      step = n + q
    wreck.position.z = -5.9 - Math.max(0, p - 3) * 54
    wreck.position.x = -2.3 - Math.max(0, p - 3) * 4
    wreck.position.y = -1.6 + Math.max(0, p - 3) * 13
    beds[0].position.z = -Math.max(0, p - 1) * 58
    beds[0].visible = p < 1.74
    beds[1].visible = p < 3.56
    beds[0].position.y = -Math.max(0, p - 1) * 61
    beds[1].position.x = wreck.position.x - 1.2 - 95 * Math.max(0, p - 3)
    beds[1].position.y = wreck.position.y + 1.24
    beds[1].position.z = wreck.position.z - 0.8
    beds[1].scale.set(0.996, 1.165, 0.64)
    beds[1].rotation.z = wreck.rotation.z
    const reveal = found * smooth(p, 3.51, 3.86)
    lead.children[0].material.transparent = true
    lead.children[0].material.opacity = 0.105 + 0.895 * reveal
    lead.position.set(5.1 + Math.sin(0.25 * t) * 0.9, 0.82 + 0.63 * Math.sin(0.44 * t), -5.8 + 5.6 * reveal)
    lead.rotation.set(
      0.03 + 0.051 * Math.sin(0.25 * t),
      (phone ? -2.463 : -2.783) + 0.085 * Math.sin(0.46 * t),
      0.086,
    )
    if (phone) lead.position.x = 6.65
    for (let i = 0; i < 4; i++) {
      let g = pod[i]
      g.rotation.z = 0.23 + 0.092 * Math.sin(t * 0.41 + i)
      g.position.y = [2, -2, 5, 8][i] + Math.sin(t * 0.56 + i * 2) * 0.77 + final * (i === 1 ? 2.1 : 1)
      g.position.x =
        (phone ? [-2, 0.13, -17, -11] : [-2, 2, -17, -11])[i] +
        Math.sin(t * 0.31 + i * 2) * 1.55 +
        (i === 1 ? final * 2.5 : 0)
    }
    for (let i = 0; i < 6; i++) chapters[i].visible = Math.abs(p - i) < 0.93
    for (const [i, actor] of actors)
      if (chapters[i].visible) {
        if (i === 4 || pod.includes(actor.group))
          actor.update(t, clamp(0.025 + found * 0.18 + ans + power * 0.33 + final * 0.33, 0, 1))
        else if (actor.group.isInstancedMesh) actor.update(t, age, model.position)
        else actor.update(t, power, age, model.position)
      }
    scene.fog.color.copy(fogColors[n]).lerp(fogColors[n + 1], q)
    scene.fog.density = at(step, [0.026, 0.055, 0.042, 0.033, 0.045 - 0.019 * reveal, 0.026])
    fill.intensity = at(step, [1.6, 0.94, 0.5, 0.43, 0.28 + reveal * 0.64, 1.9])
    keyLight.intensity = at(step, [3.6, 2.1, 1.25, 1.16, 0.38 + reveal * 1.54, 4.6])
    rim.intensity = at(step, [4, 3.3, 3.8, 3.6, 1.15 + reveal * 2.16, 5])
    u.dive.value = p
    u.time.value = t
    u.day.value = at(step, [1, 0.68, 0, 0.04, 0, 0.92])
    u.light.value = at(step, [1, 0.89, 0.49, 0.36, 0.11 + 0.19 * reveal, 1.12])
    u.glow.value = at(step, [0, 0, 1, 0, 0.12, 0])
    u.rose.value = at(step, [0, 1, 0, 0, 0, 0.55])
    u.sun.value.set(
      at(p, [0.664, 0.235, 0.388, 0.71, 0.635, 0.422]) - 0.07 * mx + 0.067 * Math.sin(6.28 * p),
      at(p, [1.06, 1.15, 1.2, 1.095, 1.25, 1.052]) + my * 0.054,
    )
    u.origin.value.copy(model.position)
    project.copy(model.position).project(camera)
    u.focus.value.set(0.5 + 0.5 * project.x, 0.5 + 0.5 * project.y)
    u.pulse.value = age
    u.loud.value = power
    u.travel.value = quiet ? 0 : Math.min(1.7, Math.abs(speed))
    dust.time.value = t
    dust.pixel.value = Math.min(1.85, canvas.height / 920)
    dust.amount.value = at(p, [1.36, 1.2, 1.16, 1.42, 1.53, 0.95])
    dust.pulse.value = age
    dust.origin.value.copy(model.position)
    u.listen.value = listen
    logo(p, ar, phone, mx, my, alpha * (1 - listen))
    water.render()
  }
  const warmed = new Set()
  function warm(page) {
    const i = (page + 1) % 6
    if (warmed.has(i)) return
    warmed.add(i)
    const run = () => {
      if (!renderer.getContext().isContextLost()) water.preflight(chapters[i]).catch(() => warmed.delete(i))
    }
    if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 520 })
    else setTimeout(run, 70)
  }
  function restore() {
    scene.remove(water.ceiling)
    water = makeWater(renderer, scene, camera, makeNoise())
    u = water.u
    warmed.clear()
  }
  return { frame, size, renderer, scene, camera, warm, restore }
}
