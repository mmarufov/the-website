import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
  DoubleSide,
} from 'three'

const { sin, cos, PI, sqrt, abs, max, min, pow, exp } = Math
const tau = PI * 2
const vector = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const lerp = (a, b, t) => a + (b - a) * t
const mixColor = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const ink = [22, 19, 23],
  blue = [28, 32, 39],
  bronze = [121, 71, 39],
  gold = [219, 160, 87],
  champagne = [255, 225, 171]
const species = [
  [255, 80, 27],
  [72, 210, 240],
  [195, 240, 90],
  [234, 100, 194],
  [255, 189, 47],
]

// Each surface has an optical response. The groom and the eye facets share the
// dark lacquer of the shell, but collect different parts of the studio lighting.
const SHELL = 0,
  FIBER = 1,
  EYE = 2,
  ALLOY = 3
const vertexShader = /* glsl */ `
  attribute vec3 pigment;
  attribute vec4 treatment;
  uniform vec3 tint;
  uniform float time;
  uniform float flight;
  varying vec3 dye, pos, N, V, localNormal;
  varying vec3 surface;
  void main(){
    vec3 p = position;
    float wind = abs(treatment.z);
    // Each leg follows a small independent arc, pinned at its coxa.
    if (treatment.z < -2.) {
      float reach = smoothstep(21.,58.,abs(position.x));
      float flex = sin(.037*position.y + time*2.2 + sign(position.x));
      p.x += reach*sign(p.x)*(flex*1.25 - (4.+3.*flex)*flight);
      p.y += reach*(flex*2.+3.*flight);
      p.z -= reach*(2.*flex+8.*flight);
      wind=0.;
    }
    float swing = sin(time*4.1+p.y*.052+p.x*.025);
    float buzz = sin(time*21.5+p.y*.116+p.z*.07);
    p.x += (swing*.26 + buzz*flight*.52)*wind;
    p.z += (swing*.24 + buzz*flight*.28)*wind;
    vec4 viewPosition = modelViewMatrix*vec4(p,1.);
    V = -viewPosition.xyz;
    N = normalMatrix*normal;
    localNormal = normal;
    pos = position;
    dye = pigment + treatment.y*tint;
    surface = vec3(treatment.xw,sign(treatment.z));
    gl_Position = projectionMatrix*viewPosition;
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 dye, pos, N, V, localNormal;
  varying vec3 surface;
  float n3(vec3 p) {
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  vec2 cell(vec2 p){
    vec2 s=vec2(1.,1.73205);
    vec2 a=mod(p,s)-.5*s, b=mod(p+.5*s,s)-.5*s;
    return dot(a,a) < dot(b,b) ? a : b;
  }
  float spec(vec3 n,vec3 h,float strength){
    return pow(max(dot(n,h),0.),strength);
  }
  void main(){
    vec3 n=normalize(N);
    vec3 v=normalize(V);
    float nv=clamp(dot(n,v),0.,1.);
    vec3 l=normalize(vec3(-.66,.81,.79));
    vec3 kick=normalize(vec3(.93,-.22,.36));
    float key=clamp(dot(n,l)*.5+.5,0.,1.);
    float rim=(1.-nv)*(1.-nv);
    float noise=mix(.5,n3(floor(pos*10.)),1.-smoothstep(.3,.85,length(fwidth(pos))));
    vec3 warm=vec3(1.,.84,.62);
    vec3 cool=vec3(.43,.70,.92);
    vec3 h=normalize(v+l);
    vec3 hk=normalize(v+kick);
    vec3 rgb=dye*(.37+.85*key);
    if(surface.x < .5){
      // Brushed cuticle, blue-black at normal incidence, warm at grazing angles.
      float oil=.5+.5*cos(9.*nv+pos.y*.13+pos.x*.06);
      vec3 film=mix(cool,warm,oil);
      rgb += film*(.05+.10*noise)*spec(n,h,10.);
      rgb += warm*spec(n,h,58.)*(.13+.1*noise);
      rgb += cool*.14*spec(n,hk,59.);
      rgb += film*rim*.13;
    }else if(surface.x < 1.5){
      float silk=spec(n,h,12.)+.51*spec(n,hk,20.);
      // A dark edge and a fine highlight down each fiber.
      float resolved=1.-smoothstep(.5,1.5,fwidth(surface.z));
      float glint=1.-smoothstep(.02,.23,abs(surface.z-.28));
      rgb *= 1.+resolved*(glint*.24-abs(surface.z)*.33);
      rgb += warm*(.035+noise*.06)*silk + rim*vec3(.09,.06,.04);
    }else if(surface.x < 2.5){
      // Offset triangular lattice over the curved cornea. Suppress below
      // sampling resolution while leaving the large catchlights intact.
      vec2 uv = normalize(localNormal).xy*15.6;
      float fade = 1.-smoothstep(.38,1.04,length(fwidth(uv)));
      vec2 f=cell(uv);
      float r=length(f);
      float grain=n3(vec3(floor(2.*(uv-f)+.5),12.));
      vec3 lens=normalize(n+vec3(f*.24*fade,0.));
      vec3 ref=reflect(-v,n);
      vec3 facet=mix(cool,warm,smoothstep(-.55,.92,n.y));
      rgb *= .72;
      rgb += facet*(.075+.19*spec(lens,h,9.)+.12*rim)*mix(.74,(1.-smoothstep(.32,.51,r))*(.5+grain*.68),fade);
      rgb += cool*.7*spec(n,hk,240.) + warm*spec(lens,h,32.)*.24;
      float window=dot((ref-l)*vec3(1.1,1.8,1.),(ref-l)*vec3(1.1,1.8,1.));
      rgb += vec3(1.,.97,.84)*(1.-smoothstep(.018,.048,window));
      rgb += vec3(1.,.85,.63)*spec(lens,normalize(v+vec3(-.84,.25,.46)),530.);
      rgb += rim*cool*.12;
    }else{
      rgb *= .67+.34*noise;
      rgb += warm*.66*spec(n,h,22.) + vec3(1.,.95,.79)*.4*spec(n,h,128.);
      rgb += cool*.28*spec(n,hk,48.);
      rgb += rim*warm*.18;
    }
    // Colors above are authored in display space.
    rgb *= surface.y;
    gl_FragColor=vec4(mix(rgb/12.92,pow(max(vec3(0.),(rgb+.055)/1.055),vec3(2.4)),step(vec3(.04045),rgb)),1.);
    #include <colorspace_fragment>
  }
`

