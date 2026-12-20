// Megaptera. Rest coordinates are in metres on a 20 m animal, swimming along +X.
// Each section stores longitudinal position, back, belly, half breadth and mouth.
import * as THREE from 'three'

const tau = Math.PI * 2
const { sin, cos, exp, abs, sqrt, max, min, PI } = Math
const clamp = (x) => max(0, min(1, x))
const step = (lo, hi, x) => {
  const f = clamp((x - lo) / (hi - lo))
  return f * f * (3 - 2 * f)
}
const bump = (x) => exp(-x * x)
const mix = (a, b, f) => a + (b - a) * f

const stations = [
  [-8.5, -0.03, -0.04, 0.005, -0.03],
  [-8.1, 0.13, -0.17, 0.2, -0.02],
  [-7.6, 0.23, -0.23, 0.33, 0.0],
  [-7.1, 0.38, -0.39, 0.32, 0.0],
  [-6.4, 0.62, -0.59, 0.39, 0.0],
  [-5.7, 0.89, -0.73, 0.49, 0.02],
  [-4.8, 1.27, -0.84, 0.67, 0.04],
  [-3.7, 1.67, -1.04, 0.88, 0.09],
  [-3.1, 1.78, -1.23, 1.02, 0.11],
  [-2.4, 1.79, -1.46, 1.17, 0.1],
  [-1, 1.72, -1.82, 1.45, 0.02],
  [0.5, 1.61, -1.98, 1.64, -0.08],
  [2, 1.45, -1.95, 1.79, -0.22],
  [3.45, 1.26, -1.8, 1.78, -0.42],
  [4.5, 1.11, -1.65, 1.68, -0.47],
  [5.1, 1.08, -1.55, 1.61, -0.44],
  [5.64, 1.04, -1.45, 1.5, -0.31],
  [6.16, 0.88, -1.32, 1.42, 0.17],
  [6.72, 0.72, -1.22, 1.3, 0.25],
  [7.55, 0.48, -1.08, 1.17, 0.12],
  [8.37, 0.22, -0.99, 0.94, -0.09],
  [9.06, -0.03, -1.02, 0.69, -0.31],
  [9.48, -0.21, -1.07, 0.51, -0.45],
  [9.78, -0.34, -0.96, 0.31, -0.54],
  [9.95, -0.49, -0.8, 0.14, -0.59],
  [10, -0.625, -0.63, 0.003, -0.626],
]

// Shape-preserving cubic interpolation keeps the narrow tail smooth without overshoot.
function section(table, x) {
  let i = 1
  while (i < table.length - 1 && table[i][0] < x) i++
  const a = table[i - 2] || table[0],
    b = table[i - 1],
    c = table[i],
    d = table[i + 1] || c
  const w = c[0] - b[0],
    f = clamp((x - b[0]) / w),
    f2 = f * f,
    h = f2 * (3 - 2 * f)
  const out = []
  for (let j = 1; j < b.length; j++) {
    const m = (c[j] - b[j]) / w
    const left = i === 1 ? m : (b[j] - a[j]) / (b[0] - a[0])
    const right = d === c ? m : (d[j] - c[j]) / (d[0] - c[0])
    const slope = (n) => (n * m > 0 ? (2 * n * m) / (m + n) : 0)
    out.push(mix(b[j], c[j], h) + w * (f * (1 - f) * (1 - f) * slope(left) - f2 * (1 - f) * slope(right)))
  }
  return out
}

