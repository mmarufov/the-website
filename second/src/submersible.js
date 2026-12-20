import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const PI = Math.PI,
  turn = PI * 2
const axis = [1, 0, 0]
const up = [0, 1, 0]
const v = (a) => new T.Vector3(...a)

// Unrolled livery. The reverse side is painted independently to keep stencils upright.
function paintwork() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 2048
  const c = canvas.getContext('2d')
  let seed = 721
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const rect = (x, y, w, h, col) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  const line = (points, col, width) => {
    c.strokeStyle = col
    c.lineWidth = width
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.stroke()
  }
  const type = (text, x, y, size, col, bold = 'bold') => {
    c.fillStyle = col
    c.font = bold + ' ' + size + 'px Arial, sans-serif'
    c.fillText(text, x, y)
  }
  const ivory = '#ffe5bb',
    dark = '#3e2922'
  const g = c.createLinearGradient(0, 0, 1024, 0)
  for (const [p, k] of [
    [0, '#401d19'],
    [0.21, '#b52f09'],
    [0.41, '#f0510a'],
    [0.62, '#fc520b'],
    [0.94, '#ff4808'],
    [1, '#c52c04'],
  ])
    g.addColorStop(p, k)
  rect(0, 0, 1024, 2048, g)
  rect(315, 0, 36, 2048, ivory)
  rect(371, 0, 8, 2048, ivory)
  rect(856, 0, 9, 2048, ivory)
  function groove(x0, y0, x1, y1) {
    line(
      [
        [x0 + 1.8, y0 - 1.1],
        [x1 + 1.8, y1 - 1.1],
      ],
      '#ffb555bb',
      1.6,
    )
    line(
      [
        [x0, y0],
        [x1, y1],
      ],
      '#591801bf',
      1.8,
    )
  }
  for (const x of [247, 405, 833, 994]) {
    groove(x, 0, x, 2048)
    for (let y = 0; y < 2048; y += 28) {
      rect(x + 6, y, 4, 5, '#7b2307')
      rect(x + 6, y, 4, 2, '#ffd08d')
    }
  }
  for (const b of [1, -1]) {
    c.save()
    c.translate(b === 1 ? 0 : 1024, b === 1 ? 512 : 1536)
    c.scale(b, b)
    const fx = b === 1 ? 625 : 405
    const cx = b === 1 ? 955 : 70
    groove(8, -250, 1014, -250)
    groove(8, 75, 1014, 75)
    groove(8, 255, 1014, 255)
    rect(fx - 174, -173, 340, 3, '#f6c796')
    rect(fx - 174, 34, 340, 3, '#f6c796')
    c.save()
    c.translate(fx, 0)
    c.scale(1.74, 1)
    type('07', -104, -4, 180, ivory, 900)
    c.restore()
    type('D S V   /   7', fx - 171, -190, 17, ivory)
    type('ABYSSAL', fx + 76, -190, 17, ivory)
    for (let i = 0; i < 11; i++) rect(fx - 172 + i * 32, 20, 3, 7, ivory)
    rect(cx - 40, -188, 80, 60, ivory)
    type('LIFT', cx - 29, -162, 22, dark)
    type('HERE', cx - 29, -141, 17, dark)
    for (let i = 0; i < 18; i++) rect(cx - 30, -96 + 7 * i, i % 3 === 0 ? 25 : 13, 2, dark)
    for (const ox of [-419, 153, 306]) {
      for (let i = 0; i < 13; i++) rect(130 + i * 8, ox, rand() * 7 + 1, 24, dark)
      type('NO STEP', 117, ox + 53, 16, ivory)
    }
    for (let i = 0; i < 15; i++) {
      const x = 120 + rand() * 812,
        y = -337 - rand() * 137
      for (let j = 0; j < 6; j++) rect(x, y + j * 5, rand() * 44, 2, j === 0 ? ivory : dark)
    }
    for (const y of [195, -308]) {
      for (let i = 0; i < 12; i++) {
        const x = fx - 160 + 24 * i
        line(
          [
            [x, y],
            [x + 30, y - 27],
          ],
          ivory,
          13,
        )
      }
    }
    c.restore()
  }
  // Spalled enamel and rain under bolt heads.
  for (let i = 0; i < 2100; i++) {
    const x = rand() * 1024,
      y = rand() * 2048,
      k = rand() ** 7
    const w = (rand() * 8 + 1) * k,
      h = (rand() * 2 + 2) * k
    rect(x, y, w, h, '#44180083')
    rect(x, y + h, w, 1, '#ffe6b055')
    if (i % 10 === 0)
      line(
        [
          [x, y],
          [x + rand() * 16, y + rand() * 47],
        ],
        '#2915001f',
        1.9,
      )
  }
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function grain() {
  const size = 128,
    raw = new Uint8Array(size * size)
  let s = 5
  for (let i = 0; i < raw.length; i++) raw[i] = (s = (Math.imul(1664525, s) + 1013904223) >>> 0) >>> 24
  const t = new T.DataTexture(raw, size, size, T.RedFormat)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.needsUpdate = true
  return t
}

