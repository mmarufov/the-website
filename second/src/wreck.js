import * as T from 'three'
import { vec, randomizer, lerp, smooth } from './util.js'

const PI = Math.PI,
  up = [0, 1, 0],
  sides = [-1, 1]
// Hull stations run from the transom at -16.5 to the curved stem at +16.5.
const width = (x) =>
  3.7 * Math.pow(Math.max(0, 1 - Math.abs((x + 2) / (x < -2 ? 14.5 : 18.5)) ** 2.33), x < -2 ? 0.46 : 0.91)
const sheer = (x) => 0.08 + smooth(x, 5, 18) * 1.24 + smooth(-x, 7, 17) * 0.344
function station(x, h, s) {
  const f = smooth(h, 1.38, 6)
  return [
    x + f * (x < 0 ? 1.14 : -1.74) * (Math.abs(x) / 16.5) ** 3,
    sheer(x) - h * (1 + sheer(x) / 6),
    s * width(x) * (1 - 0.42 * f - 0.55 * (h / 6) ** 8),
  ]
}

// Rolling rows of rivets follow the curve of the hull. Paint bleeds off in long salt streaks.
function plating() {
  const canvas = document.createElement('canvas')
  canvas.width = 3072
  canvas.height = 1536
  const c = canvas.getContext('2d'),
    rnd = randomizer(174)
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  for (const s of sides) {
    c.save()
    c.beginPath()
    c.rect(0, s < 0 ? 768 : 0, 3072, 768)
    c.clip()
    c.translate(0, s < 0 ? 768 : 0)
    const color = c.createLinearGradient(0, 0, 0, 768)
    color.addColorStop(0, '#537d76')
    color.addColorStop(0.5, '#213d44')
    color.addColorStop(0.72, '#172933')
    color.addColorStop(1, '#822b19')
    rect(0, 0, 3072, 768, color)
    rect(0, 33, 3072, 7, '#d2ac78')
    rect(0, 47, 3072, 2, '#ebd3a6')
    rect(0, 506, 3072, 6, '#924936')
    for (let r = 0; r < 8; r++) {
      const y = r * 96
      rect(0, y, 3072, 2, '#161c249c')
      rect(0, y + 2, 3072, 2, '#b2b9a76b')
      for (let x = -137 * (r % 2); x < 3072; x += 264) {
        rect(x, y, 264, 96, rnd() > 0.5 ? '#bbc5980b' : '#00060b12')
        rect(x, y, 2, 96, '#241a1794')
        rect(x + 2, y, 2, 96, '#cecab442')
        for (let i = 6; i < 264; i += 11) {
          rect(x + i, y + 6, 3, 3, '#0f0b0acc')
          rect(x + i, y + 6, 3, 1, '#efdbbfbb')
          if (i < 96) rect(x + 6, y + i, 3, 3, '#192025d2')
        }
      }
    }
    c.save()
    c.translate(s === 1 ? 2375 : 2840, 0)
    c.scale(s, 1)
    c.fillStyle = '#f7eacf'
    c.font = 'bold 122px Georgia, serif'
    c.textBaseline = 'middle'
    c.letterSpacing = '10px'
    c.scale(462 / c.measureText('NEREID').width, 1)
    c.fillText('NEREID', 0, 125)
    c.restore()
    for (let i = 0; i < 950; i++) {
      const x = rnd(0, 3072),
        y = rnd() < 0.6 ? rnd(-20, 64) : rnd(0, 720),
        w = 2 + rnd() ** 4 * 20,
        h = rnd(22, 325)
      const drip = c.createLinearGradient(0, y, 0, y + h)
      drip.addColorStop(0, rnd() > 0.62 ? '#11080497' : '#81381796')
      drip.addColorStop(1, '#8b422006')
      rect(x, y, w, h, drip)
      rect(x + rnd(1, 6), y, w * 0.235, h * 1.43, drip)
    }
    for (let i = 0; i < 11000; i++) {
      rect(rnd(0, 3072), rnd(0, 768), rnd(1, 6), rnd(1, 7), rnd() > 0.6 ? '#c2cca74d' : '#03091053')
    }
    c.restore()
  }
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function corrosion() {
  const rnd = randomizer(2944),
    n = 128
  const d = Uint8Array.from({ length: n * n * 4 }, () => rnd(0, 256))
  const t = new T.DataTexture(d, n, n, T.RGBAFormat)
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
function rustMaterial(texture, map = null) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    map,
    metalness: 0.21,
    roughness: 0.91,
    side: T.DoubleSide,
  })
  mat.onBeforeCompile = (s) => {
    s.uniforms.rust = { value: texture }
    s.vertexShader =
      'varying vec3 vP;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;')
    s.fragmentShader =
      'varying vec3 vP;uniform sampler2D rust;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   vec2 p=vP.xy+vP.z*vec2(.565,.47);
   vec4 a=texture2D(rust,p*.0082);
   vec4 b=texture2D(rust,p*.050);
   vec4 c=texture2D(rust,p*.294);
   vec4 d=texture2D(rust,p*.813);
   float spot=dot(vec4(a.r,b.g,c.r,d.b),vec4(.41,.29,.18,.12));
   float chip=smoothstep(.619,.677,spot);
   float lichen=dot(vec4(a.g,b.r,c.g,d.r),vec4(.38,.24,.24,.14));
   float flake=smoothstep(.64,.69,lichen);
   float st=texture2D(rust,p*vec2(.137,.0032)).g;
   float letter=smoothstep(.22,.52,diffuseColor.r);
   vec3 metal=diffuseColor.rgb;
   metal=mix(metal,vec3(.186,.053,.022)*(.56+c.r),chip*(1.-letter*.76));
   metal=mix(metal,vec3(.16,.22,.112)*(.36+c.b),flake*(1.-letter*.8));
   metal*=.48+(.3*b.b+.51*c.b+.48*d.a+.132*st);
   metal*=.47+.53*smoothstep(-5.,1.1,vP.y);
   diffuseColor.rgb=metal;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    outgoingLight+=diffuseColor.rgb*(vec3(.16,.26,.32)+vec3(.45,.30,.09)*letter)*(.46+smoothstep(-3.,.7,vP.y)*.61);
    #include <opaque_fragment>`,
        )
  }
  return mat
}
export function makeWreck() {
  const group = new T.Group(),
    rnd = randomizer(763)
  group.name = 'Nereid'
  const noise = corrosion(),
    iron = rustMaterial(noise),
    hull = rustMaterial(noise, plating())
  const dark = new T.MeshBasicMaterial({ color: 0x081318, side: T.DoubleSide })
  const lit = new T.MeshBasicMaterial({ color: new T.Color(4, 1, 0.25) })
  const black = 0x1e282a,
    steel = 0x354447,
    rust = 0x8a3b21,
    salt = 0x9b9e86,
    brass = 0x987644,
    blue = 0x325053
  const batches = new Map()
  const radioMaterial = rustMaterial(noise)
  let transmitter,
    rigging = false
  const p = new T.Vector3(),
    q = new T.Quaternion(),
    matrix = new T.Matrix4(),
    normal = new T.Matrix3()
  function add(color, g, pos = [0, 0, 0], rot = q, material = iron) {
    if (rigging) material = radioMaterial
    if (!batches.has(material)) batches.set(material, { p: [], n: [], c: [], uv: [], i: [] })
    const b = batches.get(material),
      off = b.p.length / 3,
      c = new T.Color(color)
    const attr = g.attributes
    matrix.makeRotationFromQuaternion(rot).setPosition(...pos)
    normal.getNormalMatrix(matrix)
    for (let i = 0; i < attr.position.count; i++) {
      p.fromBufferAttribute(attr.position, i).applyMatrix4(matrix)
      b.p.push(p.x, p.y, p.z)
      p.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normal)
      b.n.push(p.x, p.y, p.z)
      b.c.push(c.r, c.g, c.b)
      if (material.map) b.uv.push(attr.uv.getX(i), attr.uv.getY(i))
    }
    if (g.index) for (const j of g.index.array) b.i.push(j + off)
    else for (let i = 0; i < attr.position.count; i++) b.i.push(i + off)
  }
  const orient = (from, to) => new T.Quaternion().setFromUnitVectors(vec(...from), vec(...to).normalize())
  function slab(color, pos, w, h, d, rot, mat) {
    add(color, new T.BoxGeometry(w, h, d), pos, rot, mat)
  }
  function cyl(color, pos, dir, rad, height, n = 12, mat, rtop = rad) {
    add(color, new T.CylinderGeometry(rtop, rad, height, n), pos, orient(up, dir), mat)
  }
  function beam(color, a, b, r = 0.04, n = 6, rtop = r) {
    cyl(
      color,
      vec(...a)
        .lerp(vec(...b), 0.5)
        .toArray(),
      vec(...b)
        .sub(vec(...a))
        .toArray(),
      r,
      vec(...a).distanceTo(vec(...b)),
      n,
      undefined,
      rtop,
    )
  }
  function line(color, points, r = 0.024, n = 12) {
    add(color, new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => vec(...a))), n, r, 5, false))
  }
  function wire(a, b, sag, r = 0.026) {
    const m = vec(...a).lerp(vec(...b), 0.54)
    m.y -= sag
    line(black, [a, m.toArray(), b], r)
  }
  function ring(color, p, axis, r, w, n = 16) {
    add(color, new T.TorusGeometry(r, w, 5, n), p, orient([0, 0, 1], axis))
  }
  function surface(data, uv, i, c, mat) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(i)
    g.computeVertexNormals()
    add(c, g, undefined, undefined, mat)
  }
  // The breach cuts right through the steel. Bent framing and detached plates expose the inner skin.
  const steps = 96,
    rows = 18
  for (const side of sides) {
    const xyz = [],
      indices = [],
      uv = []
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        x = lerp(-16.5, 16.5, u)
      for (let j = 0; j <= rows; j++) {
        const t = j / rows,
          pt = station(x, t * 6, side)
        const crush = Math.hypot((x - 5.5) * 0.55, (t - 0.5) * 5.9)
        if (side === 1 && crush < 1.36) pt[2] += rnd(-0.24, 0.34)
        xyz.push(...pt)
        uv.push(u, 1 - (t + (side === 1 ? 0 : 1)) * 0.5)
        if (i && j && (side < 0 || crush > rnd(0.706, 1.006))) {
          const a = i * (rows + 1) + j,
            b = a - rows - 1
          indices.push(b - 1, b, a, a, a - 1, b - 1)
        }
      }
    }
    surface(xyz, uv, indices, 0xffffff, hull)
    const d = [],
      f = []
    for (let j = 0; j <= steps; j++) {
      const x = lerp(-16.5, 16.5, j / steps),
        l = width(x)
      d.push(x, -0.11, l * side, x, -0.11, 0)
      if (j) f.push(j * 2 - 2, j * 2, j * 2 + 1, j * 2 + 1, j * 2 - 1, j * 2 - 2)
    }
    surface(d, null, f, 0x4f5449, iron)
    for (const h of [0, 0.44, 4.0]) {
      const pts = Array.from({ length: 41 }, (_, j) => station(lerp(-16.48, 16.48, j / 40), h, side))
      line(h === 0 ? steel : black, pts, h === 0 ? 0.103 : 0.041, 67)
    }
    // Exposed portholes and salt-streaked surrounds.
    for (let j = 0; j < 23; j++) {
      const x = 8.25 - j * 0.972,
        r = 0.16,
        s = station(x, 1.08, side)
      if (rnd() < 0.083) continue
      const n = [-((width(x + 0.1) - width(x - 0.1)) * 5), 0, side]
      cyl(black, s, n, r, 0.17, 13, dark)
      ring(rnd() > 0.4 ? brass : rust, [s[0], s[1], s[2] + side * 0.063], n, r + 0.018, 0.039, 12)
    }
  }
  slab(black, [5.6, -2.94, 2.123], 5.3, 3.58, 0.5, undefined, dark)
  for (let j = 0; j < 6; j++) {
    const x = 4.35 + j * 0.43
    if (j === 2 || j === 3) continue
    const w = width(x)
    line(
      rust,
      [
        [x, -0.87, w - 0.12],
        [x - 0.13, -2.4, w - 0.19],
        [x + 0.13, -3.38, w - 0.51],
        [x, -4.29, w - 0.83],
      ],
      0.044,
    )
  }
  line(
    black,
    [
      [6.5, -1.46, 3.4],
      [6.31, -4.22, 3.66],
      [6.04, -4.95, 3.62],
      [5.3, -2.09, 3.5],
    ],
    0.047,
  )
  // A frayed railing with missing spans.
  for (const side of sides) {
    let prev
    for (let j = 0; j < 35; j++) {
      const x = -16.28 + j * 0.958
      const a = station(x, 0, side),
        b = [x, a[1] + 0.86, a[2]],
        c = [x, a[1] + 0.44, a[2]]
      if ([3, 13, 17, 24, 25].includes(j)) {
        prev = null
        continue
      }
      if ([2, 12, 14, 23, 26].includes(j)) {
        b[2] += side * 0.63
        b[1] -= 0.51
        c[2] += side * 0.31
      }
      beam(rust, a, b, 0.046)
      if (prev) {
        beam(steel, prev.b, b, 0.044)
        beam(black, prev.c, c, 0.021)
      }
      prev = { b, c }
    }
  }
  // Forward hawse holes, a trailing chain and a spare anchor.
  for (const s of sides) {
    const x = 14.65,
      pos = station(x, 2.18, s),
      n = [0.391, 0.143, 0.92 * s]
    cyl(0, pos, n, 0.313, 0.28, 18, dark)
    ring(rust, [pos[0] + 0.046, pos[1], pos[2] + 0.12 * s], n, 0.353, 0.094, 19)
    const first = vec(...pos).add(vec(0.11, 0, 0.15 * s))
    if (s === 1) {
      for (let j = 0; j < 40; j++) {
        const t = j / 39
        const a = first.clone().add(vec(1.6 * t * t, -6.33 * t, 3.3 * t - 0.96 * t * t))
        const g = new T.TorusGeometry(0.088, 0.036, 5, 9)
          .scale(0.92, 1.57, 1)
          .rotateY((j * PI) / 2)
          .rotateZ(0.34)
        add(j % 4 === 0 ? rust : steel, g, a.toArray())
      }
    } else {
      const a = first.toArray(),
        e = [13.9, -3.78, -1.47]
      ring(brass, a, n, 0.19, 0.076)
      beam(black, a, e, 0.115)
      line(black, [[12.87, -3.94, -1.84], e, [14.93, -3.18, -1.076]], 0.12)
      beam(steel, [13.78, -2.37, -1.49], [15.02, -2.19, -1.03], 0.065)
    }
  }
  // Cargo gear around the bow.
  for (const x of [7.63, 11.82]) {
    slab(steel, [x, 0.113, 0], 2.37, 0.634, 2.41)
    slab(rust, [x, 0.46, 0], 2.47, 0.08, 2.48)
    for (let j = 0; j < 11; j++) slab(black, [x, 0.53, -1.02 + j * 0.197], 2.2, 0.08, 0.064)
  }
  for (const s of sides) {
    for (const x of [9.8, 12.65, 14.24]) {
      const z = s * (width(x) - 0.421),
        h = sheer(x)
      cyl(ironColor(), [x, h * 0.5, z], up, 0.152, h + 0.7)
      cyl(steel, [x, h + 0.33, z], up, 0.191, 0.057)
    }
  }
  function ironColor() {
    return rnd() > 0.4 ? rust : steel
  }
  // Rounded bridge, shallow roof and a broken wheelhouse facing the bow.
  function rail(a, b, h, n) {
    const v = vec(...a),
      w = vec(...b)
    let prev
    for (let i = 0; i <= n; i++) {
      const p = v.clone().lerp(w, i / n)
      const top = p.clone().add(vec(0, h, 0))
      beam(steel, p.toArray(), top.toArray(), 0.033)
      if (prev) beam(rust, prev, top.toArray(), 0.038)
      prev = top.toArray()
    }
  }
  slab(steel, [-0.8, 0.68, 0], 11.31, 1.44, 5.54)
  slab(blue, [-0.8, 1.425, 0], 11.69, 0.18, 5.916)
  slab(salt, [1.7, 2.236, 0], 5.35, 1.64, 4.61)
  slab(rust, [1.67, 3.149, 0], 5.94, 0.19, 5.29)
  slab(steel, [2.143, 3.928, 0], 3.38, 1.46, 3.94)
  slab(blue, [2.147, 4.71, 0], 3.938, 0.2, 4.67)
  slab(salt, [2.09, 3.396, 0], 3.614, 0.218, 4.39)
  for (const side of sides) {
    rail([-6.64, 1.484, side * 2.91], [4.99, 1.484, side * 2.91], 0.805, 12)
    rail([-0.873, 3.23, side * 2.54], [4.61, 3.23, side * 2.54], 0.678, 8)
    for (let i = 0; i < 10; i++) {
      const x = 4.01 - i * 1.066
      cyl(0, [x, 0.818, 2.77 * side], [0, 0, side], 0.206, 0.064, 11, dark)
      ring(brass, [x, 0.818, 2.82 * side], [0, 0, side], 0.226, 0.05, 10)
    }
    for (let j = 0; j < 6; j++)
      slab(
        black,
        [3.85 - 0.782 * j, 2.467, 2.304 * side],
        0.521,
        0.686,
        0.083,
        undefined,
        j === 3 && side === 1 ? lit : dark,
      )
    for (let j = 0; j < 4; j++)
      slab(black, [3.327 - 0.771 * j, 4.132, 1.978 * side], 0.602, 0.705, 0.08, undefined, dark)
    for (let x of [-0.807, 4.265]) beam(rust, [x, -0.064, 2.803 * side], [x, 3.136, 2.557 * side], 0.061)
    for (const h of [2.944, 1.568]) beam(rust, [4.43, h, side * 2.18], [4.934, h, side * 2.18], 0.092)
    for (const h of [2.036, 2.928]) slab(steel, [1.67, h, 2.357 * side], 5.355, 0.075, 0.067)
    for (let j = 0; j < 6; j++) {
      const x = 3.85 - 0.782 * j
      if (j === 1 || j === 4)
        beam(brass, [x - 0.279, 2.76, 2.377 * side], [x + 0.236, 2.527, 2.377 * side], 0.026)
      else slab(steel, [x, 2.457, 2.369 * side], 0.022, 0.739, 0.045)
    }
    for (let j = 0; j < 4; j++) {
      const x = 3.327 - 0.771 * j
      slab(steel, [x, 4.202, 2.033 * side], 0.635, 0.043, 0.035)
    }
    slab(steel, [2.426, 4.706, side * 2.313], 3.268, 0.078, 0.103)
    // Narrow companionway outside the bridge.
    for (let i = 0; i < 13; i++)
      beam(steel, [4.931, i * 0.235, side * 1.91], [4.931, i * 0.235, side * 2.509], 0.031)
    for (let z of [1.905, 2.51]) beam(rust, [4.933, 0, z * side], [4.933, 3.35, z * side], 0.042)
  }
  for (let i = 0; i < 5; i++) {
    slab(steel, [3.84, 4.12, -1.51 + i * 0.75], 0.113, 0.749, 0.57, undefined, i === 4 ? lit : dark)
    slab(steel, [4.408, 2.403, -1.73 + i * 0.842], 0.122, 0.574, 0.57, undefined, dark)
  }
  for (const x of [-4.07, -2.115]) {
    const a = [x, 1.5, 0],
      b = [x - 0.81, 6.08, x < -3 ? 1.49 : -0.21]
    beam(black, a, b, 1.013, 19, 0.69)
    const d = vec(...b)
      .sub(vec(...a))
      .normalize()
    const cap = vec(...b).addScaledVector(d, 0.241)
    ring(rust, cap.toArray(), d.toArray(), 0.663, 0.085, 20)
    cyl(0, cap.toArray(), d.toArray(), 0.621, 0.06, 19, dark)
    for (const [k, d, col] of [
      [0.48, 0.36, rust],
      [0.86, 0.07, brass],
      [0.98, 0.06, steel],
    ]) {
      const m = vec(...a).lerp(vec(...b), k),
        e = vec(...a).lerp(vec(...b), k + d)
      beam(col, m.toArray(), e.toArray(), 1.055 - 0.31 * k, 20, 1.055 - 0.31 * (k + d))
    }
  }
  // One standing foremast. The mizzen lies across the raised afterdeck.
  const peak = [5.257, 10.127, -0.704],
    aft = [-14.881, 6.243, 3.39],
    stem = [16.376, 1.927, 0]
  beam(rust, [5.81, -0.147, 0], peak, 0.195, 12, 0.074)
  beam(rust, [-9.716, -0.1, 0], aft, 0.214, 10, 0.091)
  beam(rust, [-11.057, 1.26, -1.513], [-15.873, 1.28, -2.81], 0.098)
  for (const side of sides) {
    wire([5.503, 7.412, -0.503], [7.276, 0.84, side * 2.991], 0.41)
    wire([5.503, 7.412, -0.503], [2.182, 3.75, side * 2.526], 0.5)
    wire([5.503, 7.412, -0.503], [12.544, 0.79, side * 1.216], 1.372, 0.039)
    wire([5.503, 7.412, -0.503], [14.05, 1.342, side * 0.771], 0.59, 0.026)
    wire(aft, [-7.024, 0.18, side * 2.278], 1.12)
    beam(ironColor(), [-8.226, -0.1, side * 1.37], [-10.915, 2.418, side * 3.901], 0.103)
    wire([-10.915, 2.418, side * 3.901], [-11.269, -0.31, side * 3.906], 0.08)
  }
  beam(rust, [5.357, 8.63, -2.974], [5.357, 8.048, 1.871], 0.067)
  beam(rust, [5.49, 6.917, -1.864], [5.333, 6.625, 1.472], 0.08)
  wire(peak, [5.357, 8.63, -2.974], 0.244)
  wire(peak, [5.357, 8.048, 1.871], 0.187)
  wire(peak, stem, 0.98, 0.034)
  wire(aft, peak, 3.821, 0.03)
  wire([5.357, 8.048, 1.871], [-2.824, 6.1, 0.283], 1.818)
  wire([-3.936, 4.08, 1.106], [-13.097, 0.17, -0.873], 1.972)
  line(
    black,
    [
      [5.357, 8.048, 1.871],
      [6.054, 4.82, 2.665],
      [5.917, 2.248, 3.128],
      [6.143, -0.111, 3.58],
      [6.004, -1.34, 3.649],
    ],
    0.043,
    28,
  )
  for (let j = 0; j < 7; j++) {
    const pt = vec(...peak).lerp(vec(...stem), 0.17 + j * 0.097)
    pt.y -= Math.sin((0.17 + j * 0.097) * PI) * 0.99
    cyl(black, pt.toArray(), [1, -0.66, 0], 0.061, 0.234, 6)
  }
  // Acoustic survey crane and rusted winches.
  const crane = [11.024, 4.98, -2.04]
  cyl(steel, [9.56, 0.641, -1.147], up, 0.441, 1.603)
  beam(rust, [9.56, 1.414, -1.147], crane, 0.147, 9, 0.084)
  beam(steel, [9.56, 1.414, -1.147], [8.982, 2.718, -1.027], 0.131)
  wire([8.982, 2.718, -1.027], crane, 0.217)
  wire(crane, [11.301, 0.212, -2.36], 0.11)
  cyl(brass, crane, [0, 0, 1], 0.284, 0.18)
  ring(steel, [11.027, 4.98, -1.935], [0, 0, 1], 0.21, 0.048)
  for (let j = 0; j < 4; j++) {
    const x = -12.355 + j * 1.84
    cyl(black, [x, 0.459, 0], [0, 0, 1], 0.5, 2.922, 12)
    for (const z of [-1.423, 1.423]) cyl(rust, [x, 0.459, z], [0, 0, 1], 0.782, 0.104)
  }
  // A survey light points along the missing upper cable.
  const search = [3.54, 5.426, 1.13],
    dir = vec(1, 0.09, 0.528).normalize()
  cyl(black, [3.54, 5.048, 1.13], up, 0.178, 0.702, 8)
  cyl(black, [3.54, 4.822, 1.13], up, 0.327, 0.093, 10)
  for (const s of sides) {
    const handle = [3.54 - 0.238 * s, 5.44, 1.13 + 0.42 * s]
    beam(rust, [3.54, 4.928, 1.13], handle, 0.047)
    cyl(brass, handle, [-0.528, 0, 1], 0.116, 0.158, 9)
  }
  cyl(rust, search, dir.toArray(), 0.408, 0.72, 17)
  const lens = vec(...search)
    .addScaledVector(dir, 0.36)
    .toArray()
  cyl(brass, lens, dir.toArray(), 0.407, 0.073, 18)
  cyl(
    0,
    vec(...lens)
      .addScaledVector(dir, 0.048)
      .toArray(),
    dir.toArray(),
    0.349,
    0.036,
    20,
    lit,
  )
  const face = vec(...lens).addScaledVector(dir, 0.078)
  for (let j = -1; j <= 1; j++) {
    const h = j === 0 ? 0.336 : 0.278
    const x = face.x - j * 0.077,
      z = face.z + j * 0.143
    beam(steel, [x, face.y + h, z], [x, face.y - h, z], 0.023)
  }
  beam(steel, [5.114, 6.802, -0.47], [5.895, 6.8, -0.43], 0.055)
  cyl(brass, [5.881, 6.956, -0.43], up, 0.19, 0.291, 9)
  cyl(0, [5.881, 7.265, -0.43], up, 0.138, 0.33, 12, lit)
  // The old transmitter hangs from its last wire, with snapped aerial and shattered dials.
  rigging = true
  const jack = [8.083, -1.103, 3.53]
  line(
    rust,
    [[5.357, 8.048, 1.871], [6.85, 5.28, 2.748], [7.61, 3.144, 3.292], [8.211, 1.014, 3.461], jack],
    0.044,
    28,
  )
  const a = new T.Quaternion().setFromAxisAngle(vec(0, 0, 1), 0.34)
  const tx = (x, y, z) =>
    vec(x, y, z)
      .applyQuaternion(a)
      .add(vec(...jack))
      .toArray()
  const part = (c, x, y, z, w, h, d, m) => slab(c, tx(x, y, z), w, h, d, a, m)
  part(0xd96817, 0, -0.59, 0, 1.28, 1.08, 0.604)
  part(steel, 0, -0.562, 0.294, 1.093, 0.842, 0.098)
  part(black, 0, -0.562, 0.355, 0.986, 0.732, 0.065)
  for (const x of [-0.596, 0.596]) {
    part(brass, x, -0.6, 0.292, 0.063, 1, 0.043)
    part(black, x, -0.138, 0, 0.15, 0.088, 0.632)
    part(black, x, -1.041, 0, 0.15, 0.088, 0.632)
  }
  part(0xbfb792, -0.19, -0.383, 0.383, 0.445, 0.191, 0.035)
  part(0x513829, -0.192, -0.383, 0.404, 0.267, 0.026, 0.012)
  for (let i = 0; i < 5; i++) part(steel, 0.23, -0.294 - i * 0.047, 0.379, 0.262, 0.022, 0.039)
  for (let i = -1; i < 2; i++) {
    const loc = tx(i * 0.305, -0.724, 0.42)
    cyl(brass, loc, [0, 0, 1], 0.109, 0.065, 12)
    cyl(black, tx(i * 0.305, -0.724, 0.478), [0, 0, 1], 0.081, 0.048, 11)
  }
  cyl(steel, tx(0, -0.04, 0), vec(0, 1, 0).applyQuaternion(a).toArray(), 0.106, 0.166)
  beam(steel, tx(0.411, -0.058, 0), tx(0.352, 0.498, 0.013), 0.025)
  beam(rust, tx(0.352, 0.498, 0.013), tx(0.73, 0.813, -0.106), 0.016)
  line(
    black,
    [tx(-0.461, -1.052, 0), tx(-0.586, -1.67, 0.04), tx(-0.353, -1.926, 0.21), tx(-0.159, -1.763, 0.28)],
    0.027,
  )
  rigging = false
  // Clusters of encrusted shells catch the light along the sheer and broken railings.
  for (let i = 0; i < 128; i++) {
    let x = rnd(-16, 16.42),
      s = rnd() < 0.72 ? 1 : -1,
      y = rnd() > 0.5 ? rnd(0, 0.4) : rnd(0.42, 4.8)
    if (s === 1 && x > 8.48 && x < 14.1 && y < 1.7) y += 1.548
    const origin = station(x, y, s)
    const col = [0x9d7140, 0x85533a, 0x4d6448, 0x899065][i % 4]
    for (let j = 0; j < rnd(3, 8); j++) {
      const g = new T.IcosahedronGeometry(rnd(0.046, 0.145), 0)
        .scale(1, rnd(0.49, 1.25), 0.78)
        .rotateX(i * 0.44)
        .rotateZ(j * 0.71)
      add(col, g, [
        origin[0] + rnd(-0.286, 0.271),
        origin[1] + rnd(-0.19, 0.17),
        origin[2] + rnd(-0.039, 0.053) * s,
      ])
    }
  }
  for (const [mat, b] of batches) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3))
    if (b.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2))
    if (mat.vertexColors) g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3))
    g.setIndex(b.i)
    const o = new T.Mesh(g, mat)
    if (mat === radioMaterial) {
      transmitter = o
      o.name = 'Loose receiver'
      o.position.set(5.357, 8.048, 1.871)
      g.translate(-5.357, -8.048, -1.871)
    }
    group.add(o)
  }
  // Slowly moving strands left on the rails.
  const leaves = [],
    colors = [],
    idx = [],
    weight = []
  for (let j = 0; j < 147; j++) {
    const x = rnd(-16.11, 16.461),
      s = rnd() > 0.347 ? 1 : -1
    const a = station(x, 0, s)
    if (x > 8.72 && x < 14.2) continue
    const c = new T.Color([0x274a3e, 0x364832, 0x4d422f, 0x293932][j % 4])
    const h = rnd(0.153, 1.8),
      w = rnd(0.029, 0.12),
      dx = rnd(-0.51, 0.53)
    for (let k = 0; k <= 7; k++) {
      const t = k / 7,
        r = weight.length
      const u = x + t * dx + Math.sin(t * 4 + j) * 0.045,
        v = a[1] - h * t,
        z = a[2] + s * (0.091 + Math.sin(k * 0.67 + j) * 0.031)
      leaves.push(u, v, z, u + w * (1 - t * t) * (0.8 + 0.3 * Math.sin(k + j)), v + 0.012, z + 0.013)
      colors.push(c.r, c.g, c.b, c.r, c.g, c.b)
      weight.push(t, t)
      if (k) idx.push(r - 2, r - 1, r, r, r - 1, r + 1)
    }
  }
  const fronds = new T.BufferGeometry()
  fronds.setAttribute('position', new T.Float32BufferAttribute(leaves, 3))
  fronds.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  fronds.setAttribute('weight', new T.Float32BufferAttribute(weight, 1))
  fronds.setIndex(idx)
  const moss = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const time = { value: 0 }
  moss.onBeforeCompile = (s) => {
    s.uniforms.current = time
    s.vertexShader =
      'uniform float current; attribute float weight;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   transformed.x+=weight*.18*sin(position.x*2.+current*.51+weight);
   transformed.z+=weight*.11*cos(position.z+current*.7+weight*3.);
   `,
      )
  }
  group.add(new T.Mesh(fronds, moss))
  const shine = document.createElement('canvas')
  shine.width = shine.height = 128
  const c = shine.getContext('2d'),
    grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [t, a] of [
    [0, 1],
    [0.09, 0.86],
    [0.24, 0.39],
    [0.42, 0.18],
    [0.63, 0.056],
    [1, 0],
  ])
    grad.addColorStop(t, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = grad
  c.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(shine)
  const lamps = new T.SpriteMaterial({
    map,
    color: 0xff9543,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    fog: false,
  })
  for (const [x, y, z, size] of [
    [4.17, 5.42, 1.35, 5.1],
    [4.08, 4.13, 1.511, 3.7],
    [5.88, 7.28, -0.43, 2.8],
    [1.51, 2.4, 2.58, 3.4],
  ]) {
    const l = new T.Sprite(lamps)
    l.position.set(x, y, z)
    l.scale.setScalar(size)
    group.add(l)
  }
  function update(t, power = 0) {
    time.value = t
    transmitter.rotation.z = 0.024 * Math.sin(0.57 * t) + 0.006 * Math.sin(1.21 * t)
    transmitter.rotation.y = 0.053 * Math.cos(0.65 * t)
    const pulse = 0.42 + 0.043 * Math.sin(t * 1.386) + power * 0.564
    lamps.opacity = pulse
    lit.color.setRGB(1.64 * pulse, 0.676 * pulse, 0.21 * pulse)
  }
  return { group, update }
}
