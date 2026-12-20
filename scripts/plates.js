// Positive x is outboard. Negative y points at the head. Artwork is sampled
// at generation time only. The two pairs of wings stay physically separate.
const { PI, sin, cos, sqrt, atan2, hypot, floor } = Math
const tau = PI * 2
const ink = '#19171c',
  cream = '#fff0c6',
  gold = '#ffba52',
  red = '#fa4117',
  rust = '#9c2118'
const blue = '#159aff',
  teal = '#32f7ee',
  navy = '#101328',
  mint = '#c7ffb0',
  moss = '#425828'
const hind = [
  'M7 -15 Q120 -55 354 -7 C368 26 348 70 340 91 Q311 100 302 137 Q269 139 252 181 Q221 178 215 213 C181 215 174 297 192 329 C139 312 161 248 122 241 Q94 241 82 212 Q41 189 38 142 Q12 120 7 -15Z',
  'M10 -20 Q260 -32 363 7 C391 100 317 202 254 232 Q205 268 145 272 Q16 253 10 -20Z',
  'M10 -22 L358 -12 C345 86 273 120 253 146 Q207 167 191 202 C161 269 277 335 200 421 C219 326 127 290 102 221 Q31 179 10 -22Z',
  'M6 -18 Q294 -50 328 -6 Q383 31 389 76 Q397 142 358 157 Q352 194 315 198 Q311 232 268 226 Q254 251 214 243 Q195 262 165 242 Q135 253 111 230 Q35 215 6 -18Z',
  'M7 -8 L387 -25 Q371 43 352 81 Q323 78 321 129 Q296 121 280 170 Q254 174 249 214 Q224 195 212 256 Q177 213 158 297 Q136 255 142 212 Q96 229 106 190 Q53 176 44 118Z',
]
const fore = [
  'M9 -39 C106 -182 306 -286 472 -303 Q536 -313 514 -248 C498 -206 467 -176 474 -130 Q444 -118 451 -80 Q419 -73 423 -36 Q387 -41 372 -6 Q333 -19 304 13 Q188 42 9 -1Z',
  'M7 -42 C96 -178 228 -338 371 -340 C472 -338 522 -275 494 -167 Q483 -108 432 -34 Q339 54 187 27 L7 0Z',
  'M8 -42 C153 -199 299 -216 435 -219 Q517 -213 541 -124 Q498 -152 450 -86 Q407 -40 365 -17 Q230 71 8 0Z',
  'M10 -34 Q177 -306 437 -274 C510 -256 570 -168 556 -89 L509 -109 Q489 -66 463 -67 Q438 -21 397 -21 Q363 12 328 5 Q225 52 10 -1Z',
  'M12 -39 C130 -214 390 -343 536 -341 Q469 -273 499 -231 Q454 -183 471 -149 Q428 -122 449 -83 Q404 -91 409 -42 Q366 -55 362 -16 Q334 -19 301 9 Q238 55 12 0Z',
]
let ctx, seed
function rng() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
function shape(d, fill, stroke, width = 1) {
  const p = new Path2D(d)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill(p)
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke(p)
  }
  return p
}
function oval(x, y, w, h, color, angle = 0) {
  ctx.beginPath()
  ctx.ellipse(x, y, w, h, angle, 0, tau)
  ctx.fillStyle = color
  ctx.fill()
}
function rim(d, ...colors) {
  for (let i = 0; i < colors.length; i += 2) shape(d, null, colors[i + 1], colors[i])
}
function eye(x, y, r, ratio, angle, a, b, c) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(r, r * ratio)
  for (let [size, col] of [
    [1.19, ink],
    [1.13, b],
    [1.1, ink],
    [1, cream],
    [0.95, a],
    [0.84, b],
    [0.79, ink],
    [0.56, c],
    [0.49, ink],
  ])
    oval(0, 0, size, size, col)
  for (let j = 0; j < 260; j++) {
    let t = rng() * tau,
      u = 0.73 + rng() * 0.33
    oval(cos(t) * u, sin(t) * u, rng() * 0.085, 0.009, rng() > 0.5 ? b : c, t)
  }
  oval(-0.08, 0.06, 0.54, 0.52, ink)
  oval(-0.34, -0.35, 0.19, 0.065, cream, -0.71)
  oval(-0.49, -0.18, 0.046, 0.05, cream)
  oval(0.26, 0.35, 0.084, 0.044, b, -0.53)
  ctx.restore()
}
function veins(ps, color, dark) {
  for (let [i, [x, y]] of ps.entries()) {
    const d = 'M10 -24 Q' + x * 0.43 + ' ' + (y * 0.23 - 39) + ' ' + x + ' ' + y
    ctx.globalAlpha = 0.39
    rim(d, 12, dark, 7, color)
    ctx.globalAlpha = 0.88
    rim(d, i % 3 ? 2.5 : 4, dark)
  }
  ctx.globalAlpha = 1
}
function spots(n, fn, a = cream, b = gold) {
  for (let i = 0; i < n; i++) {
    let [x, y, w, h, t] = fn(i)
    oval(x, y, w, h, a, t)
    if (b) oval(x, y + 1, w * 0.7, h * 0.48, b, t)
  }
}
const fw = [
  [414, -395],
  [512, -341],
  [521, -244],
  [493, -164],
  [492, -115],
  [464, -66],
  [437, -21],
  [371, 11],
  [307, 62],
  [218, 44],
]
const hw = [
  [379, 48],
  [350, 101],
  [316, 140],
  [261, 176],
  [216, 219],
  [167, 361],
  [122, 267],
  [78, 237],
  [32, 171],
]
function ember(d, h) {
  shape(d, red)
  if (h) {
    veins(hw, gold, rust)
    rim(d, 91, ink, 20, rust, 14, ink)
    const line = 'M5 66 C80 218 231 205 344 -17'
    rim(line, 29, ink, 19, gold, 13, cream, 7, ink)
    spots(11, (i) => [150 + 157 * sin(i * 0.212), 25 + 191 * cos(i * 0.212), 10, 6, -i * 0.212], gold, cream)
    eye(167, 94, 57, 0.93, 0.6, red, gold, '#4d4461')
  } else {
    shape('M0 -22 Q271 -297 530 -303 L369 -111 Q242 32 2 -31', '#ff681a')
    shape('M3 -10 Q304 -235 475 -213 L351 -58 Q235 -45 153 11Z', red)
    veins(fw, gold, rust)
    rim(d, 49, ink)
    shape(
      'M8 -69 Q221 -176 330 -320 L541 -349 L515 -265 Q391 -258 333 -171 Q295 -220 246 -176 Q221 -161 165 -134Z',
      ink,
    )
    shape('M198 48 Q284 -12 309 -94 Q344 -161 319 -200 Q360 -265 405 -320 L582 -326 L523 30Z', ink)
    let line = 'M221 35 Q260 -21 308 -85 Q355 -151 340 -196 Q366 -267 434 -316'
    rim(line, 36, rust, 26, red, 12, cream)
    spots(8, (i) => [
      247 + 169 * sin(i * 0.214),
      -20 - 198 * (1 - cos(i * 0.214)),
      16 - i * 0.7,
      8,
      -i * 0.214,
    ])
    spots(
      10,
      (i) => [294 + 186 * sin(i * 0.158), -11 - 264 * (1 - cos(i * 0.158)), 9, 4, -i * 0.158],
      cream,
      null,
    )
    spots(13, (i) => [81 + i * 23, -110 - 17 * i + 0.43 * i * i, 6, 3, -0.56], gold, null)
    shape('M19 -28 Q125 -141 196 -180 Q110 -131 98 -81 Q152 -112 231 -93 Q138 -88 22 -16', ink)
    eye(222, -129, 41, 0.89, -0.52, red, gold, '#534258')
    oval(456, -252, 16, 27, red, 0.74)
    oval(455, -254, 8, 18, cream, 0.74)
  }
}
function frost(d, h) {
  shape(d, navy)
  for (let [i, [x, y]] of (h ? hw : fw).entries()) {
    const t = atan2(y + 20, x),
      l = hypot(x, y + 20)
    ctx.save()
    ctx.translate(10, -20)
    ctx.rotate(t)
    oval(0.51 * l, 0, 0.42 * l, h ? 37 : 40, blue)
    oval(0.52 * l, 0, 0.32 * l, 23, i % 2 ? '#33dbf5' : '#3eb8ff')
    oval(0.5 * l, 0, 0.19 * l, 9, teal)
    ctx.restore()
  }
  veins(h ? hw : fw, teal, navy)
  shape('M0 47 C168 -61 146 -89 325 -127 Q171 -91 143 -27 Q74 -8 0 47', navy)
  if (!h) {
    shape('M103 -210 Q210 -210 274 -307 L540 -326 L521 -139 Q311 -298 330 -129 Q199 -144 168 -80Z', navy)
    spots(6, (i) => [214 + i * 37, -172 - i * 35 + 4 * i * i, 32 - i * 3, 8, -0.9], teal, cream)
  }
  rim(d, 80, navy, 27, '#3d5962', 24, navy, 6, '#8cafa2')
  if (h) {
    spots(
      12,
      (i) => [167 + 171 * sin(i * 0.195 - 0.49), 18 + 231 * cos(i * 0.195 - 0.49), 8, 4, -i * 0.195 + 0.49],
      teal,
      null,
    )
    eye(237, 140, 35, 0.9, 0.74, blue, teal, '#1d4998')
  } else {
    spots(
      10,
      (i) => [324 + 141 * sin(i * 0.24), -10 - 166 * (1 - cos(i * 0.24)), 10, 5, -i * 0.24],
      cream,
      null,
    )
    eye(397, -229, 24, 1, -0.81, blue, teal, navy)
  }
}
function luna(d, h) {
  shape(d, mint)
  const line = h ? 'M41 120 Q169 208 336 54' : 'M211 91 C400 -32 296 -163 521 -186'
  rim(line, 99, '#a9e773', 64, '#bee796', 44, '#def5a6', 12, '#91be66', 7, cream, 3, moss)
  veins(h ? hw : fw, cream, '#658958')
  rim(d, 39, '#f0ffca', 25, '#bdc968', 14, '#64243a')
  if (h) {
    rim('M133 205 Q148 250 200 330 Q238 390 172 447', 29, moss, 20, '#a6c761', 8, cream)
    eye(151, 82, 37, 0.8, 0.1, '#812449', gold, '#577679')
  } else {
    rim('M0 -16 Q192 -219 427 -208 Q525 -211 564 -112', 57, '#58253a', 29, '#a64452', 15, cream)
    eye(243, -82, 34, 0.81, -0.43, '#812449', gold, '#577679')
  }
}
function rose(d, h) {
  shape(d, '#532450')
  for (let j = 0; j < 19; j++) {
    const color = [
      '#391935',
      '#73295c',
      '#ec7172',
      '#fda399',
      '#fbb5a0',
      '#c14671',
      '#7e3370',
      '#9e4877',
      '#eb6783',
    ][floor(j / 2) % 9]
    shape(d, null, color, 386 - j * 19)
  }
  veins(h ? hw : fw, '#f2aaa0', '#562033')
  rim(d, 62, ink, 39, '#944172', 23, '#481e42', 15, '#fc997f', 10, '#4b2445')
  if (h) {
    eye(216, 112, 76, 0.83, 0.59, '#7c3e9a', '#ff9472', '#7454a7')
    spots(
      9,
      (i) => [202 + 145 * sin(i * 0.24 - 0.8), 35 + 175 * cos(i * 0.24 - 0.8), 6, 3, -i * 0.24 + 0.8],
      cream,
      null,
    )
  } else {
    shape('M267 -295 Q390 -230 396 -150 L446 -112 Q493 -165 560 -87 L534 -271Z', '#fb957a')
    eye(267, -121, 59, 0.72, -0.67, '#eb5f85', '#f9ac7c', '#7454a7')
    oval(470, -173, 43, 21, ink, 0.58)
    oval(459, -175, 26, 9, cream, 0.58)
  }
}
function solar(d, h) {
  shape(d, ink)
  for (let [x, y] of h ? hw : fw) {
    const t = atan2(y + 20, x),
      l = hypot(x, y + 20)
    ctx.save()
    ctx.translate(7, -19)
    ctx.rotate(t)
    for (let i = 0; i < 6; i++)
      oval((0.5 + i * 0.04) * l, 0, (0.41 - i * 0.05) * l, 20 - i * 3, [gold, rust, ink, cream, gold, ink][i])
    ctx.restore()
  }
  rim(d, 75, ink, 66, gold, 59, ink, 27, gold, 22, ink, 6, cream)
  if (h) eye(144, 87, 44, 0.92, 0.37, gold, cream, rust)
  else eye(274, -134, 67, 0.9, -0.37, gold, cream, rust)
}
export function draw(id, h) {
  seed = 31818 + 100 * id + h
  const plate = document.createElement('canvas')
  plate.width = 1160
  plate.height = 1600
  ctx = plate.getContext('2d', { willReadFrequently: true })
  ctx.scale(2, 2)
  ctx.translate(0, 365)
  const d = (h ? hind : fore)[id]
  ctx.save()
  ctx.clip(new Path2D(d))
  ;[ember, frost, luna, rose, solar][id](d, h)
  // Brush broken hairs along the direction of growth.
  for (let i = 0; i < 19100; i++) {
    const x = 580 * rng(),
      y = (h ? 465 : -391) * rng(),
      a = atan2(y + 23, x)
    ctx.globalAlpha = rng() * 0.29
    oval(
      x,
      y,
      1 + rng() * 13,
      0.2 + rng() * 0.7,
      rng() > 0.59 ? cream : ink,
      a + sin(24 * a) * 0.096 + rng() * 0.12,
    )
  }
  ctx.restore()
  return plate
}