function body(x, s, v, [top, bottom, width, mouth] = section(stations, x)) {
  const jaw = step(4.39, 5.1, x) * step(10, 9.88, x)
  const dip = Math.asin(max(-1, min(1, (2 * mouth - top - bottom) / (top - bottom))))
  const angle = mix(dip, (Math.sign(v) * PI) / 2, abs(v))
  let y = mix(bottom, top, (sin(angle) + 1) / 2)
  let z = cos(angle) * width
  // The lower jaw projects just outside the upper lip. A second, narrow
  // crease is cut into the former, and rolls back under the chin.
  z *= 1 + jaw * (0.095 * step(0.08, -0.12, v) + 0.039 * bump((v + 0.052) / 0.043) - 0.068 * bump(v / 0.026))
  z *= 1 - 0.064 * step(-3.5, -6.8, x) * bump((v - 0.2) / 0.21)
  y -= 0.072 * step(8.95, 9.48, x) * step(9.97, 9.7, x) * bump((v + 1) / 0.34)
  const blow = bump((x - 5.55) / 0.33) * bump(z / 0.4)
  const nostril = bump((z - 0.143 - 0.18 * (x - 5.52)) / 0.047) * bump((x - 5.52) / 0.163)
  y += step(0.68, 0.92, v) * (0.104 * blow - 0.065 * nostril)
  const cheek = bump((x - 5.42) / 0.49) * bump((y + 0.126) / 0.24)
  z += 0.038 * cheek - 0.067 * bump((x - 5.45) / 0.205) * bump((y + 0.137) / 0.116)
  const fin = bump((x - 3.03) / 0.84) * bump((y + 0.72) / 0.43)
  z += 0.066 * fin
  const dark = jaw * 0.98 * bump(v / 0.019) + 0.89 * nostril * step(0.68, 0.92, v) + 0.31 * cheek + 0.31 * fin
  return [x, y, z * s, 0, v, dark, 0]
}

const wing = [
  // Distance, sweep, drop, half chord and blade thickness
  [0, 3.26, -0.69, 0.34, 0.16],
  [0.062, 3.12, -0.74, 0.78, 0.275],
  [0.17, 2.79, -0.99, 0.85, 0.245],
  [0.29, 2.55, -1.36, 0.75, 0.2],
  [0.44, 2.1, -1.87, 0.64, 0.16],
  [0.59, 1.53, -2.29, 0.53, 0.123],
  [0.8, 0.7, -2.81, 0.47, 0.104],
  [0.92, 0.11, -2.94, 0.37, 0.084],
  [0.98, -0.27, -2.97, 0.2, 0.055],
  [1, -0.47, -2.94, 0.002, 0.002],
]
const lobes = [
  // Offset from the midline, leading edge, trailing edge and foil thickness
  [0, -7.33, -8.26, 0.225],
  [0.2, -7.32, -8.57, 0.21],
  [0.67, -7.41, -8.66, 0.185],
  [1.15, -7.6, -8.82, 0.174],
  [1.69, -7.83, -9.11, 0.149],
  [2.1, -8.11, -9.32, 0.124],
  [2.58, -8.53, -9.45, 0.09],
  [3, -9.03, -9.57, 0.07],
  [3.45, -9.67, -9.85, 0.036],
  [3.61, -9.991, -9.995, 0.003],
]
const ridge = [
  [0, -2.78, 1.17, 0.39],
  [0.4, -2.94, 0.86, 0.238],
  [0.61, -3.06, 0.59, 0.156],
  [0.8, -3.28, 0.37, 0.104],
  [0.93, -3.51, 0.256, 0.074],
  [1, -3.75, 0.004, 0.002],
]

