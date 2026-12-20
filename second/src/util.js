import * as T from 'three'
export const vec = (...p) => new T.Vector3(...p)
export function randomizer(seed) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return a + ((b - a) * seed) / 4294967296
  }
}
export const { lerp, clamp, smoothstep: smooth } = T.MathUtils
export const rad = Math.PI / 180
export function at(p, arr) {
  let i = Math.min(arr.length - 2, Math.max(0, Math.floor(p)))
  return lerp(arr[i], arr[i + 1], clamp(p - i, 0, 1))
}
export function makeNoise() {
  const N = 512,
    data = new Uint8Array(N * N * 4),
    rnd = randomizer(3202)
  for (let c = 0; c < 4; c++) {
    const field = new Float32Array(N * N)
    let amount = 0
    for (let freq = [4, 8, 32, 256][c]; freq <= 512; freq *= 2) {
      const grid = Float32Array.from({ length: freq * freq }, () => rnd(-1, 1)),
        w = (freq / [4, 8, 32, 256][c]) ** -0.72
      amount += w
      for (let y = 0; y < N; y++) {
        let v = (y * freq) / N,
          iy = Math.floor(v),
          ay = iy * freq,
          by = ((iy + 1) % freq) * freq,
          fy = smooth(v - iy, 0, 1)
        for (let x = 0; x < N; x++) {
          let u = (x * freq) / N,
            ix = Math.floor(u),
            bx = (ix + 1) % freq,
            fx = smooth(u - ix, 0, 1)
          field[x + y * N] +=
            w * lerp(lerp(grid[ix + ay], grid[bx + ay], fx), lerp(grid[ix + by], grid[bx + by], fx), fy)
        }
      }
    }
    field.forEach((v, i) => {
      data[i * 4 + c] = clamp(127 + (v * 179) / amount, 0, 255)
    })
  }
  const tex = new T.DataTexture(data, N, N, T.RGBAFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
export function uniforms(obj) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, { value: v }]))
}
export const quadV = 'varying vec2 vUv;void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}'