export function sample(id) {
  const bytes = []
  for (const h of [0, 1]) {
    const a = draw(id, h),
      w = a.width
    const pixels = a.getContext('2d').getImageData(0, 0, w, a.height).data
    for (let j = 0; j < 414; j++)
      for (let i = 0; i < 295; i++) {
        let x = 1.98 * (i + 0.5 * (j % 2) + 0.27 * (rng() - 0.5)),
          y = 1.9 * j - 354 + 0.55 * rng()
        const X = x + 1.7 * sin(0.24 * y + 0.08 * x) + 1.1 * cos(0.52 * y - 0.15 * x) + 1.4 * (rng() - 0.5)
        const Y = y + 1.45 * cos(0.19 * x + 0.03 * y) + 1.06 * sin(0.38 * x + 0.14 * y) + 1.6 * (rng() - 0.5)
        const p = 4 * (Math.round(2 * X) + w * Math.round(2 * (365 + Y)))
        if (x < 6 || pixels[p + 3] < 115 || X >= 576) continue
        const a0 = atan2(y + 24, x),
          r = hypot(x, y + 24)
        const fluting = sin(a0 * 38 + sin(a0 * 14) * 0.55 + r * 0.003)
        const ridges = 0.7 * sin(a0 * 133 + r * 0.022) + 0.64 * sin(a0 * 97)
        let z = 5 + fluting * 2.3 + ridges
        const tone = 0.96 + fluting * 0.054 + 0.06 * sin(r * 0.09 + sin(a0 * 17)) + 0.2 * (rng() - 0.5)
        const color = [0, 1, 2].map((k) => Math.min(255, Math.round(pixels[p + k] * tone + 5 * rng())))
        if (rng() < 0.004) color.splice(0, 3, 246, 193, 103)
        x = Math.round(x * 64)
        y = Math.round((y + 365) * 64)
        bytes.push(x & 255, x >> 8, y & 255, y >> 8, Math.round(10 * z) + h * 128, ...color)
      }
  }
  let binary = ''
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.slice(i, i + 16384))
  return btoa(binary)
}