// One buffer per independently animated assembly.
function batch(limbs = false) {
  const p = [],
    n = [],
    c = [],
    a = [],
    index = []
  function put(point, normal, pigment, kind = SHELL, tint = 0, flex = 0, shade = 1) {
    p.push(point.x, point.y, point.z)
    n.push(normal.x, normal.y, normal.z)
    c.push(pigment[0] / 255, pigment[1] / 255, pigment[2] / 255)
    a.push(kind, tint, limbs ? -3 : flex, shade)
    return p.length / 3 - 1
  }
  function bridge(start, count) {
    for (let j = 0; j < count; j++) {
      const i = start + j,
        k = start + ((j + 1) % count)
      index.push(i, i + count, k, k, i + count, k + count)
    }
  }
  function ellipsoid(center, r, color, kind = SHELL, rows = 12, sides = 22, tint = 0) {
    for (let i = 0; i <= rows; i++) {
      const angle = PI * (i / rows - 0.5)
      const start = p.length / 3
      for (let j = 0; j < sides; j++) {
        const u = (tau * j) / sides
        const point = vector(cos(angle) * cos(u), sin(angle), cos(angle) * sin(u))
        const normal = point.clone().divide(r).normalize()
        point.multiply(r).add(center)
        put(point, normal, color, kind, tint)
      }
      if (i) bridge(start - sides, sides)
    }
  }
  function tube(path, radius, color, sides = 6, kind = SHELL, tint = 0, shade = 1) {
    let b = vector(0, 0, 1)
    for (let i = 0; i < path.length; i++) {
      const D = path[min(i + 1, path.length - 1)]
        .clone()
        .sub(path[max(0, i - 1)])
        .normalize()
      if (abs(D.dot(b)) > 0.99) b.set(1, 0, 0)
      const w = D.clone().cross(b).normalize()
      b = w.clone().cross(D).normalize()
      const start = p.length / 3
      for (let j = 0; j < sides; j++) {
        const theta = (tau * j) / sides
        const normal = w.clone().multiplyScalar(cos(theta)).addScaledVector(b, sin(theta))
        put(path[i].clone().addScaledVector(normal, radius[i]), normal, color, kind, tint, 0, shade)
      }
      if (i) bridge(start - sides, sides)
    }
  }
  function strand(root, normal, dir, len, width, col, tint = 0, shine = 1) {
    const w = dir
      .clone()
      .cross(normal)
      .normalize()
      .multiplyScalar(width * 0.5)
    const mid = root
      .clone()
      .addScaledVector(dir, len * 0.52)
      .addScaledVector(normal, len * 0.11)
    const tip = root
      .clone()
      .addScaledVector(dir, len)
      .addScaledVector(normal, len * 0.075)
    const n0 = normal
      .clone()
      .addScaledVector(w, 0.62 / width)
      .normalize()
    const n1 = normal
      .clone()
      .addScaledVector(w, -0.62 / width)
      .normalize()
    const q = put(root.clone().sub(w), n0, col, FIBER, tint, -0.01, 0.31 * shine)
    put(root.clone().add(w), n1, col, FIBER, tint, 0.01, 0.31 * shine)
    put(mid.clone().addScaledVector(w, -0.68), n0, col, FIBER, tint, -0.45, 0.9 * shine)
    put(mid.clone().addScaledVector(w, 0.68), n1, col, FIBER, tint, 0.45, 0.9 * shine)
    put(tip, normal, col, FIBER, tint, 1, 1.21 * shine)
    index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4)
  }
  function mesh(material) {
    const g = new BufferGeometry()
    for (const [key, data, size] of [
      ['position', p, 3],
      ['normal', n, 3],
      ['pigment', c, 3],
      ['treatment', a, 4],
    ])
      g.setAttribute(key, new Float32BufferAttribute(data, size))
    g.setIndex(index)
    return new Mesh(g, material)
  }
  return { put, bridge, ellipsoid, tube, strand, mesh }
}

