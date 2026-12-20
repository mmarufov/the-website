import { test, expect } from '@playwright/test'
import { pack, unpack } from '../src/score.js'

test('score v1 is URL-safe, portable and stable at boundary values', () => {
  const points = [
    [0, -1500, 1500, 1, 1, 1050],
    [5.9999, 1500, -1500, 0, 0, 0],
  ]
  expect(pack([points[0]])).toBe('AQAEGgALuP9LHQ')
  const payload = pack(points)
  expect(payload).toMatch(/^[A-Za-z0-9_-]+$/)
  expect(unpack(payload)).toEqual([points[0], [5.999, 1500, -1500, 0, 0, 0]])
  expect(pack(unpack(payload))).toBe(payload)
  expect(unpack('AQAAZF3F3AA3xw')).toEqual([[0, 0, 0, 0, 0, 100]])
})

test('score keeps live input precision and supports older five-field strokes', () => {
  const points = Array.from({ length: 160 }, (_, i) => [
    i / 27,
    Math.sin(i) * 340,
    Math.cos(i) * 520,
    i / 160,
    +(i % 6 === 0),
    i * 5.23,
  ])
  const payload = pack(points)
  expect(payload).toHaveLength(1498)
  const decoded = unpack(payload)
  expect(decoded).toHaveLength(160)
  const limits = [0.000501, 0.5, 0.5, 1 / 254 + 1e-10, 0, 0.5]
  expect(decoded.every((p, i) => p.every((n, j) => Math.abs(n - points[i][j]) <= limits[j]))).toBe(true)
  expect(unpack(pack([[0, 3000, -9000, 1, 1]]))).toEqual([[0, 1500, -1500, 1, 1, 190]])
})

test('dense strokes retain notes, pressure spikes, sharp turns and endpoints', () => {
  const points = Array.from({ length: 480 }, (_, i) => [
    i / 80,
    i,
    i === 129 ? 930 : 0,
    0,
    +(i % 17 === 0),
    i === 310 ? 900 : 100,
  ])
  const copy = structuredClone(points)
  const payload = pack(points)
  expect(points).toEqual(copy)
  expect(pack(points)).toBe(payload)
  const result = unpack(payload)
  expect(result).toHaveLength(160)
  expect(result[0]).toEqual(points[0])
  expect(result.at(-1)[1]).toBe(479)
  expect(result.filter((p) => p[4]).map((p) => p[1])).toEqual(points.filter((p) => p[4]).map((p) => p[1]))
  expect(result.some((p) => p[2] === 930)).toBe(true)
  expect(result.some((p) => p[5] === 900)).toBe(true)
  expect(result.every((p, i) => !i || (p[0] > result[i - 1][0] && p[0] - result[i - 1][0] < 0.31))).toBe(true)
})

test('even an overfull note stream spans its entire duration under the cap', () => {
  const points = Array.from({ length: 480 }, (_, i) => [i / 80, i, 0, 1, 1, 100])
  const result = unpack(pack(points))
  expect(result).toHaveLength(160)
  expect(result[0][1]).toBe(0)
  expect(result.at(-1)[1]).toBe(479)
  expect(result.every((p, i) => p[4] && (!i || p[1] - result[i - 1][1] <= 4))).toBe(true)
})

test('invalid source data cannot generate a broken share link', () => {
  for (const invalid of [
    null,
    [],
    ['bad'],
    [[1, 2]],
    [[0, NaN, 0, 0.5, 1]],
    [[0, 0, 0, 0.5, 2]],
    [[6, 0, 0, 1, 1]],
    [[-1, 0, 0, 1, 1]],
    [
      [1, 0, 0, 1, 1],
      [0, 0, 0, 0, 0],
    ],
  ]) {
    expect(pack(invalid)).toBe('')
  }
})

test('reject malformed payloads and invalid fields even with matching checksums', () => {
  const valid = 'AQAAZF3F3AA3xw'
  for (const invalid of [
    null,
    42,
    [],
    '',
    '%',
    'A'.repeat(1600),
    valid + '=',
    valid.slice(1),
    valid + valid,
    valid.replace('F', 'Y'),
    valid.slice(0, -1) + 'x',
    // Independent CRC-16/CCITT fixtures for t, x, y, radius, version and time reversal.
    'AbuAZF3F3ABavA',
    'AQAAZLuV3ADKeg',
    'AQAAZF3LuQDYGQ',
    'AQAEG13F3ABJGQ',
    'AgAAZF3F3AD_sg',
    'AQFQZF3F3AAAAGRdxdwAQJc',
  ]) {
    expect(unpack(invalid)).toEqual([])
  }
})