function whaleBody(low, marked) {
  const vertices = [],
    attributes = [],
    triangles = []
  function strip(rows, cols, sample, flip = false) {
    const base = vertices.length / 3
    for (let i = 0; i <= rows; i++) {
      const make = sample(i / rows)
      for (let j = 0; j < cols; j++) {
        const a = make((tau * j) / cols, j / cols)
        vertices.push(a[0], a[1], a[2])
        attributes.push(a[3], a[4], a[5], a[6])
        if (!i) continue
        const c = base + i * cols + j,
          d = base + i * cols + ((j + 1) % cols),
          x = c - cols,
          y = d - cols
        if (flip) triangles.push(x, c, y, c, d, y)
        else triangles.push(x, y, c, c, y, d)
      }
    }
  }
  // More stations near the blunt tip and more angular samples around the lip.
  strip(low ? 66 : 174, low ? 48 : 132, (t) => {
    const x = -8.5 + 18.5 * sin((t * PI) / 2)
    const data = section(stations, x)
    return (_, q) => {
      const a = abs(q - 0.5) * 4 - 1
      const v = a * (0.53 + 0.47 * abs(a))
      return body(x, q < 0.5 ? 1 : -1, v, data)
    }
  })
  strip(low ? 10 : 20, low ? 12 : 26, (t) => {
    const [cx, rx, rz] = section(ridge, t)
    return (phi) => [cx + rx * sin(phi), 1.39 + t * 0.86, rz * cos(phi), 7, t, 0, 0]
  })

  function patch(origin, normal, radius, kind, bands, segments, shape, ratio = 1) {
    const n = new THREE.Vector3(...normal).normalize()
    const h = new THREE.Vector3(1, 0, 0).projectOnPlane(n).normalize()
    const b = new THREE.Vector3().crossVectors(n, h)
    strip(bands, segments, (t) => {
      const [r, z, shade] = shape(t)
      return (phi) => {
        const ax = radius * r * cos(phi),
          ay = radius * r * sin(phi) * ratio,
          az = radius * z
        const p = origin[0] + h.x * ax + b.x * ay + n.x * az
        const q = origin[1] + h.y * ax + b.y * ay + n.y * az
        const w = origin[2] + h.z * ax + b.z * ay + n.z * az
        return [p, q, w, kind, r, kind === 4 ? cos(phi) * r : shade, sin(phi) * r]
      }
    })
  }

  for (const side of [-1, 1]) {
    strip(
      low ? 34 : 94,
      low ? 16 : 30,
      (t) => {
        const [sx, y, w, h] = section(wing, t)
        const z = (1.12 + 4.77 * t) * side
        const row = t * 12.7 + 1.2 * sin(t * 2.86) + 0.26 * cos(t * 9)
        const knots = (0.45 + 0.55 * step(0.98, 0.32, t)) * step(0.05, 0.2, t) * step(0.996, 0.91, t)
        const edge = (0.071 * cos(row * tau) + 0.016 * cos(row * tau * 2)) * knots
        return (a) => {
          const s = sin(a),
            c = cos(a)
          const x = s * w + (s > 0 ? s * s * s * edge : knots * 0.025 * cos(t * 115) * s * s)
          const tilt = mix(-0.37, -0.09, t)
          return [sx + x, y + c * h * (1 + 0.26 * s) + x * tilt, z, 1, t, s, c]
        }
      },
      side > 0,
    )
    strip(
      low ? 34 : 84,
      low ? 16 : 26,
      (t) => {
        const z = t * 3.61
        const [front, rear, h] = section(lobes, z)
        // The pilot's drawing in logbook entry four identifies this particular
        // adult. A healed crescent interrupts the trailing edge of her left lobe.
        const nick = marked && side < 0 ? 0.457 * sqrt(max(0, 1 - ((z - 1.81) / 0.362) ** 2)) : 0
        const notch =
          step(0.065, 0.2, t) *
          step(1, 0.86, t) *
          (0.029 * cos(z * 40) + 0.017 * cos(z * 17) + 0.009 * sin(z * 52))
        return (a) => {
          const s = sin(a),
            c = cos(a),
            x = mix(rear + notch + nick, front, (s + 1) * 0.5)
          const y = -0.019 - 0.044 * z - 0.14 * sin(t * PI * 1.7) + h * c * (1 + 0.23 * s) - 0.088 * s * t
          return [x, y, z * side, 2, t, s, c]
        }
      },
      side > 0,
    )
    const eyeX = 5.43,
      eyeY = -0.134
    const [top, bottom, , mouth] = section(stations, eyeX)
    const polar = (y) => Math.asin((2 * y - top - bottom) / (top - bottom))
    const eyeV = (polar(eyeY) - polar(mouth)) / (PI / 2 - polar(mouth))
    const eye = body(eyeX, side, eyeV)
    const orientation = [0.17, 0.052, side]
    // Concentric ridges, inset lid and iris. The pupil is cut in the shader.
    patch(
      eye,
      orientation,
      0.273,
      3,
      low ? 6 : 19,
      low ? 16 : 38,
      (t) => {
        const f = 1 - t * 0.79
        return [
          f,
          0.087 + 0.17 * bump((f - 0.54) / 0.14) + 0.055 * bump((f - 0.84) / 0.083) - 0.28 * step(0.85, 1, f),
          0.68 * bump((f - 0.355) / 0.115) + 0.35 * bump((f - 0.72) / 0.055),
        ]
      },
      0.525,
    )
    patch(
      eye,
      orientation,
      0.113,
      4,
      low ? 6 : 15,
      low ? 16 : 44,
      (t) => [cos(t * PI * 0.5), 0.26 + 0.43 * sin(t * PI * 0.5), 0],
      0.748,
    )

    function tubercle(x, v, r, n, patchy) {
      const origin = body(x, side, v)
      patch(origin, n, r, 5, low ? 4 : 7, low ? 7 : 12, (t) => {
        const f = 1 - t
        return [
          f,
          0.49 * bump(f / 0.53) - 0.2 * step(0.7, 1, f) - 0.092 * bump(f / 0.119),
          0.56 * bump((f - 0.83) / 0.159) + 0.53 * bump(f / 0.12),
        ]
      })
      if (patchy && !low) {
        const centre = origin.slice(0, 3).map((a, k) => a + n[k] * 0.328 * r)
        patch(centre, n, r * 0.366, 6, 6, 9, (t) => [
          1 - t,
          0.39 * sin(t * PI) + 0.08 - 0.34 * step(0.7, 1, t),
          0.79 * step(0.45, 0.96, t),
        ])
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = 6.13 + i * 0.427
      tubercle(
        x,
        0.251 + 0.083 * sin(i * 2.6),
        0.105 + 0.028 * sin(i * 2.1),
        [0.28, 0.55, side * 0.8],
        i === 7,
      )
      tubercle(
        x,
        -0.157 + 0.033 * sin(i * 3.8),
        0.087 + 0.039 * cos(i * 0.84),
        [0.33, -0.14, side * 0.95],
        i === 1,
      )
      if (i % 2 === 1) tubercle(x + 0.12, -0.285, 0.088, [0.36, -0.33, side * 0.85], false)
    }
    for (let i = 0; i < 6; i++)
      tubercle(
        6.55 + i * 0.53,
        0.604 + 0.072 * cos(i * 3.2),
        0.118 + 0.02 * cos(i * 2.9),
        [0.23, 0.88, side * 0.47],
        i === 3,
      )
    if (side === 1)
      for (let i = 0; i < 9; i++)
        tubercle(5.98 + i * 0.452, 1, 0.126 + 0.024 * cos(i * 3.48), [0.251, 1, 0], false)
    if (!low)
      for (let i = 0; i < 16; i++) {
        const x = 9.47 + 0.24 * sin(i * 1.6) + 0.123 * sin(i * 6.2)
        const v = -0.75 + 0.23 * cos(i * 2.32) + 0.043 * sin(i * 7.8)
        const origin = body(x, side, v)
        patch(
          origin,
          [0.37, -0.83, side * 0.418],
          0.036 + 0.037 * (0.5 + 0.5 * sin(i * 2.36)),
          6,
          6,
          8,
          (t) => [
            1 - t,
            0.49 * sin(t * PI) + 0.15 - 0.36 * step(0.7, 1, t) - 0.63 * step(0.3, 0, t),
            0.79 * step(0.45, 0.96, t),
          ],
        )
      }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('skinMark', new THREE.Float32BufferAttribute(attributes, 4))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12.7)
  return geometry
}

// A repeating atlas shared by the pod. The first channel is raw noise. In the
// second, a tiled refractive surface focuses samples onto a flat receiver.
// The other channels contain the hot cores and falloff of the light organs.
function atlas() {
  const size = 512,
    data = new Uint8Array(size * size * 4)
  let state = 2987
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < data.length; i += 4) data[i] = Math.floor(256 * rand())
  const index = (x, y) => ((x & 511) + ((y & 511) << 9)) * 4
  const s = new Float32Array(size)
  for (let i = 0; i < size; i++) s[i] = sin((i * tau) / size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const ax =
        x +
        18 * s[(3 * x + 4 * y) & 511] +
        11 * s[(4 * x - 2 * y + 67) & 511] +
        8 * s[(x + 6 * y + 89) & 511] +
        3 * s[(8 * x - 3 * y + 134) & 511]
      const ay =
        y +
        24 * s[(3 * x + 4 * y) & 511] -
        5.5 * s[(4 * x - 2 * y + 67) & 511] +
        48 * s[(x + 6 * y + 89) & 511] -
        1.1 * s[(8 * x - 3 * y + 134) & 511]
      const i = Math.floor(ax),
        j = Math.floor(ay)
      for (let dx = 0; dx <= 1; dx++)
        for (let dy = 0; dy <= 1; dy++) {
          const k = index(i + dx, j + dy) + 1
          data[k] = min(255, data[k] + 37 * (1 - abs(ax - i - dx)) * (1 - abs(ay - j - dy)))
        }
    }
  for (let i = 0; i < 38; i++) {
    const px = rand() * size,
      py = rand() * size
    for (let n = 0; n < 6; n++) {
      const x = px + 41 * (rand() + rand() - 1),
        y = py + 24 * (rand() + rand() - 1)
      const radius = 0.56 + rand() ** 3 * 3.64
      for (let dx = -21; dx < 22; dx++)
        for (let dy = -21; dy < 22; dy++) {
          const ix = Math.floor(x) + dx,
            iy = Math.floor(y) + dy
          const r = sqrt((ix - x) ** 2 + (iy - y) ** 2) / radius
          const k = index(ix, iy)
          data[k + 2] = max(data[k + 2], 255 * step(1.48, 0.55, r))
          data[k + 3] = max(data[k + 3], 255 * bump(r / 3.15))
        }
    }
  }
  const tex = new THREE.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipMapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
const fields = /*glsl*/ `
  uniform float whaleTime;
  uniform float whaleSeed;
  uniform float whalePower;
  varying vec3 rest;
  varying vec4 mark;
  varying vec3 surfaceLocation;
`

export const swim = /*glsl*/ `
  attribute vec4 skinMark;
  mat2 wRotation(float theta) {
    float s = sin(theta), c=cos(theta);
    return mat2(c,s,-s,c);
  }
  vec3 flex(vec3 p, inout vec3 n) {
    float t=whaleTime*(.872+.046*cos(whaleSeed)) + whaleSeed*7.76;
    if(skinMark.x == 1.) {
      float side=sign(p.z);
      float s=skinMark.y;
      float bend=side*(.265*sin(.71*t-.84*s+side*.31) + .144*cos(.39*t+.8*side)-.048)*smoothstep(0.,.36,s);
      vec2 joint=vec2(-.67,side*1.48);
      p.yz=wRotation(bend)*(p.yz-joint)+joint;
      n.yz=wRotation(bend)*n.yz;
      p.x+=s*s*.33*sin(.72*t-1.1*s-side*.2);
    }
    float u=max(0.,(3.8-p.x)*.073);
    float phase=t-2.54*u;
    float y=u*u*2.88*sin(phase);
    float slope=-.21*u*(2.*sin(phase)-2.54*u*cos(phase));
    float tailFlex=1.-smoothstep(-8.9,-7.05,p.x);
    float arc=-tailFlex*.055*sin(t-.36);
    float pitch=atan(slope)+arc;
    float advance=.43*u*u*u*(1.-.78*cos(2.*t-4.36));
    vec2 o=wRotation(pitch)*vec2(0.,p.y); 
    p.xy=vec2(p.x+advance,y)+o;
    n.xy=wRotation(pitch)*n.xy;
    p.z+=u*u*.43*sin(.52*t-3.*u);
    mat2 turn=wRotation(-.032*sin(.65*t));
    p.xy=turn*p.xy;
    n.xy=turn*n.xy;
    mat2 bank=wRotation(.093*cos(.48*t-2.*u));
    p.yz=bank*p.yz;
    n.yz=bank*n.yz;
    return p;
  }
`

const pigments = /*glsl*/ `
  float kind=floor(mark.x+.5);
  vec3 p=rest;
  float ventral=mark.y;
  float cavity=mark.z;
  vec2 tc=vec2(p.x,p.z*.47+p.y*1.24);
  if(kind==0.)tc.y=.57*p.y+1.34*ventral+.084*p.z;
  if(kind==2.||kind==1.)tc=vec2(p.x-.34*p.y,p.z+.75*p.y);
  tc+=vec2(whaleSeed*7.512,whaleSeed*4.67);
  vec2 drift=vec2(wn(tc*2.3),wn(tc*1.65+8.1))-.5;
  vec2 wet=tc+.271*drift;
  float patches=wn(wet*1.18);
  float silt=wn(mat2(.8,-.6,.6,.8)*wet*4.63);
  float fleck=wn(mat2(.44,-.9,.9,.44)*wet*17.61);
  float grain=wn(mat2(.56,.83,.83,-.56)*tc*96.74)+.44*(wn(tc*233.)-.5);
  float tone=.39*patches+.29*silt+.19*fleck+.13*grain;
  vec3 charcoal=mix(vec3(.014,.025,.044),vec3(.085,.114,.136),tone);
  vec3 ivory=mix(vec3(.24,.327,.376),vec3(.787,.821,.786),tone);
  float piebald=0.;
  float under=0.;
  float corrugation=0.;
  float pleats=0.;
  float dots=0.;

  if(kind==0.){
    float jaw=smoothstep(4.39,5.1,p.x)*(1.-smoothstep(9.88,10.,p.x));
    float threshold=.61-.24*smoothstep(1.1,6.,p.x)+.15*smoothstep(6.85,9.25,p.x);
    float whiteness=-ventral-threshold+(tone-.51)*.68;
    piebald=smoothstep(-.045,.052,whiteness);
    float streak=pow(max(0.,1.-abs(ventral+.12)),2.);
    float k=wn(vec2(wet.x*.71,wet.y*3.68));
    piebald=max(piebald,.42*smoothstep(.64,.81,tone+.29*(k-.5))*streak);
    float lip=exp(-abs(ventral+.038)*46.)*jaw;
    charcoal+=lip*.018;
    float arc=ventral*15.+(1.+ventral)*(.19*sin(p.x*.88+2.3*ventral)+.014*(fleck-.5));
    float rib=cos(arc*6.2831853);
    float relief=smoothstep(-.42,2.13,p.x)*(1.-smoothstep(8.29,9.74,p.x))*(1.-smoothstep(-.4,-.21,ventral));
    relief*=1.-smoothstep(.19,.69,fwidth(arc));
    pleats=smoothstep(.48,1.,rib)*relief;
    corrugation=relief*sin(arc*6.2831853)*(.084+.117*smoothstep(-.47,.72,rib));
    under=smoothstep(.38,.83,piebald);
    float trail=.18*sin(p.x*.714)-.055;
    dots=(1.-smoothstep(.086,.47,abs(ventral-trail)))*smoothstep(-8.,-5.,p.x)*(1.-smoothstep(7.42,9.03,p.x));
    dots+=.48*(1.-smoothstep(.06,.19,abs(ventral-.57)))*jaw;
    dots*=1.-jaw*(1.-smoothstep(.008,.102,abs(ventral)));
    dots*=1.-.87*(1.-smoothstep(.17,.38,length((p.xy-vec2(5.43,-.134))*vec2(1.,1.18))));
  } else if(kind==1.){
    piebald=smoothstep(-.042,.033,mark.y-.424+.135*mark.z-.12*mark.w+.744*(tone-.5));
    dots=(1.-smoothstep(.03,.29,1.-abs(mark.z)))*.49;
    cavity=.52*(1.-smoothstep(.035,.189,mark.y));
    under=1.-smoothstep(-.54,.086,mark.w);
  } else if(kind==2.){
    piebald=smoothstep(.06,.18,-mark.w-.29+.85*(tone-.5)-.84*smoothstep(.86,1.,mark.y));
    dots=.865*smoothstep(.32,.93,abs(mark.z));
    if(whaleSeed==0. && p.z<0.) {
      float margin=abs(p.z+1.81)+.051*(fleck-.5);
      float healed=(1.-smoothstep(.349,.436,margin))*(1.-smoothstep(-.93,-.73,mark.z));
      piebald=mix(piebald,1.,healed);
      totalEmissiveRadiance+=vec3(.216,.409,.473)*healed*(.61+whalePower);
    }
    cavity=0.;
    under=piebald;
  } else if(kind==3.){
    charcoal=mix(charcoal,vec3(.012,.017,.022),1.-smoothstep(.3,.68,mark.y));
  } else if(kind==5.){
    charcoal+=vec3(.023)*smoothstep(.84,1.,silt);
    dots=.42;
  } else if(kind==6.){
    charcoal=mix(vec3(.09,.069,.033),vec3(.32,.277,.16),silt);
  }
  float occlusion=1.-.91*clamp(cavity+.59*pleats,0.,1.);
  vec3 skin=mix(charcoal,ivory,piebald)*occlusion;
  float scars= smoothstep(.776,.87,tone*.45+.55*wn(tc*vec2(3.5,30.)));
  skin+=.083*scars;
  diffuseColor.rgb=skin;
  vec2 web=surfaceLocation.xz*.175+vec2(-.082,.055)*surfaceLocation.y;
  web+=drift*.017;
  float caustic=texture2D(whaleMap,web+whaleTime*vec2(.024,-.018)).g;
  caustic*=.42+texture2D(whaleMap,vec2(web.y,-web.x)*.78-whaleTime*.015).g;
  vec2 sparks=texture2D(whaleMap,tc*.303+vec2(0.,.095*p.z)).ba;
  float wave=pow(.5+.5*cos(p.x*1.027+1.25*whaleTime+whaleSeed+drift.x),3.);
  float heat=dots*whalePower*(.38+.83*wave);
  totalEmissiveRadiance+=vec3(.115,1.28,1.87)*heat*(sparks.x*1.58+.29*sparks.y);
  if(kind==4.){
    vec2 eye=mark.zw;
    float r=length(eye);
    vec2 iris=vec2(atan(eye.y,eye.x)*26.,r*11.);
    float fibre=.55*wn(iris)+.45*wn(iris*1.72);
    float limbus=smoothstep(.46,.50,r)*(1.-smoothstep(.64,.835,r));
    diffuseColor.rgb=vec3(.0015,.002,.005)+vec3(.137,.064,.021)*limbus*(.21+fibre);
    totalEmissiveRadiance+=vec3(.113,.061,.022)*limbus*(.02+1.05*fibre);
    float sky=1.-smoothstep(.05,.14,length(eye*vec2(.57,1.)-vec2(.143,.38)));
    float moon=1.-smoothstep(.021,.065,length(eye-vec2(.51,.31)));
    totalEmissiveRadiance+=vec3(.9,1.14,1.32)*(sky+moon+.085*smoothstep(.14,.78,eye.y)*(1.-smoothstep(.54,.97,r)));
  }
`

const finish = /*glsl*/ `
  // Analytic pleat tangent avoids discontinuities across adjacent fragments.
  vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
  vec3 fold=normalize(cross(normal,vec3(0.,0.,1.))+.0001);
  vec3 direction=normalize(up-normal*dot(up,normal)+.00001);
  float tooth=kind==4.?0.:(grain-.5)*.056+(fleck-.5)*.041;
  normal=normalize(normal-direction*corrugation+tooth*(fold+direction));
  roughnessFactor=kind==4.?.162:.495+tone*.26;

  float low=dot(up,normal);
  diffuseColor.rgb*=vec3(.66,.87,1.)*(.86+2.39*caustic*smoothstep(.02,.83,low));
  vec3 V=normalize(vViewPosition);
  float edge=pow(1.-clamp(dot(V,normal),0.,1.),3.);
  totalEmissiveRadiance+=occlusion*edge*mix(vec3(.005,.013,.023),vec3(.082,.239,.337),smoothstep(-.16,.84,low));
  totalEmissiveRadiance+=diffuseColor.rgb*vec3(.121,.219,.283)*(under+.169);
`

let shared,
  owners = 0
export function makeWhale(seed = 0, distant = false) {
  const marked = seed === 0 || seed === 3
  const time = { value: 0 },
    song = { value: 0 }
  if (!shared) shared = atlas()
  owners++
  const skin = new THREE.MeshStandardMaterial()
  skin.onBeforeCompile = (s) => {
    s.uniforms.whaleTime = time
    s.uniforms.whalePower = song
    s.uniforms.whaleSeed = { value: marked ? 0 : seed }
    s.uniforms.whaleMap = { value: shared }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + fields + swim)
      .replace(
        '#include <beginnormal_vertex>',
        `
        #include <beginnormal_vertex>
        rest=position;
        mark=skinMark;
        vec3 bent=flex(position,objectNormal);
        surfaceLocation=(modelMatrix*vec4(bent,1.)).xyz;
    `,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed=bent;')
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\n' +
          fields +
          `
        uniform sampler2D whaleMap;
        float wn(vec2 q){return texture2D(whaleMap,q/512.).r;}
    `,
      )
      .replace('#include <color_fragment>', pigments)
      .replace('#include <normal_fragment_maps>', finish)
  }
  const group = new THREE.Group()
  const whale = new THREE.Mesh(whaleBody(distant, marked), skin)
  group.add(whale)
  let active = true
  return {
    group,
    update(t, power = 0) {
      time.value = t
      song.value = power
    },
    dispose() {
      if (!active) return
      active = false
      skin.dispose()
      whale.geometry.dispose()
      if (!--owners) {
        shared.dispose()
        shared = null
      }
    },
  }
}