function mantle(batch, center, r, count, random, part) {
  const { ellipsoid, strand } = batch
  ellipsoid(center, r, ink)
  // Lay the fibers from crown to belly, with a pale saddle below the collar.
  for (let i = 0; i < count; i++) {
    const y = 2 * random() - 1
    const a = (random() - 0.5) * PI * 1.32
    const u = sqrt(1 - y * y)
    const v = vector(u * sin(a), y, u * cos(a))
    const n = v.clone().divide(r).normalize()
    const p = v.clone().multiply(r).add(center)
    const x = abs(v.x)
    const sign = v.x > 0 ? 1 : -1
    let tone = blue,
      glint = 0,
      len = 9,
      direction = -1,
      dy = 0.77
    const streak = sin(25 * v.x + sin(4 * y)) * sin(y * 3)
    const threshold = random() * 0.16
    if (part === 'mantle') {
      const ring = abs(y - 0.6 + 0.45 * x)
      const spot = abs(x - 0.3 + 0.12 * y)
      if (ring < 0.096 + threshold) tone = mixColor(bronze, champagne, random() * 0.9)
      else if (abs(y - 0.44 + 0.5 * x) < 0.2) glint = random() * 0.52
      else if (spot < 0.034 + threshold * 0.25 && y < -0.13 && y > -0.62) tone = gold
      else if (x > 0.83) tone = bronze
      else if (x < 0.14 + threshold * 0.4) tone = ink
      else if (streak > 0.33) tone = [76, 52, 39]
      len = 10 + 3 * x
    } else if (part === 'collar') {
      tone = y > 0.32 + threshold ? ink : bronze
      if (y < -0.27) glint = 0.47
      if (y > -0.15 && y < 0.26) tone = mixColor(gold, champagne, random())
      len = 7.5
      dy = 0.46
    } else {
      direction = 1
      tone = x < 0.38 + threshold ? blue : bronze
      if (x < 0.12) {
        tone = bronze
        glint = 0.53
      }
      len = 4.2
    }
    if (random() < 0.047) tone = gold
    if (random() < 0.025) tone = champagne
    const d = vector(sign * (0.17 + streak * 0.21 + random() * 0.26), direction * dy, 0.12 + random() * 0.11)
    d.addScaledVector(n, -d.dot(n) + 0.16 + random() * 0.36)
    d.x += (random() - 0.5) * 0.23
    d.y += (random() - 0.5) * 0.28
    d.normalize()
    strand(
      p,
      n,
      d,
      len * (0.53 + 0.83 * random()),
      (part === 'head' ? 0.16 : 0.21) + 0.44 * random(),
      tone,
      glint,
      0.43 + 0.68 * random(),
    )
  }
}

