// One format byte, seven bytes per point and a CRC-16. At 160 points the
// complete score occupies 1,498 URL-safe characters, including the checksum.
const VERSION = 1
const LIMIT = 160
const MAX_LENGTH = Math.ceil(((3 + LIMIT * 7) * 4) / 3)
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

// Anchor the original notes and endpoints. Spend remaining points on the
// largest deviations from time-linear replay, including changes in pressure.
function sample(points) {
  if (points.length <= LIMIT) return points
  const keep = []
  points.forEach((p, i) => {
    if (!i || i === points.length - 1 || p[4]) keep.push(i)
  })
  if (keep.length > LIMIT) {
    return Array.from(
      { length: LIMIT },
      (_, i) => points[keep[Math.round((i * (keep.length - 1)) / (LIMIT - 1))]],
    )
  }
  while (keep.length < LIMIT) {
    let best = -1,
      index,
      slot
    for (let k = 1; k < keep.length; k++) {
      const left = keep[k - 1],
        right = keep[k]
      const a = points[left],
        b = points[right]
      const duration = b[0] - a[0]
      for (let i = left + 1; i < right; i++) {
        const p = points[i]
        const t = duration ? (p[0] - a[0]) / duration : (i - left) / (right - left)
        const error = (j) => p[j] - (a[j] + (b[j] - a[j]) * t)
        // Also subdivide long, straight stretches so the replay pen stays down.
        const score = Math.hypot(error(1), error(2), 45 * error(3), error(5), 300 * duration * t * (1 - t))
        if (score > best) {
          best = score
          index = i
          slot = k
        }
      }
    }
    keep.splice(slot, 0, index)
  }
  return keep.map((i) => points[i])
}

function checksum(bytes) {
  let crc = 0xffff
  for (const byte of bytes.subarray(0, -2)) {
    crc ^= byte << 8
    for (let j = 0; j < 8; j++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff
    }
  }
  return crc
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

export function pack(echo) {
  if (!Array.isArray(echo) || !echo.length) return ''
  const points = []
  for (const point of echo) {
    if (!Array.isArray(point) || (point.length !== 6 && point.length !== 5)) return ''
    const [t, x, y, speed, hit] = point
    if (
      ![...point].every(Number.isFinite) ||
      (hit !== 0 && hit !== 1) ||
      t < 0 ||
      t >= 6 ||
      (points.length && t < points.at(-1)[0])
    )
      return ''
    const radius = point.length === 5 ? 115 + 75 * speed : point[5]
    // A captured pointer can move offstage or beyond the edges of a tall phone.
    points.push([
      t,
      clamp(x, -1500, 1500),
      clamp(y, -1500, 1500),
      clamp(speed, 0, 1),
      hit,
      clamp(radius, 0, 1050),
    ])
  }
  const selected = sample(points)
  const bytes = new Uint8Array(3 + 7 * selected.length)
  bytes[0] = VERSION
  let i = 1
  for (const [t, x, y, speed, hit, radius] of selected) {
    const timing = (Math.min(5999, Math.round(t * 1000)) << 11) | Math.round(radius)
    const position = (Math.round(x + 1500) << 12) | Math.round(y + 1500)
    for (const field of [timing, position]) {
      bytes[i++] = field >>> 16
      bytes[i++] = field >>> 8
      bytes[i++] = field
    }
    bytes[i++] = (hit << 7) | Math.round(speed * 127)
  }
  const crc = checksum(bytes)
  bytes[i++] = crc >>> 8
  bytes[i] = crc
  return encode(bytes)
}

export function unpack(payload) {
  if (
    typeof payload !== 'string' ||
    payload.length > MAX_LENGTH ||
    payload.length < 14 ||
    !/^[\w-]+$/.test(payload)
  )
    return []
  let bytes
  try {
    const raw = atob(payload.replaceAll('-', '+').replaceAll('_', '/'))
    bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0))
  } catch {
    return []
  }
  if (
    bytes[0] !== VERSION ||
    (bytes.length - 3) % 7 !== 0 ||
    encode(bytes) !== payload ||
    checksum(bytes) !== ((bytes.at(-2) << 8) | bytes.at(-1))
  )
    return []
  const points = []
  let last = 0
  for (let i = 1; i < bytes.length - 2; i += 7) {
    const ms = (bytes[i] << 5) | (bytes[i + 1] >>> 3)
    const radius = ((bytes[i + 1] & 7) << 8) | bytes[i + 2]
    const x = (bytes[i + 3] << 4) | (bytes[i + 4] >>> 4)
    const y = ((bytes[i + 4] & 15) << 8) | bytes[i + 5]
    const note = bytes[i + 6]
    if (ms >= 6000 || ms < last || radius > 1050 || x > 3000 || y > 3000) return []
    points.push([ms / 1000, x - 1500, y - 1500, (note & 127) / 127, note >>> 7, radius])
    last = ms
  }
  return points
}