// Reflected waterline and striped caustic highlights. The normal follows the camera and sun.
function coat(map, noise, roughness, metalness, gloss) {
  const mat = new T.MeshStandardMaterial({ map, vertexColors: true, roughness, metalness })
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSalt = { value: noise }
    s.uniforms.uPolish = { value: gloss }
    s.vertexShader =
      'varying vec3 vPart;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart=position;')
    s.fragmentShader =
      'varying vec3 vPart;uniform sampler2D uSalt; uniform float uPolish;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 st = vPart.xy + vec2(.54,.71)*vPart.z;
      float gr = texture2D(uSalt,st*1.54).r-.5;
      float wear = texture2D(uSalt,st*.28).r-.5;
      float blot = texture2D(uSalt,st*.057).r-.5;
      float contact=1.-.28*exp(-20.*abs(vPart.x-.69))-.19*exp(-15.*abs(vPart.x+1.42));
      float sponson=length(vec2(vPart.y+.53,abs(vPart.z)-1.46));
      contact*=.61+.39*smoothstep(.34,.86,sponson+max(abs(vPart.x+.17)-1.43,0.));
      diffuseColor.rgb*=contact*(1.+.17*wear+.09*gr+.23*blot-.36*smoothstep(.55,.87,-wear-gr));
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.18*wear+.18*blot,.16,.95);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 refl = inverseTransformDirection(reflect(-normalize(vViewPosition),normal), viewMatrix);
        float high=smoothstep(.26,.99,refl.y+gr*.032);
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        vec3 water=vec3(.11,.34,.50)*high*(.18+rim*.35);
        float stripe=exp(-abs(refl.y-.68+wear*.02+sin(refl.x*8.+refl.z*7.)*.11)*20.);
        water+=vec3(.27,.66,.87)*stripe*.24*high;
        outgoingLight+=uPolish*water*(1.3-roughnessFactor*.85);
        #include <opaque_fragment>
      `,
        )
  }
  return mat
}

function domeMaterial() {
  const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false })
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 vAngle; varying vec3 vDir;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      vAngle=normalMatrix*normal;
      vDir=-mvPosition.xyz;`,
      )
    s.fragmentShader =
      'varying vec3 vAngle; varying vec3 vDir;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 n=normalize(vAngle);
      vec3 v=normalize(vDir);
      vec3 r=inverseTransformDirection(reflect(-v,n),viewMatrix);
      float f=pow(1.-max(0.,dot(n,v)),3.);
      float a=dot(r,normalize(vec3(-.2,.9,.32)));
      float b=dot(r,normalize(vec3(.36,.94,-.2)));
      float w=sin(10.*r.x+8.*r.z)+.45*sin(30.*r.z+23.*r.x);
      vec3 col=vec3(.001,.006,.009);
      col+=vec3(.008,.082,.128)*smoothstep(-.03,1.,r.y+w*.05);
      col+=vec3(.21,.72,.92)*(f*.541+pow(max(0.,a),14.)*.64+pow(max(0.,b),80.)*1.25);
      col+=vec3(.33,.74,.83)*exp(-abs(r.y-.85+w*.026)*64.)*smoothstep(-.15,.8,r.x)*.56;
      col+=vec3(.23,.56,.7)*exp(-abs(r.y-.65+w*.035)*31.)*smoothstep(-.11,.45,r.z)*.43;
      col+=vec3(.05,.022,.002)*smoothstep(.892,.997,dot(r,normalize(vec3(.65,-.32,.68))));
      outgoingLight=col;
      diffuseColor.a=clamp(.82+f+col.b*.34,.75,1.);
      #include <opaque_fragment>
    `,
      )
  }
  return m
}

// Turn a machined profile around local X. Coordinates in the profile are [X,radius].
function turned(path, sides) {
  const p = [],
    uv = [],
    ix = [],
    nm = []
  for (let i = 0; i < path.length; i++) {
    const [x, r] = path[i],
      a = path[Math.max(0, i - 1)],
      b = path[Math.min(path.length - 1, i + 1)]
    const d = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1
    for (let j = 0; j <= sides; j++) {
      const t = (turn * j) / sides,
        y = Math.cos(t),
        z = Math.sin(t)
      p.push(x, y * r, z * r)
      nm.push((a[1] - b[1]) / d, ((b[0] - a[0]) * y) / d, ((b[0] - a[0]) * z) / d)
      uv.push((x + 2.4) / 3.18, 1 - j / sides)
      if (i && j) {
        const k = i * (sides + 1) + j
        ix.push(k - sides - 2, k - sides - 1, k, k, k - 1, k - sides - 2)
      }
    }
  }
  const g = new T.BufferGeometry()
  for (const [key, arr, width] of [
    ['position', p, 3],
    ['normal', nm, 3],
    ['uv', uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(arr, width))
  g.setIndex(ix)
  return g
}

export function makeSub() {
  const group = new T.Group()
  group.name = 'DSV 07'
  const salt = grain()
  const enamel = coat(paintwork(), salt, 0.36, 0.19, 0.81)
  const paint = coat(null, salt, 0.39, 0.24, 0.82)
  const satin = coat(null, salt, 0.3, 0.67, 1.4)
  const rubber = coat(null, salt, 0.7, 0.07, 0.22)
  const bright = new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(6, 3.5, 3) })
  const lamp = new T.MeshBasicMaterial({ color: new T.Color(5, 4, 2.6) })
  const beacon = new T.MeshBasicMaterial()
  const iron = 0x262b31,
    seal = 0x13161a,
    gun = 0x4d565a,
    alloy = 0x96958b,
    bronze = 0xbd7740
  const orange = 0xf74305,
    cream = 0xffddb2,
    gold = 0xff9e0b
  const buckets = new Map()
  const normalMatrix = new T.Matrix3(),
    matrix = new T.Matrix4(),
    vec = new T.Vector3()
  const spin = new T.Quaternion(),
    scale = new T.Vector3(1, 1, 1)
  function add(material, color, shape, pos = [0, 0, 0], rot = null) {
    if (!buckets.has(material)) buckets.set(material, { p: [], n: [], c: [], u: [], i: [] })
    const batch = buckets.get(material),
      i0 = batch.p.length / 3,
      shade = new T.Color(color)
    const { position, normal, uv } = shape.attributes
    matrix.compose(v(pos), rot || spin, scale)
    normalMatrix.getNormalMatrix(matrix)
    for (let i = 0; i < position.count; i++) {
      vec.fromBufferAttribute(position, i).applyMatrix4(matrix)
      batch.p.push(vec.x, vec.y, vec.z)
      vec.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix)
      batch.n.push(vec.x, vec.y, vec.z)
      batch.c.push(shade.r, shade.g, shade.b)
      if (material.map) batch.u.push(uv.getX(i), uv.getY(i))
    }
    if (shape.index) for (const i of shape.index.array) batch.i.push(i + i0)
    else for (let i = 0; i < position.count; i++) batch.i.push(i + i0)
  }
  const orient = (src, dest) => new T.Quaternion().setFromUnitVectors(v(src), v(dest).normalize())
  function flush(parent) {
    for (const [material, b] of buckets) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3))
      if (b.u.length) g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2))
      g.setIndex(b.i)
      parent.add(new T.Mesh(g, material))
    }
    buckets.clear()
  }
  const lat = (mat, col, path, n = 56, o, dir = axis) => add(mat, col, turned(path, n), o, orient(axis, dir))
  const tube = (mat, col, p, r, k = 6, s = 14) =>
    add(mat, col, new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v)), s, r, k, false))
  const box = (mat, col, p, size, r = 0, rot) =>
    add(mat, col, r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size), p, rot)
  const ball = (mat, col, p, r, n = 10) =>
    add(mat, col, new T.SphereGeometry(r, n, Math.max((n * 0.55) | 0, 5)), p)
  const cyl = (mat, col, p, dir, r, len, n = 14, top = r) =>
    add(mat, col, new T.CylinderGeometry(top, r, len, n), p, orient(up, dir))
  const rod = (mat, col, p, q, r, n = 10) =>
    cyl(mat, col, v(p).lerp(v(q), 0.5).toArray(), v(p).sub(v(q)).toArray(), r, v(p).distanceTo(v(q)), n)
  const ring = (mat, col, p, dir, r, w, n = 48, m = 7) =>
    add(mat, col, new T.TorusGeometry(r, w, m, n), p, orient([0, 0, 1], dir))
  const wheel = (n, fn) => {
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * turn) / n
      fn(Math.cos(t), Math.sin(t), t, i)
    }
  }
  const sides = [-1, 1]
  const shift = (p, d, l) => v(p).addScaledVector(v(d).normalize(), l).toArray()

  // A segmented orange pressure vessel, tapered aft, bolted to an acrylic cabin.
  lat(
    enamel,
    0xffffff,
    [
      [-2.4, 0.6],
      [-2.28, 0.78],
      [-2.05, 0.94],
      [-1.68, 1.16],
      [-1.32, 1.295],
      [-0.9, 1.391],
      [-0.5, 1.44],
      [0.04, 1.48],
      [0.49, 1.477],
      [0.74, 1.448],
      [0.79, 1.41],
    ],
    80,
  )
  lat(
    rubber,
    seal,
    [
      [0.7, 1.43],
      [0.74, 1.47],
      [0.86, 1.47],
      [0.91, 1.43],
      [1.04, 1.43],
      [1.06, 1.34],
      [1.075, 1.335],
    ],
    80,
  )
  lat(
    paint,
    orange,
    [
      [0.79, 1.46],
      [0.81, 1.495],
      [0.86, 1.515],
      [1.047, 1.51],
      [1.1, 1.47],
      [1.112, 1.416],
    ],
    80,
  )
  ring(rubber, iron, [0.773, 0, 0], axis, 1.48, 0.027, 74)
  ring(satin, alloy, [1.111, 0, 0], axis, 1.46, 0.037, 74)
  ring(satin, bronze, [0.86, 0, 0], axis, 1.514, 0.012, 74)
  ring(rubber, seal, [1.146, 0, 0], axis, 1.418, 0.047, 74)
  wheel(42, (y, z, t, i) => {
    const d = [0, y, z]
    cyl(satin, iron, [0.974, y * 1.513, z * 1.513], d, 0.048, 0.017, 10)
    cyl(satin, i % 4 === 0 ? bronze : alloy, [0.974, y * 1.53, z * 1.53], d, 0.032, 0.028, 6)
  })
  for (const [x, r] of [
    [-1.54, 1.223],
    [-1.14, 1.344],
    [-0.988, 1.38],
  ]) {
    ring(rubber, iron, [x, 0, 0], axis, r, 0.021, 66)
  }
  wheel(15, (y, z, t, i) => {
    const d = [0, y, z]
    box(satin, gun, [-1.16, 1.34 * y, 1.34 * z], [0.16, 0.051, 0.106], 0, orient(up, d))
    cyl(satin, alloy, [-1.16, y * 1.37, z * 1.37], d, 0.032, 0.023, 6)
  })

  // Black cabin wall, concentric seals and exposed control pedestal.
  cyl(rubber, 0x11181e, [1.044, 0, 0], axis, 1.41, 0.085, 66)
  ring(satin, alloy, [1.078, 0, 0], axis, 1.278, 0.032, 65)
  ring(bright, 0xe48740, [1.091, 0, 0], axis, 1.19, 0.014, 68)
  for (const s of sides) {
    box(rubber, iron, [1.33, -0.53, 0.74 * s], [0.53, 0.51, 0.26], 0.09)
    box(rubber, seal, [1.44, 0.07, 0.72 * s], [0.26, 0.72, 0.21], 0.08)
    box(paint, 0x854826, [1.43, 0.38, 0.72 * s], [0.25, 0.096, 0.17], 0.02)
    box(satin, gun, [1.87, -0.36, 0.53 * s], [0.44, 0.17, 0.38], 0.065)
    box(bright, 0xf8974d, [1.85, -0.263, 0.53 * s], [0.235, 0.032, 0.23], 0.01)
    for (let j = 0; j < 8; j++) {
      box(
        bright,
        j % 3 ? 0xf68b35 : 0x67dffb,
        [2.097, -0.355, 0.354 * s + j * 0.045 * s],
        [0.012, 0.019, 0.023],
      )
    }
    for (let j = 0; j < 4; j++) {
      box(bright, j % 3 ? 0xffad5e : 0x51d2fe, [1.104, 0.18 + j * 0.06, 0.91 * s], [0.035, 0.018, 0.09])
    }
    rod(satin, gun, [1.115, 0.7, 0.7 * s], [1.48, 0.7, 0.55 * s], 0.032)
    rod(bright, 0xffb96e, [1.46, 0.67, 0.56 * s], [1.46, 0.22, 0.86 * s], 0.023)
  }
  box(rubber, iron, [1.62, -0.68, 0], [1.12, 0.31, 1.44], 0.124)
  box(rubber, seal, [2.12, -0.36, 0], [0.42, 0.43, 0.58], 0.065)
  box(bright, 0xffad54, [2.33, -0.35, 0], [0.022, 0.018, 0.36])
  for (let j = 0; j < 5; j++) box(bright, 0x50c8ff, [2.33, -0.423, -0.177 + j * 0.083], [0.022, 0.023, 0.044])
  const glass = new T.Mesh(
    new T.SphereGeometry(1.44, 84, 38, 0, turn, 0, 1.688).rotateZ(-PI / 2),
    domeMaterial(),
  )
  glass.position.x = 1.31
  glass.name = 'Acrylic bell'
  group.add(glass)

  // Three independently driven screw assemblies, with open annular guards.
  const hubs = []
  function engine(x, y, z, r) {
    const origin = [x, y, z]
    hubs.push({ origin, r })
    const shell = (mat, c, path) =>
      lat(
        mat,
        c,
        path.map(([a, b]) => [a * r, b * r]),
        40,
        origin,
      )
    shell(rubber, iron, [
      [-0.42, 1.035],
      [-0.39, 1.09],
      [-0.18, 1.11],
      [0.19, 1.05],
      [0.29, 1.01],
      [0.29, 0.91],
      [-0.41, 0.91],
      [-0.42, 1.035],
    ])
    shell(paint, orange, [
      [-0.34, 1.1],
      [-0.3, 1.129],
      [0.12, 1.107],
      [0.23, 1.051],
      [0.25, 1.01],
    ])
    shell(satin, gun, [
      [-0.45, 0.94],
      [-0.47, 0.97],
      [-0.47, 1.039],
      [-0.43, 1.067],
      [-0.379, 1.097],
    ])
    shell(paint, cream, [
      [-0.21, 1.131],
      [-0.12, 1.128],
    ])
    shell(satin, iron, [
      [-0.35, 0.001],
      [-0.26, 0.16],
      [0, 0.21],
      [0.65, 0.23],
      [0.85, 0.45],
    ])
    wheel(6, (a, b) =>
      rod(
        satin,
        gun,
        [x + 0.21 * r, y + a * 0.16 * r, z + b * 0.16 * r],
        [x + 0.21 * r, y + a * 0.96 * r, z + b * 0.96 * r],
        r * 0.035,
        5,
      ),
    )
    wheel(14, (a, b) =>
      cyl(satin, alloy, [x - 0.472 * r, y + a * r, z + b * r], axis, r * 0.029, r * 0.025, 6),
    )
  }
  lat(
    satin,
    iron,
    [
      [-2.61, 0.2],
      [-2.52, 0.42],
      [-2.35, 0.62],
      [-2.215, 0.66],
    ],
    52,
  )
  wheel(17, (y, z, t, i) => {
    rod(satin, i % 2 ? bronze : gun, [-2.49, 0.327 * y, 0.327 * z], [-2.239, 0.809 * y, 0.809 * z], 0.043, 6)
    rod(rubber, iron, [-2.24, 0.85 * y, 0.85 * z], [-1.53, 1.235 * y, 1.235 * z], 0.03, 7)
  })
  ring(satin, gun, [-2.23, 0, 0], axis, 0.819, 0.044, 49)
  engine(-2.75, 0, 0, 0.775)
  // The tailplanes have a raked edge; a narrow band of bare metal takes impact.
  function fin(points, depth, p, mat, col, angle = 0) {
    const shape = new T.Shape()
    points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
    shape.closePath()
    const geo = new T.ExtrudeGeometry(shape, {
      depth,
      bevelSegments: 2,
      bevelSize: 0.022,
      bevelThickness: 0.022,
      steps: 1,
    })
      .translate(0, 0, -depth / 2)
      .rotateX(angle)
    add(mat, col, geo, p)
  }
  fin(
    [
      [-2.41, 0.83],
      [-2.61, 1.51],
      [-2.47, 1.62],
      [-2.15, 1.62],
      [-1.39, 1.18],
      [-1.82, 0.87],
    ],
    0.085,
    [0, 0, 0],
    paint,
    orange,
  )
  fin(
    [
      [-2.595, 1.375],
      [-2.595, 1.47],
      [-1.938, 1.47],
      [-1.773, 1.375],
    ],
    0.095,
    [0, 0, 0],
    paint,
    cream,
  )
  rod(satin, alloy, [-2.51, 1.65, 0], [-2.14, 1.65, 0], 0.033, 8)
  for (const s of sides) {
    fin(
      [
        [-2.009, 0.7],
        [-1.981, 1.69],
        [-1.852, 1.78],
        [-1.33, 1.63],
        [-1.12, 0.72],
      ],
      0.078,
      [0, -0.31, 0],
      satin,
      gun,
      (s * PI) / 2,
    )
    engine(-2.21, -0.51, s * 1.487, 0.452)
    const pos = [0, -0.51, s * 1.487]
    lat(
      rubber,
      iron,
      [
        [-1.94, 0.2],
        [-1.76, 0.34],
        [-1.5, 0.36],
        [-1.41, 0.27],
        [-0.1, 0.265],
        [1.16, 0.255],
        [1.65, 0.22],
        [1.73, 0.02],
      ],
      40,
      pos,
    )
    lat(
      paint,
      orange,
      [
        [-1.818, 0.3],
        [-1.76, 0.351],
        [-1.68, 0.369],
        [-1.25, 0.365],
        [-1.13, 0.318],
        [-1.05, 0.279],
      ],
      40,
      pos,
    )
    lat(
      paint,
      orange,
      [
        [0.25, 0.26],
        [0.36, 0.278],
        [1.24, 0.277],
        [1.44, 0.255],
        [1.63, 0.185],
        [1.705, 0.09],
        [1.72, 0.002],
      ],
      40,
      pos,
    )
    for (const [p, r] of [
      [-1.45, 0.365],
      [-1.185, 0.328],
      [0.37, 0.28],
      [1.245, 0.277],
    ]) {
      ring(satin, gun, [p, ...pos.slice(1)], axis, r, 0.027, 32)
    }
    lat(
      paint,
      cream,
      [
        [0.98, 0.281],
        [1.115, 0.281],
      ],
      36,
      pos,
    )
    lat(
      paint,
      cream,
      [
        [0.93, 0.281],
        [0.95, 0.281],
      ],
      36,
      pos,
    )
    // Slatted gill vents give the vehicle a readable broadside silhouette.
    box(rubber, iron, [-0.399, -0.492, s * 1.71], [1.44, 0.404, 0.118], 0.045)
    for (let i = 0; i < 13; i++) {
      box(
        satin,
        i === 0 || i === 12 ? bronze : gun,
        [-1.001 + i * 0.101, -0.487, s * 1.775],
        [0.038, 0.348, 0.078],
        0.009,
        new T.Quaternion().setFromAxisAngle(v(up), -0.35 * s),
      )
    }
    box(bright, s === 1 ? 0xff2614 : 0x48fbb9, [-1.44, -0.51, s * 1.854], [0.178, 0.031, 0.014])
    for (const x of [-1.54, -0.77, 0.36, 1.18]) {
      box(satin, gun, [x, -0.59, s * 1.255], [0.092, 0.18, 0.61], 0.03)
      box(
        satin,
        iron,
        [x, -0.74, s * 1.4],
        [0.105, 0.75, 0.139],
        0.025,
        new T.Quaternion().setFromAxisAngle(v(axis), s * 0.27),
      )
    }
    // Flexible umbilicals, exposed brass lines, protection rails and two grounded skids.
    for (const j of [0, 1, 2]) {
      const h = j * 0.054
      tube(
        j === 2 ? satin : rubber,
        j === 2 ? bronze : seal,
        [
          [-2.26, 0.02, 0.786 * s],
          [-1.93, -0.03, (1.11 + h) * s],
          [-1.61, -0.086, (1.31 + h) * s],
          [-0.98, -0.156, (1.48 + h) * s],
          [-0.25, -0.173, (1.517 + h) * s],
          [0.24, -0.157, (1.51 + h) * s],
          [0.59, -0.29, (1.46 + h) * s],
        ],
        0.023,
        6,
        25,
      )
    }
    tube(
      satin,
      alloy,
      [
        [-1.72, -0.56, s * 1.5],
        [-1.75, -0.83, s * 1.77],
        [-1.45, -0.921, s * 1.86],
        [0.66, -0.884, s * 1.84],
        [1.57, -0.847, s * 1.651],
        [1.94, -0.64, s * 1.39],
      ],
      0.04,
      7,
      24,
    )
    tube(
      rubber,
      seal,
      [
        [-2.15, -1.24, s * 0.917],
        [-1.85, -1.55, s * 1.033],
        [-1.61, -1.58, s * 1.045],
        [1.53, -1.58, s * 1.045],
        [1.845, -1.447, s * 1.045],
        [1.994, -1.123, s * 0.952],
      ],
      0.082,
      8,
      34,
    )
    ball(rubber, seal, [-2.15, -1.24, s * 0.917], 0.082)
    ball(rubber, seal, [1.994, -1.123, s * 0.952], 0.082)
    box(satin, gun, [-0.01, -1.65, s * 1.046], [3.47, 0.061, 0.19], 0.027)
    box(paint, orange, [-0.01, -1.6, s * 1.125], [2.92, 0.058, 0.047], 0.014)
    for (const j of [-1, 1]) {
      rod(satin, gun, [j * 1.5, -1.55, s * 1.04], [j * 1.155, -0.76, s * 1.47], 0.063)
      rod(satin, gun, [j * 1.5, -1.55, s * 1.04], [j * 1.25, -1.14, s * 0.58], 0.057)
      if (s === 1) rod(satin, gun, [j * 1.5, -1.53, -1.05], [j * 1.5, -1.53, 1.05], 0.05)
      cyl(satin, alloy, [j * 1.48, -1.546, s * 1.14], [0, 0, s], 0.064, 0.025, 6)
    }
    // External air cylinders.
    const tank = [0, -1.068, s * 1.17]
    lat(
      paint,
      cream,
      [
        [-1.53, 0.008],
        [-1.477, 0.117],
        [-1.415, 0.167],
        [-1.28, 0.185],
        [0.79, 0.185],
        [0.93, 0.163],
        [1.015, 0.104],
        [1.041, 0.056],
      ],
      21,
      tank,
    )
    for (const x of [-1.11, -0.99, 0.427, 0.544])
      ring(satin, iron, [x, ...tank.slice(1)], axis, 0.185, 0.027, 19, 6)
    cyl(satin, bronze, [1.07, ...tank.slice(1)], axis, 0.086, 0.16, 7)
    tube(
      rubber,
      seal,
      [
        [1.1, ...tank.slice(1)],
        [1.41, -1.1, 1.07 * s],
        [1.49, -1.13, s * 0.72],
        [1.34, -0.81, s * 0.44],
      ],
      0.027,
    )
    // Each search lamp is built on its own optical axis.
    const p = [2.19, -0.46, s * 1.355],
      d = [1, -0.115, 0.075 * s]
    rod(satin, iron, [1.39, -0.53, s * 1.487], [1.838, -0.414, s * 1.488], 0.118)
    rod(satin, iron, [1.95, -0.434, s * 1.355], [1.68, -0.83, s * 1.59], 0.038)
    ring(satin, bronze, [1.659, -0.472, 1.493 * s], axis, 0.116, 0.02, 18)
    cyl(satin, gun, [1.838, -0.414, s * 1.533], [0, 0, s], 0.099, 0.098, 16)
    cyl(satin, alloy, [1.838, -0.414, s * 1.589], [0, 0, s], 0.057, 0.039, 6)
    tube(
      rubber,
      seal,
      [
        [1.54, -0.43, s * 1.487],
        [1.76, -0.171, s * 1.57],
        [1.928, -0.16, s * 1.459],
        [2.04, -0.38, s * 1.411],
      ],
      0.035,
    )
    lat(
      rubber,
      seal,
      [
        [-0.537, 0.04],
        [-0.42, 0.18],
        [-0.32, 0.212],
        [-0.07, 0.214],
        [-0.02, 0.22],
        [0.013, 0.191],
        [0.013, 0.178],
      ],
      32,
      p,
      d,
    )
    lat(
      paint,
      orange,
      [
        [-0.296, 0.212],
        [-0.241, 0.225],
        [-0.095, 0.225],
        [-0.087, 0.21],
      ],
      32,
      p,
      d,
    )
    ring(satin, alloy, shift(p, d, 0.009), d, 0.194, 0.019, 36)
    ring(satin, bronze, shift(p, d, -0.088), d, 0.227, 0.012, 36)
    cyl(lamp, 0xffffff, p, d, 0.175, 0.009, 34)
    wheel(6, (y, z) =>
      cyl(lamp, cream, shift([p[0], p[1] + y * 0.112, p[2] + z * 0.112], d, 0.005), d, 0.023, 0.006, 8),
    )
    for (let j = 0; j < 3; j++) {
      const q = [1.203, 0.89 + j * 0.119, s * (1.215 - j * 0.104)]
      cyl(rubber, iron, q, axis, 0.092, 0.279, 14)
      cyl(bright, j === 1 ? 0xffb052 : 0xffecce, [1.344, q[1], q[2]], axis, 0.063, 0.012)
      ring(satin, bronze, [1.349, q[1], q[2]], axis, 0.068, 0.009, 16, 5)
    }
    tube(
      satin,
      gun,
      [
        [0.66, 0.79, s * 1.16],
        [0.928, 0.783, s * 1.324],
        [1.12, 0.849, s * 1.28],
        [1.109, 1.18, s * 0.948],
        [0.956, 1.28, s * 0.9],
        [0.84, 1.21, s * 0.82],
      ],
      0.036,
    )
  }
  // Service hatch and lifting lugs.
  cyl(rubber, seal, [-0.2, 1.434, 0], up, 0.548, 0.161, 50)
  cyl(satin, gun, [-0.2, 1.531, 0], up, 0.541, 0.058, 50)
  cyl(paint, orange, [-0.2, 1.581, 0], up, 0.471, 0.068, 50)
  ring(satin, alloy, [-0.2, 1.61, 0], up, 0.409, 0.018, 45)
  cyl(satin, iron, [-0.2, 1.663, 0], up, 0.083, 0.18)
  ring(paint, gold, [-0.2, 1.75, 0], up, 0.235, 0.02, 30)
  wheel(5, (x, z) => rod(satin, gun, [-0.2, 1.747, 0], [-0.2 + x * 0.231, 1.747, z * 0.231], 0.021, 7))
  wheel(16, (x, z) => cyl(satin, alloy, [-0.2 + x * 0.506, 1.574, z * 0.506], up, 0.022, 0.031, 6))
  for (const s of sides) {
    tube(
      satin,
      alloy,
      [
        [-1.43, 0.82, s * 0.9],
        [-1.34, 1.159, s * 0.924],
        [-1.11, 1.241, s * 0.929],
        [0.406, 1.312, s * 0.944],
        [0.56, 1.223, s * 0.942],
        [0.572, 1.027, s * 0.937],
      ],
      0.039,
    )
    for (const x of [-1.35, 0.54]) {
      box(paint, orange, [x, x < 0 ? 1.022 : 1.122, s * 0.912], [0.239, 0.134, 0.137], 0.038)
      cyl(satin, alloy, [x, x < 0 ? 1.03 : 1.122, s * 0.978], [0, 0, s], 0.041, 0.031, 6)
    }
  }
  cyl(satin, gun, [-1.14, 1.34, 0], up, 0.224, 0.252, 16)
  cyl(paint, orange, [-1.14, 1.56, 0], up, 0.168, 0.32, 21)
  cyl(satin, bronze, [-1.14, 1.719, 0], up, 0.179, 0.045, 21)
  cyl(beacon, 0xffffff, [-1.14, 1.827, 0], up, 0.112, 0.17, 20)
  ball(beacon, 0xffffff, [-1.14, 1.914, 0], 0.112, 18)
  ring(satin, iron, [-1.14, 1.887, 0], up, 0.116, 0.012, 25)
  for (const s of sides) {
    cyl(satin, iron, [-1.62, 1.229, s * 0.295], up, 0.067, 0.292, 9)
    rod(satin, alloy, [-1.62, 1.361, s * 0.295], [-1.795, 1.91 + s * 0.12, s * 0.306], 0.019, 7)
    ball(paint, orange, [-1.795, 1.91 + s * 0.12, s * 0.306], 0.036)
  }
  flush(group)

  const screws = hubs.map(({ origin, r }) => {
    const rotor = new T.Group()
    rotor.position.set(...origin)
    wheel(5, (y, z, t) => {
      const blade = new T.SphereGeometry(0.19 * r, 11, 6)
        .scale(0.296, 2.16, 1)
        .rotateY(0.557)
        .rotateX(0.28)
        .rotateX(t)
      add(satin, bronze, blade, [-0.09 * r, y * 0.5 * r, z * 0.5 * r])
    })
    lat(
      satin,
      bronze,
      [
        [-0.423, 0.001],
        [-0.396, 0.1],
        [-0.287, 0.173],
        [-0.21, 0.202],
        [0, 0.21],
      ].map(([x, y]) => [x * r, y * r]),
      24,
    )
    flush(rotor)
    group.add(rotor)
    return rotor
  })

  const flare = document.createElement('canvas')
  flare.width = flare.height = 128
  const g = flare.getContext('2d')
  const falloff = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [stop, alpha] of [
    [0, 1],
    [0.14, 0.63],
    [0.28, 0.225],
    [0.53, 0.062],
    [1, 0],
  ])
    falloff.addColorStop(stop, 'rgba(255,255,255,' + alpha + ')')
  g.fillStyle = falloff
  g.fillRect(0, 0, 128, 128)
  const glow = new T.CanvasTexture(flare)
  function halo(color, p, size) {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: glow, color, depthWrite: false, blending: T.AdditiveBlending, fog: false }),
    )
    s.position.set(...p)
    s.scale.setScalar(size)
    group.add(s)
    return s
  }
  const lenses = sides.map((s) => halo(0xffecd5, [2.256, -0.46, 1.36 * s], 1.61))
  for (const s of sides) {
    const wash = halo(0xffdba3, [1.408, 1.02, 1.13 * s], 0.943)
    wash.material.opacity = 0.42
  }
  const ping = halo(0xff4711, [-1.14, 1.913, 0], 1.241)
  function update(t, power = 0) {
    const send = Math.pow(0.5 + 0.5 * Math.cos(t * 3.14), 14)
    beacon.color.setRGB(1.11 + send * 4 + power * 3, 0.023 + 0.24 * send + 0.3 * power, 0.004)
    ping.material.opacity = 0.15 + send * 0.91 + 0.5 * power
    for (const s of lenses) s.material.opacity = 0.67 + 0.33 * power
    lamp.color.setRGB(5 + power * 4, 4 + power * 4, 2.3 + power * 5)
    screws.forEach((m, i) => (m.rotation.x = t * (i % 2 === 0 ? 5 : -7)))
  }
  update(0, 0)
  return { group, update }
}