function abdomen(b, random) {
  const sides = 36
  const sections = [
    [-5, 13],
    [-24, 16],
    [-42, 16],
    [-59, 15],
    [-75, 14.2],
    [-90, 13.6],
    [-104, 12],
    [-117, 10.4],
    [-129, 8.5],
    [-140, 5.5],
    [-148, 0.04],
  ]
  for (let j = 1; j < sections.length; j++) {
    const [top, r] = sections[j - 1],
      [bottom, rEnd] = sections[j]
    const dy = top - bottom
    const profile = [
      [0, -0.12, ink],
      [0.25, 0.043, blue],
      [0.64, 0.059, ink],
      [0.75, 0.063, ink],
      [0.77, 0.061, bronze],
      [0.84, 0.054, gold],
      [0.87, 0.044, champagne],
      [0.9, 0.01, bronze],
      [1, -0.12, ink],
    ]
    let start = 0
    for (let q = 0; q < profile.length; q++) {
      const [t, flare, color] = profile[q]
      const radius = lerp(r, rEnd, t) * (1 + flare)
      let i
      for (let k = 0; k < sides; k++) {
        const a = (tau * k) / sides
        const x = sin(a),
          z = cos(a)
        const depth = 0.82 - 0.035 * cos(a * 6)
        const point = vector(radius * x, top - t * dy + z * z * 1.57 * sin(t * PI), z * radius * depth)
        const normal = vector(x, (rEnd - r) / dy + 0.27 * cos(t * PI), z / 0.82).normalize()
        const band = q >= 4 && q <= 7
        let tone = color
        if (!band && t < 0.72 && abs(x) < 0.17) tone = bronze
        i = b.put(point, normal, tone, band ? ALLOY : SHELL, band ? 0.12 : 0, 0, 0.64 + 0.32 * max(0, z))
      }
      if (q) b.bridge(start, sides)
      start = i - sides + 1
    }
    for (const side of [-1, 1]) {
      b.ellipsoid(
        vector(side * r * 0.72, top - 0.47 * dy, r * 0.59),
        vector(r * 0.083, dy * 0.095, r * 0.076),
        gold,
        ALLOY,
        5,
        7,
        0.24,
      )
    }
    for (let i = 0; i < 360; i++) {
      const a = (random() - 0.5) * PI * 1.25,
        t = random() * 0.62
      const x = sin(a),
        z = cos(a)
      const radius = lerp(r, rEnd, t) * 1.042
      const point = vector(x * radius * 0.96, top - t * dy, z * radius * 0.756)
      const n = vector(x, 0.07, z / 0.82).normalize()
      const d = vector(x * 0.43 + (random() - 0.5) * 0.44, -1, z * 0.29)
      const color = random() < 0.034 ? gold : random() < 0.24 ? bronze : ink
      b.strand(point, n, d, dy * (0.27 + 0.33 * random()), 0.16 + 0.35 * random(), color, 0, 0.94)
    }
  }
}

function legs(b, random) {
  const joints = [
    [
      [12, 44, -5],
      [26, 47, -7],
      [38, 78, -3],
      [53, 86, -9],
      [57, 102, -10],
    ],
    [
      [14, 17, -5],
      [28, 10, -11],
      [58, 24, -17],
      [53, -21, -16],
      [60, -31, -12],
    ],
    [
      [11, -4, -7],
      [25, -19, -14],
      [46, -37, -15],
      [40, -92, -11],
      [48, -114, -6],
    ],
  ]
  for (const side of [-1, 1])
    for (const leg of joints) {
      const points = leg.map(([x, y, z]) => vector(x * side, y, z))
      for (let j = 0; j < points.length - 1; j++) {
        const a = points[j],
          b0 = points[j + 1]
        const along = (t) => a.clone().lerp(b0, t)
        const r = [2.46, 2.32, 1.34, 0.8][j]
        const bend = vector(-side * r * (j % 2 ? 1 : -1), -r * 0.56, r * 0.9)
        const arc = (t) => along(t).addScaledVector(bend, sin(PI * t))
        const scale = (t) => r * (0.56 + 0.31 * sin((t + 0.05) * PI) + 0.29 * exp(-pow((t - 0.18) * 8, 2)))
        const knots = [0, 0.13, 0.25, 0.44, 0.61, 0.73, 0.88, 1]
        b.tube(knots.map(arc), knots.map(scale), ink, 8)
        b.ellipsoid(b0, vector(0.76 * r, 0.81 * r, 0.71 * r), [54, 36, 31], SHELL, 6, 9)
        for (const [t0, t1, color] of [
          [0.63, 0.72, gold],
          [0.81, 0.84, bronze],
          [0.09, 0.17, bronze],
        ]) {
          b.tube([arc(t0), arc(t1)], [scale(t0) * 1.08, scale(t1) * 1.08], color, 8, ALLOY, 0.08)
        }
        const axis = b0.clone().sub(a).normalize()
        if (j > 0)
          for (let n = 1; n < 15; n++) {
            const pos = arc(n / 16)
            const len = (n % 3 === 0 ? 2.8 : 1.7) * r
            const thorn = pos
              .clone()
              .addScaledVector(axis, len * 0.7)
              .add(vector(side * len * 0.87, -len * 0.24, len * 0.64))
            b.tube([pos, thorn], [0.21 * r, 0.01], n % 4 ? ink : bronze, 3)
          }
        for (let i = 0; i < 46; i++) {
          const t = random(),
            angle = random() * tau
          const normal = vector(axis.y * cos(angle), -axis.x * cos(angle), sin(angle))
          const root = arc(t).addScaledVector(normal, scale(t) * 0.91)
          const d = axis.clone().addScaledVector(normal, 0.31 + random() * 0.42)
          b.strand(root, normal, d, r * (1.6 + random()), 0.23, random() < 0.28 ? bronze : ink)
        }
      }
      const foot = points.at(-1)
      b.tube(
        [foot, foot.clone().add(vector(side, 2, 0)), foot.clone().add(vector(2 * side, 3, 1))],
        [0.56, 0.32, 0.02],
        ink,
        5,
      )
    }
}

function head(b, random) {
  mantle(b, vector(0, 0, 0), vector(14, 14, 13), 2250, random, 'head')
  for (const sign of [-1, 1]) {
    b.ellipsoid(vector(sign * 12, -1, 5), vector(8.5, 11.5, 7.5), [52, 29, 22], SHELL, 16, 27)
    for (let i = 0; i < 310; i++) {
      const a = random() * PI - PI * 0.5
      const normal = vector(sin(a), -cos(a), 0.4)
      const root = vector(sign * 12 + 7.2 * sin(a), -1 - 9.9 * cos(a), 7 + random() * 2)
      const d = vector(sin(a) * 0.5 + sign * 0.23, -1, 0.35)
      b.strand(root, normal, d, 2.0 + random() * 2.1, 0.22 + random() * 0.18, random() < 0.25 ? bronze : ink)
    }
    b.ellipsoid(vector(sign * 13, 0, 6.5), vector(7.9, 10.6, 7.6), ink, EYE, 20, 32)
    b.ellipsoid(vector(sign * 7, 9, 6), vector(3.7, 4.5, 4), bronze, ALLOY)
    b.ellipsoid(vector(sign * 6, 10, -1), vector(4.5, 7.5, 3.5), ink, SHELL)
    b.tube(
      [
        vector(sign * 6, 12, 0),
        vector(sign * 6.5, 15, 1),
        vector(sign * 6.8, 17, 2),
        vector(sign * 6, 19, 3),
        vector(sign * 4.8, 21, 4),
      ],
      [2.5, 1.71, 1.4, 0.8, 0.12],
      ink,
      8,
    )
    for (let i = 0; i < 145; i++) {
      const a = tau * random()
      const y = random()
      const n = vector(cos(a), 0, sin(a))
      const root = vector(sign * 6, 13 + 4 * y, 2 * y).addScaledVector(n, 2.45 - y)
      const d = vector(-sign * y * 0.6, 1, 0.42).addScaledVector(n, 0.3)
      b.strand(root, n, d, 2.3 + random() * 1.85, 0.32, i % 7 ? ink : bronze)
    }
  }
}

function feeler(b, random) {
  // The shaft and the double comb are modeled separately, each barb springs
  // out from its own segment and tapers to just a few hundredths of a unit.
  const path = (t) =>
    vector(27 * t + 85 * t * t, 192 * t - 58 * t * t + 8 * t * t * t, 15 * sin(t * PI) - 12 * t)
  const n = 75
  const nodes = Array.from({ length: n + 1 }, (_, i) => path(i / n))
  b.tube(
    nodes,
    nodes.map((_, i) => lerp(1.72, 0.24, pow(i / n, 0.72))),
    ink,
    8,
  )
  for (let i = 0; i < n; i++) {
    const t = i / n
    const p = nodes[i],
      d = nodes[i + 1].clone().sub(p).normalize()
    const r = lerp(2.01, 0.35, pow(t, 0.72))
    b.tube([p, p.clone().addScaledVector(d, 0.45)], [r, r * 0.98], i % 4 ? bronze : gold, 9, ALLOY)
    if (i < 3) continue
    for (const side of [-1, 1]) {
      const len = pow(sin((t - 0.04) * PI * 1.04), 0.77) * (side < 0 ? 15.5 : 18) * (0.94 + 0.09 * random())
      const w = vector(d.y, -d.x, 0).multiplyScalar(side)
      const curve = (t) =>
        p
          .clone()
          .addScaledVector(w, len * (t + 0.14 * sin(PI * t)))
          .addScaledVector(d, len * (t * 0.29 + t * t * 0.58))
          .add(vector(0, 0, len * 0.1 * sin(t * 2.6)))
      b.tube([p, curve(0.33), curve(0.66), curve(1)], [0.67, 0.55, 0.33, 0.036], i % 4 ? ink : bronze, 5)
    }
  }
}

// Local +Y points to the head. update() receives elapsed seconds, pointer in
// model coordinates, flight energy in [0,1] and the active species index.
export function createBody() {
  const group = new Group()
  group.name = 'Imago'
  group.position.z = 12
  const uniforms = {
    time: { value: 0 },
    flight: { value: 0 },
    tint: { value: vector(...species[0]).multiplyScalar(1 / 255) },
  }
  const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: DoubleSide })
  let seed = 11573
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const thorax = batch(),
    tail = batch(),
    face = batch(),
    shaft = batch(),
    limbs = batch(true)
  mantle(thorax, vector(0, 19, 1), vector(20.2, 39, 18), 9750, random, 'mantle')
  mantle(thorax, vector(0, 51, 2), vector(18, 13.5, 15), 2550, random, 'collar')
  legs(limbs, random)
  abdomen(tail, random)
  head(face, random)
  feeler(shaft, random)
  const mask = face.mesh(material),
    abd = tail.mesh(material),
    left = shaft.mesh(material),
    right = left.clone()
  group.add(thorax.mesh(material), mask, abd, limbs.mesh(material))
  mask.position.set(0, 75, 2)
  mask.add(left, right)
  left.scale.x = -1
  left.position.set(-7, 9, 6)
  right.position.set(7, 9, 6)
  const next = vector()
  let lastTime = 0
  function update(time, mouseX = 2000, mouseY = 2000, energy = 0, speciesIndex = 0) {
    const dt = min(0.12, max(0, time - lastTime))
    lastTime = time
    uniforms.time.value = time
    uniforms.flight.value = energy
    const follow = dt === 0 ? 1 : 1 - exp(-dt * 12)
    uniforms.tint.value.lerp(
      next.fromArray(species[speciesIndex]).multiplyScalar(1 / 255),
      dt === 0 ? 1 : 1 - exp(-dt * 5),
    )
    const dist = Math.hypot(mouseX, mouseY - 75)
    const attention = exp(-dist / 310)
    const turn = (attention * mouseX) / (dist + 26),
      lift = (attention * (mouseY - 75)) / (dist + 26)
    mask.rotation.y = lerp(mask.rotation.y, turn * 0.41, follow)
    mask.rotation.x = lerp(mask.rotation.x, -lift * 0.22 + 0.042 * sin(time * 2.08), follow)
    mask.rotation.z = lerp(mask.rotation.z, -turn * 0.27 + 0.025 * sin(time * 1.5), follow)
    left.rotation.z = 0.054 * sin(time * 1.82) + 0.025 * cos(time * 5.2) + energy * 0.14
    right.rotation.z = -0.064 * sin(time * 2.05) - 0.015 * sin(time * 4.18) - energy * 0.14
    left.rotation.x = 0.12 * cos(time * 1.32) + 0.22 * energy
    right.rotation.x = 0.08 * sin(time * 1.88) + 0.21 * energy
    abd.rotation.x = 0.043 * sin(time * 1.88) + energy * 0.13
    abd.rotation.z = 0.017 * sin(time * 1.31) - turn * 0.048
    abd.scale.x = 1 + 0.022 * sin(time * 2.15)
  }
  return { group, update }
}
